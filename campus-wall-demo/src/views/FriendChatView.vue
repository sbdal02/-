<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import EmojiPicker from '../components/EmojiPicker.vue'
import { currentUser, pushToast } from '../store'
import { api, getToken } from '../api'
import { compressImage } from '../image'
import { wallStyle } from '../wallpaper'

const route = useRoute()
const router = useRouter()
const friend = ref(null)
const messages = ref([])
const relation = ref({ isFriend: false, pendingDirection: null, remaining: 2 })
const remark = ref('')
const blocked = ref(false)
const blockedBy = ref(false)
const input = ref('')
const listRef = ref(null)
const sending = ref(false)
const accepting = ref(false)
const preview = ref('')
const showEmoji = ref(false)
const showPanel = ref(false)
const uploading = ref(false)
const galleryInput = ref(null)
const cameraInput = ref(null)
const fileInput = ref(null)
const sharePicker = ref('')
const sharePosts = ref([])
const shareLoading = ref(false)
let pollTimer = null

const ALLOWED_EXT = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'zip', 'rar']

function scrollBottom() {
  nextTick(() => {
    if (listRef.value) listRef.value.scrollTop = listRef.value.scrollHeight
  })
}

async function loadFriend() {
  try {
    const token = getToken()
    const resp = await fetch(`/api/users/${route.params.id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    if (resp.ok) friend.value = (await resp.json()).user
  } catch {
    /* 忽略 */
  }
}

async function loadMessages(silent = false) {
  try {
    const res = await api.friendMessages(route.params.id)
    const prevLen = messages.value.length
    messages.value = res.messages || []
    if (res.relation) relation.value = res.relation
    if (typeof res.remark === 'string') remark.value = res.remark
    blocked.value = Boolean(res.blocked)
    blockedBy.value = Boolean(res.blockedBy)
    if (!silent || messages.value.length > prevLen) scrollBottom()
  } catch (error) {
    if (!silent) pushToast(error.message || '加载失败', 'error')
  }
}

function startPolling() {
  stopPolling()
  pollTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') loadMessages(true)
  }, 4000)
}

function stopPolling() {
  if (pollTimer) {
    window.clearInterval(pollTimer)
    pollTimer = null
  }
}

onMounted(() => {
  loadFriend()
  loadMessages()
  startPolling()
})

onBeforeUnmount(stopPolling)

function openProfile() {
  router.push(`/m/friends/${route.params.id}/profile`)
}

function togglePanel() {
  showPanel.value = !showPanel.value
  if (showPanel.value) {
    showEmoji.value = false
    nextTick(scrollBottom)
  }
}

function insertEmoji(emoji) {
  input.value += emoji
  showEmoji.value = false
}

async function send() {
  const text = input.value.trim()
  if (!text || sending.value) return
  input.value = ''
  await sendPayload({ type: 'text', body: text })
}

async function sendPayload(payload) {
  if (sending.value) return
  sending.value = true
  try {
    const res = await api.sendFriendMessage(route.params.id, payload)
    messages.value.push(res.message)
    showPanel.value = false
    showEmoji.value = false
    sharePicker.value = ''
    scrollBottom()
    if (res.remaining !== undefined && res.remaining !== null) {
      relation.value.remaining = res.remaining
      if (res.remaining === 0) {
        pushToast('已用完 2 条消息额度，添加好友后可无限聊天')
      }
    }
  } catch (error) {
    pushToast(error.message || '发送失败', 'error')
  } finally {
    sending.value = false
  }
}

function pickGallery() {
  showPanel.value = false
  if (galleryInput.value) galleryInput.value.click()
}

function pickCamera() {
  showPanel.value = false
  if (cameraInput.value) cameraInput.value.click()
}

function pickFile() {
  showPanel.value = false
  if (fileInput.value) fileInput.value.click()
}

async function onImageFile(event) {
  const file = event.target.files && event.target.files[0]
  event.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  uploading.value = true
  try {
    const dataUri = await compressImage(file)
    const { url } = await api.upload(dataUri)
    await sendPayload({ type: 'image', images: [url] })
  } catch (error) {
    pushToast(error.message || '图片发送失败', 'error')
  } finally {
    uploading.value = false
  }
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('文件读取失败'))
    reader.readAsDataURL(file)
  })
}

async function onFileSelected(event) {
  const file = event.target.files && event.target.files[0]
  event.target.value = ''
  if (!file) return
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (!ALLOWED_EXT.includes(ext)) {
    pushToast('不支持的文件类型', 'error')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    pushToast('文件不能超过 20MB', 'error')
    return
  }
  uploading.value = true
  try {
    const data = await readAsDataUrl(file)
    const res = await api.uploadFile({ name: file.name, data })
    await sendPayload({ type: 'file', file: res })
  } catch (error) {
    pushToast(error.message || '文件发送失败', 'error')
  } finally {
    uploading.value = false
  }
}

async function openShare(kind) {
  showPanel.value = false
  sharePicker.value = kind
  sharePosts.value = []
  shareLoading.value = true
  try {
    const res = kind === 'favorite' ? await api.favorites() : await api.likedPosts()
    sharePosts.value = res.posts || []
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    shareLoading.value = false
  }
}

async function sendSharePost(post) {
  await sendPayload({ type: 'post', sharedPostId: post.id })
}

async function acceptRequest() {
  if (accepting.value) return
  accepting.value = true
  try {
    await api.acceptFriend(route.params.id)
    relation.value.isFriend = true
    relation.value.pendingDirection = null
    relation.value.remaining = null
    pushToast('已添加好友，可以无限聊天了')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    accepting.value = false
  }
}

async function requestFriend() {
  if (!friend.value?.uid) return
  try {
    const res = await api.addFriend({ uid: friend.value.uid })
    if (res.status === 'accepted') {
      relation.value.isFriend = true
      relation.value.pendingDirection = null
      relation.value.remaining = null
      pushToast('已添加好友')
    } else {
      relation.value.pendingDirection = 'out'
      pushToast('好友请求已发送')
    }
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

function timeText(ts) {
  const d = new Date(ts)
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}

function isImageMsg(msg) {
  return (msg.images && msg.images.length) || msg.type === 'image'
}

function extOf(name) {
  const m = String(name || '').match(/\.([a-z0-9]+)$/i)
  return m ? m[1].toUpperCase() : 'FILE'
}

function formatSize(n) {
  const size = Number(n) || 0
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

function downloadFile(file) {
  const link = document.createElement('a')
  link.href = file.url
  link.download = file.name || 'file'
  document.body.appendChild(link)
  link.click()
  link.remove()
}
</script>

<template>
  <div class="chat" :style="wallStyle('chat')">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <button class="who" @click="openProfile">
        <Avatar :src="friend?.avatar" :name="friend?.nickname" :size="30" />
        <span>{{ remark || friend?.nickname || '好友' }}</span>
      </button>
      <button class="nav-icon" aria-label="对方主页" @click="openProfile">
        <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
    </header>

    <div v-if="!relation.isFriend && !blocked && !blockedBy" class="relation-bar">
      <div class="rb-text">
        <strong v-if="relation.pendingDirection === 'in'">对方请求加你为好友</strong>
        <strong v-else-if="relation.pendingDirection === 'out'">好友请求已发送，等待对方接受</strong>
        <strong v-else>你们还不是好友</strong>
        <em v-if="relation.remaining !== null">还可以发送 {{ relation.remaining }} 条消息，添加好友后不限</em>
      </div>
      <button v-if="relation.pendingDirection === 'in'" class="rb-btn" :disabled="accepting" @click="acceptRequest">
        {{ accepting ? '处理中…' : '接受' }}
      </button>
      <button v-else-if="relation.pendingDirection !== 'out'" class="rb-btn" @click="requestFriend">添加好友</button>
    </div>
    <div v-else-if="relation.isFriend" class="friend-tag">已是好友 · 无限畅聊</div>

    <div v-if="blocked || blockedBy" class="blocked-bar">
      {{ blocked ? '你已拉黑对方，无法发送消息' : '对方已将你拉黑，无法发送消息' }}
      <button v-if="blocked" class="unblock-btn" @click="openProfile">去解除</button>
    </div>

    <div ref="listRef" class="msg-list">
      <div
        v-for="msg in messages"
        :key="msg.id"
        class="msg-row"
        :class="{ mine: msg.fromId === currentUser.id }"
      >
        <div
          class="bubble"
          :class="{ 'img-bubble': isImageMsg(msg), 'card-bubble': msg.type === 'file' || msg.type === 'post' }"
        >
          <template v-if="isImageMsg(msg)">
            <img v-for="(img, i) in msg.images" :key="i" :src="img" alt="图片" loading="lazy" @click="preview = img" />
          </template>
          <template v-else-if="msg.type === 'file' && msg.file">
            <button class="file-msg" @click="downloadFile(msg.file)">
              <span class="fm-ext">{{ extOf(msg.file.name) }}</span>
              <span class="fm-main">
                <strong>{{ msg.file.name }}</strong>
                <em>{{ formatSize(msg.file.size) }}</em>
              </span>
              <span class="fm-dl">下载</span>
            </button>
          </template>
          <template v-else-if="msg.type === 'post' && msg.sharedPost">
            <button class="post-msg" @click="router.push(`/m/post/${msg.sharedPost.id}`)">
              <span class="pm-text">{{ msg.sharedPost.body }}</span>
              <img v-if="msg.sharedPost.images && msg.sharedPost.images.length" :src="msg.sharedPost.images[0]" alt="帖子图片" loading="lazy" />
              <em class="pm-tag">火洲校园墙 · 动态</em>
            </button>
          </template>
          <span v-else>{{ msg.body }}</span>
        </div>
        <span class="time">{{ timeText(msg.createdAt) }}</span>
      </div>
      <p v-if="!messages.length" class="empty">和对方打个招呼吧</p>
    </div>

    <div v-if="preview" class="img-view" @click.self="preview = ''">
      <img :src="preview" alt="预览" />
      <button class="iv-close" aria-label="关闭" @click="preview = ''">×</button>
    </div>

    <div v-if="!blocked && !blockedBy" class="composer">
      <button class="icon-btn" aria-label="表情" @click="showEmoji = !showEmoji; showPanel = false">
        <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5c.9 1.3 2.2 2 3.5 2s2.6-.7 3.5-2M9 9.5h.01M15 9.5h.01" /></svg>
      </button>
      <input
        v-model="input"
        placeholder="发消息…"
        :disabled="sending || uploading"
        @keyup.enter="send"
      />
      <button class="icon-btn" aria-label="更多功能" @click="togglePanel">
        <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
      </button>
      <button class="send-btn" :disabled="!input.trim() || sending" @click="send">发送</button>
    </div>

    <div v-if="!blocked && !blockedBy && showPanel" class="ext-panel">
      <button class="ext-item" @click="pickGallery">
        <span class="ext-icon"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 18l4.5-4.5 3.5 3.5 3-3L20 18" /></svg></span>
        <span>相册</span>
      </button>
      <button class="ext-item" @click="pickCamera">
        <span class="ext-icon"><svg viewBox="0 0 24 24"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.7l1.1-1.6A1 1 0 0 1 9.1 4h5.8a1 1 0 0 1 .8.4L16.8 6h1.7A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z" /><circle cx="12" cy="13" r="3.2" /></svg></span>
        <span>拍摄</span>
      </button>
      <button class="ext-item" @click="openShare('favorite')">
        <span class="ext-icon"><svg viewBox="0 0 24 24"><path d="M12 4l2.4 5.2 5.6.7-4.1 3.9 1.1 5.6L12 16.8 6.9 19.4l1.1-5.6L3.9 9.9l5.6-.7z" /></svg></span>
        <span>收藏</span>
      </button>
      <button class="ext-item" @click="openShare('liked')">
        <span class="ext-icon"><svg viewBox="0 0 24 24"><path d="M12 20.4S5.6 16.3 3.2 12.7C1.7 10.4 2.4 7 4.9 5.6c2-1.2 4.3-.6 5.8 1.1L12 8l1.3-1.3c1.5-1.7 3.8-2.3 5.8-1.1 2.5 1.4 3.2 4.8 1.7 7.1C18.4 16.3 12 20.4 12 20.4z" /></svg></span>
        <span>赞过</span>
      </button>
      <button class="ext-item" @click="pickFile">
        <span class="ext-icon"><svg viewBox="0 0 24 24"><path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9z" /><path d="M13 3v6h6" /></svg></span>
        <span>文件</span>
      </button>
      <span v-if="uploading" class="ext-status">发送中…</span>
    </div>

    <input ref="galleryInput" type="file" accept="image/*" hidden @change="onImageFile" />
    <input ref="cameraInput" type="file" accept="image/*" capture="environment" hidden @change="onImageFile" />
    <input ref="fileInput" type="file" :accept="ALLOWED_EXT.map((e) => `.${e}`).join(',')" hidden @change="onFileSelected" />

    <EmojiPicker v-if="showEmoji" @pick="insertEmoji" @close="showEmoji = false" />

    <div v-if="sharePicker" class="share-mask" @click.self="sharePicker = ''">
      <div class="share-sheet">
        <div class="ss-head">
          <strong>{{ sharePicker === 'favorite' ? '我的收藏' : '我赞过的' }}</strong>
          <button class="ss-close" aria-label="关闭" @click="sharePicker = ''">×</button>
        </div>
        <div class="ss-list">
          <button v-for="p in sharePosts" :key="p.id" class="ss-item" @click="sendSharePost(p)">
            <span class="ss-text">{{ p.body }}</span>
            <img v-if="p.images && p.images.length" :src="p.images[0]" alt="帖子图片" loading="lazy" />
          </button>
          <p v-if="shareLoading" class="ss-empty">加载中…</p>
          <p v-else-if="!sharePosts.length" class="ss-empty">这里还没有可以分享的内容</p>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chat {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--c-bg);
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  background: var(--c-glass-strong);
  border-bottom: 1px solid var(--c-line);
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-icon svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.who {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--c-ink);
}

.relation-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 14px;
  background: var(--c-primary-soft);
  border-bottom: 1px solid var(--c-line);
}

.rb-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rb-text strong {
  font-size: 12.5px;
  color: var(--c-primary-deep);
}

.rb-text em {
  font-style: normal;
  font-size: 10.5px;
  color: var(--c-ink-2);
}

.rb-btn {
  flex: none;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
}

.rb-btn:disabled {
  opacity: 0.6;
}

.friend-tag {
  padding: 6px 14px;
  text-align: center;
  font-size: 10px;
  color: var(--c-ink-3);
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-line);
}

.blocked-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 14px;
  font-size: 11.5px;
  color: var(--c-ink-2);
  background: var(--c-surface-2);
  border-bottom: 1px solid var(--c-line);
}

.unblock-btn {
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
  font-size: 11px;
  font-weight: 700;
}

.msg-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.msg-row {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
}

.msg-row.mine {
  align-items: flex-end;
}

.bubble {
  max-width: 74%;
  padding: 10px 13px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--c-ink-2);
  word-break: break-word;
}

.msg-row.mine .bubble {
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  border-color: transparent;
  color: #fff;
}

.bubble.img-bubble {
  max-width: 62%;
  padding: 0;
  background: transparent;
  border: none;
  overflow: hidden;
  border-radius: 14px;
}

.bubble.img-bubble img {
  display: block;
  width: 100%;
  border-radius: 14px;
}

.bubble.card-bubble {
  max-width: 76%;
  padding: 0;
  background: transparent;
  border: none;
}

.file-msg {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 220px;
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  text-align: left;
}

.msg-row.mine .file-msg {
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  border-color: transparent;
}

.fm-ext {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fm-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.fm-main strong {
  font-size: 12px;
  color: var(--c-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.msg-row.mine .fm-main strong {
  color: #fff;
}

.fm-main em {
  font-style: normal;
  font-size: 10px;
  color: var(--c-ink-3);
}

.msg-row.mine .fm-main em {
  color: rgba(255, 255, 255, 0.75);
}

.fm-dl {
  flex: none;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--c-primary-deep);
}

.msg-row.mine .fm-dl {
  color: #fff;
}

.post-msg {
  display: block;
  width: 220px;
  padding: 11px 12px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  text-align: left;
}

.pm-text {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--c-ink-2);
}

.post-msg img {
  display: block;
  width: 100%;
  max-height: 130px;
  object-fit: cover;
  border-radius: 8px;
  margin-top: 8px;
}

.pm-tag {
  display: block;
  margin-top: 7px;
  font-style: normal;
  font-size: 9.5px;
  color: var(--c-ink-3);
}

.img-view {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(4, 12, 11, 0.94);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.img-view img {
  max-width: 100%;
  max-height: 82vh;
  object-fit: contain;
  border-radius: 10px;
}

.iv-close {
  position: absolute;
  top: 18px;
  right: 18px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
  font-size: 19px;
}

.time {
  font-size: 9px;
  color: var(--c-ink-3);
}

.empty {
  margin: auto;
  font-size: 12px;
  color: var(--c-ink-3);
}

.composer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px calc(8px + env(safe-area-inset-bottom));
  background: var(--c-glass-strong);
  border-top: 1px solid var(--c-line);
}

.composer input {
  flex: 1;
  min-width: 0;
  height: 40px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  outline: none;
  font-size: 13px;
}

.icon-btn {
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
}

.icon-btn svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: var(--c-ink-2);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.send-btn {
  flex: none;
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 12.5px;
  font-weight: 700;
}

.send-btn:disabled {
  opacity: 0.45;
}

.ext-panel {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
  padding: 12px 12px calc(14px + env(safe-area-inset-bottom));
  background: var(--c-surface);
  border-top: 1px solid var(--c-line);
}

.ext-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 0 6px;
  border-radius: 12px;
  font-size: 10.5px;
  color: var(--c-ink-2);
}

.ext-item:active {
  background: var(--c-surface-2);
}

.ext-icon {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
}

.ext-icon svg {
  width: 22px;
  height: 22px;
  fill: none;
  stroke: var(--c-primary-deep);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ext-status {
  grid-column: 1 / -1;
  text-align: center;
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.share-mask {
  position: fixed;
  inset: 0;
  z-index: 88;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.share-sheet {
  width: 100%;
  max-height: 72vh;
  padding: 12px 16px calc(14px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ss-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.ss-head strong {
  font-size: 15px;
}

.ss-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--c-surface-2);
  color: var(--c-ink-2);
  font-size: 18px;
}

.ss-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
}

.ss-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 13px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  text-align: left;
}

.ss-text {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--c-ink-2);
}

.ss-item img {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 8px;
  object-fit: cover;
}

.ss-empty {
  padding: 22px 0;
  text-align: center;
  font-size: 12px;
  color: var(--c-ink-3);
}
</style>