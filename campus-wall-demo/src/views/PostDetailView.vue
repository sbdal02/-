<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { pushToast } from '../store'
import { api, getToken } from '../api'
import { compressImage } from '../image'
import { relativeTime, nowTick } from '../time'
import MentionPicker from '../components/MentionPicker.vue'
import EmojiPicker from '../components/EmojiPicker.vue'

const route = useRoute()
const router = useRouter()

const post = ref(null)

const postTime = computed(() => {
  nowTick.value
  return post.value && post.value.createdAt ? relativeTime(post.value.createdAt) : (post.value && post.value.time) || ''
})
const comments = ref([])
const comment = ref('')
const anonComment = ref(false)
const sheetOpen = ref(false)
const reason = ref('')
const reported = ref(false)
const commentFocused = ref(false)
const loading = ref(true)
const replyTarget = ref(null)
const inputRef = ref(null)
const commentImages = ref([])
const commentMentions = ref([])
const showMention = ref(false)
const showEmoji = ref(false)
const uploadingImage = ref(false)
const commentFileInput = ref(null)
const viewImages = ref([])
const viewIndex = ref(-1)
const actionImage = ref('')
const shareUrl = ref('')
const friends = ref([])
const showFriendPicker = ref(false)
const sendingTo = ref(0)
let pressTimer = null
let pressFired = false
let commentTimer = null

function openViewer(images, index = 0) {
  viewImages.value = images
  viewIndex.value = index
}

function closeViewer() {
  viewImages.value = []
  viewIndex.value = -1
}

function prevView() {
  if (viewImages.value.length < 2) return
  viewIndex.value = (viewIndex.value + viewImages.value.length - 1) % viewImages.value.length
}

function nextView() {
  if (viewImages.value.length < 2) return
  viewIndex.value = (viewIndex.value + 1) % viewImages.value.length
}

function pressStart(img) {
  pressFired = false
  if (pressTimer) window.clearTimeout(pressTimer)
  pressTimer = window.setTimeout(() => {
    pressTimer = null
    pressFired = true
    if (navigator.vibrate) navigator.vibrate(12)
    actionImage.value = img
  }, 480)
}

function pressEnd() {
  if (pressTimer) {
    window.clearTimeout(pressTimer)
    pressTimer = null
  }
}

function onImageClick(images, index) {
  if (pressFired) {
    pressFired = false
    return
  }
  openViewer(images, index)
}

function openAction(img) {
  pressEnd()
  actionImage.value = img
}

async function saveImage() {
  const url = actionImage.value
  if (!url) return
  actionImage.value = ''
  try {
    const resp = await fetch(url)
    if (!resp.ok) throw new Error('下载失败')
    const blob = await resp.blob()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')
    link.download = `huozhou-${Date.now()}.${ext}`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    pushToast('已保存图片')
  } catch {
    pushToast('保存失败，请长按图片试试', 'error')
  }
}

async function shareImage() {
  const url = actionImage.value
  if (!url) return
  actionImage.value = ''
  const abs = `${location.origin}${url}`
  try {
    const resp = await fetch(url)
    const blob = await resp.blob()
    const file = new File([blob], `huozhou-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' })
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: '火洲校园墙' })
      return
    }
    if (navigator.share) {
      await navigator.share({ title: '火洲校园墙', text: '分享一张校园动态图片', url: abs })
      return
    }
    await navigator.clipboard.writeText(abs)
    pushToast('链接已复制，可粘贴给好友')
  } catch (error) {
    if (error && error.name === 'AbortError') return
    pushToast('当前浏览器不支持分享，请复制链接发送', 'error')
  }
}

function askAgent() {
  const url = actionImage.value
  if (!url) return
  actionImage.value = ''
  router.push({ path: '/m/agent', query: { image: url } })
}

async function openFriendPicker() {
  shareUrl.value = actionImage.value
  actionImage.value = ''
  showFriendPicker.value = true
  try {
    const res = await api.friends()
    friends.value = res.friends || []
  } catch (error) {
    pushToast(error.message || '好友列表加载失败', 'error')
  }
}

async function sendToFriend(friend) {
  if (!shareUrl.value || sendingTo.value) return
  sendingTo.value = friend.id
  try {
    await api.sendFriendMessage(friend.id, { body: '分享了一张图片', images: [shareUrl.value] })
    pushToast(`已发送给 ${friend.nickname}`)
    showFriendPicker.value = false
    shareUrl.value = ''
  } catch (error) {
    pushToast(error.message || '发送失败', 'error')
  } finally {
    sendingTo.value = 0
  }
}

const topComments = computed(() => comments.value.filter((c) => !c.parentId))

function repliesOf(topId) {
  return comments.value.filter((c) => String(c.parentId) === String(topId))
}

function startReply(item, parentId) {
  replyTarget.value = {
    parentId: parentId || item.id,
    name: item.author
  }
  commentFocused.value = true
  nextTick(() => {
    if (inputRef.value) inputRef.value.focus()
  })
}

function cancelReply() {
  replyTarget.value = null
}

function addCommentMention(item) {
  showMention.value = false
  if (item.type === 'ai') {
    if (!commentMentions.value.includes('ai')) commentMentions.value.push('ai')
    comment.value = `${comment.value}${comment.value && !comment.value.endsWith(' ') ? ' ' : ''}@小墙AI `
  } else {
    if (!commentMentions.value.includes(item.id)) commentMentions.value.push(item.id)
    comment.value = `${comment.value}${comment.value && !comment.value.endsWith(' ') ? ' ' : ''}@${item.name} `
  }
  nextTick(() => {
    if (inputRef.value) inputRef.value.focus()
  })
}

function insertCommentEmoji(emoji) {
  showEmoji.value = false
  comment.value += emoji
  nextTick(() => {
    if (inputRef.value) inputRef.value.focus()
  })
}

function pickCommentImage() {
  if (commentImages.value.length >= 3) {
    pushToast('评论最多 3 张图片', 'error')
    return
  }
  if (commentFileInput.value) commentFileInput.value.click()
}

async function onCommentImage(event) {
  const file = event.target.files && event.target.files[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    pushToast('照片太大了，请换一张', 'error')
    return
  }
  uploadingImage.value = true
  try {
    const dataUri = await compressImage(file, { maxSize: 1024, quality: 0.78 })
    const { url } = await api.upload(dataUri)
    commentImages.value.push(url)
  } catch (error) {
    pushToast(error.message || '图片上传失败', 'error')
  } finally {
    uploadingImage.value = false
  }
  event.target.value = ''
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function renderBody(text) {
  return escapeHtml(text).replace(/@([^\s@]{1,20})/g, '<span class="mention">@$1</span>')
}

function startCommentPolling() {
  stopCommentPolling()
  commentTimer = window.setInterval(() => {
    if (document.visibilityState === 'visible') refreshComments()
  }, 6000)
}

function stopCommentPolling() {
  if (commentTimer) {
    window.clearInterval(commentTimer)
    commentTimer = null
  }
}

onBeforeUnmount(stopCommentPolling)

const reasons = ['人身攻击 / 网暴', '隐私泄露 / 人肉', '不实信息 / 谣言', '色情低俗', '广告 / 诈骗', '其他违规']

function timeText(ts) {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return min + ' 分钟前'
  const hour = Math.floor(min / 60)
  if (hour < 24) return hour + ' 小时前'
  return Math.floor(hour / 24) + ' 天前'
}

function isImageAvatar(value) {
  const v = String(value || '')
  return /^(https?:)?\/\//.test(v) || v.startsWith('/uploads')
}

function mapPost(data) {
  return {
    id: data.id,
    author: data.authorName,
    avatar: data.authorAvatar,
    authorRole: data.authorRole || '',
    anonymous: Boolean(data.anonymous),
    anonName: data.anonymous ? '匿名同学' : '',
    channelName: data.channel,
    body: data.body,
    images: data.images || [],
    createdAt: data.createdAt,
    time: timeText(data.createdAt),
    likes: data.likeCount,
    liked: data.liked,
    status: 'published'
  }
}

function mapComment(data) {
  return {
    id: data.id,
    author: data.authorName,
    avatar: data.authorAvatar,
    authorRole: data.authorRole || '',
    anonymous: Boolean(data.anonymous),
    userId: data.userId,
    parentId: data.parentId || null,
    replyToName: data.replyToName || '',
    canDelete: Boolean(data.canDelete),
    ai: Boolean(data.ai),
    images: data.images || [],
    mentions: data.mentions || [],
    body: data.body,
    time: timeText(data.createdAt),
    likes: 0
  }
}


async function load() {
  loading.value = true
  try {
    const token = getToken()
    const resp = await fetch(`/api/posts/${route.params.id}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    if (!resp.ok) throw new Error('帖子不存在或已被删除')
    const data = await resp.json()
    post.value = mapPost(data.post)
    const res = await api.comments(route.params.id)
    comments.value = (res.comments || []).map(mapComment)
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  load()
  startCommentPolling()
})

async function like() {
  if (!post.value) return
  try {
    const res = await api.likePost(post.value.id)
    post.value.liked = res.liked
    post.value.likes = res.likeCount
  } catch {
    pushToast('请先登录', 'error')
  }
}

async function send() {
  if (!post.value) return
  const value = comment.value.trim()
  if (!value) {
    pushToast('评论不能为空', 'error')
    return
  }
  try {
    const res = await api.addComment(
      post.value.id,
      value,
      anonComment.value,
      replyTarget.value ? replyTarget.value.parentId : null,
      replyTarget.value ? replyTarget.value.name : '',
      commentImages.value,
      commentMentions.value
    )
    comments.value.push(mapComment(res.comment))
    comment.value = ''
    commentImages.value = []
    commentMentions.value = []
    replyTarget.value = null
    commentFocused.value = false
    pushToast(anonComment.value ? '匿名评论已发布' : '评论已发布')
  } catch (error) {
    pushToast(error.message || '评论失败', 'error')
  }
}

async function refreshComments() {
  try {
    const res = await api.comments(post.value.id)
    comments.value = (res.comments || []).map(mapComment)
  } catch {
    /* 忽略 */
  }
}

async function removeComment(item) {
  if (!window.confirm('确定删除这条评论吗？其下的回复也会一并删除。')) return
  try {
    await api.deleteComment(item.id)
    await refreshComments()
    pushToast('评论已删除')
  } catch (error) {
    pushToast(error.message || '删除失败', 'error')
  }
}

function submitReport() {
  if (!reason.value) {
    pushToast('请选择举报原因', 'error')
    return
  }
  sheetOpen.value = false
  reported.value = true
  pushToast('举报已提交，审核员将尽快处理')
}
</script>

<template>
  <div v-if="post" class="detail">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="$back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">动态</span>
      <button class="nav-icon" aria-label="更多" @click="sheetOpen = true">
        <svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" /></svg>
      </button>
    </header>

    <div v-if="post.status === 'pending'" class="audit-banner">
      <span>⏳</span>
      <p>该内容正在审核中，仅你自己可见。匿名内容通常 30 分钟内完成复审。</p>
    </div>
    <div v-else-if="post.status === 'removed'" class="audit-banner bad">
      <span>!</span>
      <p>{{ post.auditNote || '该内容因违反社区规范已被下架。' }}</p>
    </div>

    <article class="body">
      <div class="author">
        <div class="avatar" :class="{ anon: post.anonymous }">
          <img v-if="!post.anonymous && isImageAvatar(post.avatar)" :src="post.avatar" alt="头像" />
          <template v-else>{{ post.anonymous ? '匿' : (post.author || '同').slice(0, 1) }}</template>
        </div>
        <div class="who">
          <div class="name-row">
            <strong>{{ post.anonymous ? post.anonName : post.author }}</strong>
            <span v-if="!post.anonymous && post.authorRole === 'owner'" class="role-badge role-official"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.7 6.8 19.5l1-5.8-4.3-4.1 5.9-.8z" /></svg>官方</span>
            <span v-else-if="!post.anonymous && post.authorRole === 'admin'" class="role-badge role-admin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5.6c0 4.3-2.9 7.6-7 9.4-4.1-1.8-7-5.1-7-9.4V6z" /></svg>管理员</span>
            <span v-if="post.anonymous" class="tag tag-anon">匿名</span>
            <span v-if="!post.anonymous && !post.authorRole" class="tag tag-channel">认证学生</span>
          </div>
          <span class="meta">{{ post.channelName }} · {{ postTime }}</span>
        </div>
      </div>

      <p class="text">{{ post.body }}</p>

      <div v-if="post.images?.length" class="media">
        <div v-for="(img, i) in post.images" :key="i" class="media-item">
          <img
            :src="img"
            class="media-img"
            alt="图片"
            loading="lazy"
            @click="onImageClick(post.images, i)"
            @touchstart.passive="pressStart(img)"
            @touchend="pressEnd"
            @touchmove.passive="pressEnd"
            @touchcancel="pressEnd"
            @contextmenu.prevent="openAction(img)"
          />
        </div>
      </div>

      <p class="timestamp">吐鲁番 · 校园版</p>
      <p v-if="post.visibility === 'private'" class="vis-note">私密 · 仅自己可见</p>
      <p v-else-if="post.visibility === 'friends'" class="vis-note">仅好友可见</p>

      <div class="stats">
        <button class="like" :class="{ on: post.liked }" @click="like">
          <svg viewBox="0 0 24 24"><path d="M12 20.4S5.6 16.3 3.2 12.7C1.7 10.4 2.4 7 4.9 5.6c2-1.2 4.3-.6 5.8 1.1L12 8l1.3-1.3c1.5-1.7 3.8-2.3 5.8-1.1 2.5 1.4 3.2 4.8 1.7 7.1C18.4 16.3 12 20.4 12 20.4z" /></svg>
          {{ post.likes }}
        </button>
        <div class="stat"><strong>{{ comments.length }}</strong> 评论</div>

      </div>
    </article>

    <section class="comments">
      <div class="comments-head">
        <h3>全部评论 <span>{{ comments.length }}</span></h3>
        <span class="order">最新</span>
      </div>

      <div v-for="item in topComments" :key="item.id" class="comment">
        <div class="c-avatar" :class="{ anon: item.anonymous }">
          <img v-if="!item.anonymous && isImageAvatar(item.avatar)" :src="item.avatar" alt="头像" />
          <template v-else>{{ item.anonymous ? '匿' : (item.author || '同').slice(0, 1) }}</template>
        </div>
        <div class="c-main">
          <div class="c-top">
            <strong>{{ item.author }}</strong>
            <span v-if="!item.ai && item.authorRole === 'owner'" class="role-badge role-official"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.7 6.8 19.5l1-5.8-4.3-4.1 5.9-.8z" /></svg>官方</span>
            <span v-else-if="!item.ai && item.authorRole === 'admin'" class="role-badge role-admin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5.6c0 4.3-2.9 7.6-7 9.4-4.1-1.8-7-5.1-7-9.4V6z" /></svg>管理员</span>
            <span v-if="item.ai" class="tag-ai">AI</span>
            <span v-else-if="item.anonymous" class="tag-anon">匿名</span>
            <span v-else-if="!item.authorRole" class="tag-real">实名</span>
            <span class="time">{{ item.time }}</span>
          </div>
          <p v-html="renderBody(item.body)"></p>
          <div v-if="item.images && item.images.length" class="c-images">
            <img v-for="(img, i) in item.images" :key="i" :src="img" alt="评论图片" loading="lazy" decoding="async" @click.stop="onImageClick(item.images, i)" @touchstart.passive="pressStart(img)" @touchend="pressEnd" @touchmove.passive="pressEnd" @touchcancel="pressEnd" @contextmenu.prevent="openAction(img)" />
          </div>
          <div class="c-actions">
            <span>♡ {{ item.likes }}</span>
            <button class="c-act" @click="startReply(item)">回复</button>
            <button v-if="item.canDelete" class="c-del" @click="removeComment(item)">删除</button>
          </div>

          <div v-if="repliesOf(item.id).length" class="replies">
            <div v-for="reply in repliesOf(item.id)" :key="reply.id" class="comment reply">
              <div class="c-avatar" :class="{ anon: reply.anonymous }">
                <img v-if="!reply.anonymous && isImageAvatar(reply.avatar)" :src="reply.avatar" alt="头像" />
                <template v-else>{{ reply.anonymous ? '匿' : (reply.author || '同').slice(0, 1) }}</template>
              </div>
              <div class="c-main">
                <div class="c-top">
                  <strong>{{ reply.author }}</strong>
                  <span v-if="reply.ai" class="tag-ai">AI</span>
                  <span v-else-if="reply.anonymous" class="tag-anon">匿名</span>
                  <span v-else class="tag-real">实名</span>
                  <span class="time">{{ reply.time }}</span>
                </div>
                <p>
                  <span v-if="reply.replyToName" class="reply-to">回复 @{{ reply.replyToName }}：</span>
                  <span v-html="renderBody(reply.body)"></span>
                </p>
                <div v-if="reply.images && reply.images.length" class="c-images">
                  <img v-for="(img, i) in reply.images" :key="i" :src="img" alt="评论图片" loading="lazy" decoding="async" @click.stop="onImageClick(reply.images, i)" @touchstart.passive="pressStart(img)" @touchend="pressEnd" @touchmove.passive="pressEnd" @touchcancel="pressEnd" @contextmenu.prevent="openAction(img)" />
                </div>
                <div class="c-actions">
                  <button class="c-act" @click="startReply(reply, item.id)">回复</button>
                  <button v-if="reply.canDelete" class="c-del" @click="removeComment(reply)">删除</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p v-if="!comments.length" class="empty">还没有评论，来说点什么吧</p>
    </section>

    <div v-if="replyTarget" class="reply-tip">
      <span>正在回复 <strong>@{{ replyTarget.name }}</strong></span>
      <button class="cancel-reply" @click="cancelReply">取消</button>
    </div>

    <div class="comment-tools">
      <button class="tool-mini" aria-label="提及" @click="showMention = true">@</button>
      <button class="tool-mini" aria-label="表情" @click="showEmoji = true">😊</button>
      <button class="tool-mini" aria-label="添加图片" :disabled="uploadingImage" @click="pickCommentImage">
        {{ uploadingImage ? '…' : '🖼' }}
      </button>
      <div v-if="commentImages.length" class="c-img-strip">
        <div v-for="(img, i) in commentImages" :key="img" class="c-img-thumb">
          <img :src="img" alt="待发送图片" />
          <button class="c-img-rm" aria-label="移除图片" @click="commentImages.splice(i, 1)">×</button>
        </div>
      </div>
      <input ref="commentFileInput" type="file" accept="image/*" hidden @change="onCommentImage" />
    </div>

    <div class="comment-bar" :class="{ focus: commentFocused }">
      <button class="anon-toggle" :class="{ on: anonComment }" @click="anonComment = !anonComment">
        {{ anonComment ? '匿名' : '实名' }}
      </button>
      <input
        ref="inputRef"
        v-model="comment"
        :placeholder="replyTarget ? `回复 @${replyTarget.name}…` : '友善评论，让校园更好一点'"
        maxlength="500"
        @focus="commentFocused = true"
        @blur="commentFocused = false"
        @keyup.enter="send"
      />
      <button class="send" :disabled="!comment.trim()" @click="send">发送</button>
    </div>

    <transition name="fade">
      <div v-if="sheetOpen" class="mask" @click.self="sheetOpen = false">
        <div class="sheet">
          <div class="sheet-handle"></div>
          <h4>举报这条内容</h4>
          <p class="sheet-sub">请选择最符合的原因，审核员会在 30 分钟内处理高风险举报。</p>
          <button
            v-for="item in reasons"
            :key="item"
            class="reason"
            :class="{ on: reason === item }"
            @click="reason = item"
          >
            <span>{{ item }}</span>
            <i>{{ reason === item ? '✓' : '' }}</i>
          </button>
          <button class="btn btn-danger wide" @click="submitReport">提交举报</button>
          <button class="cancel" @click="sheetOpen = false">取消</button>
        </div>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="reported" class="reported-flag">已举报 · 处理中</div>
    </transition>

    <MentionPicker v-if="showMention" @select="addCommentMention" @close="showMention = false" />
    <EmojiPicker v-if="showEmoji" @pick="insertCommentEmoji" @close="showEmoji = false" />

    <div v-if="viewIndex >= 0" class="img-preview" @click.self="closeViewer">
      <img
        :src="viewImages[viewIndex]"
        alt="预览"
        @touchstart.passive="pressStart(viewImages[viewIndex])"
        @touchend="pressEnd"
        @touchmove.passive="pressEnd"
        @touchcancel="pressEnd"
        @contextmenu.prevent="openAction(viewImages[viewIndex])"
      />
      <button class="ip-close" aria-label="关闭" @click="closeViewer">×</button>
      <template v-if="viewImages.length > 1">
        <button class="ip-nav prev" aria-label="上一张" @click.stop="prevView">‹</button>
        <button class="ip-nav next" aria-label="下一张" @click.stop="nextView">›</button>
        <span class="ip-count">{{ viewIndex + 1 }} / {{ viewImages.length }}</span>
      </template>
    </div>

    <div v-if="actionImage" class="action-mask" @click.self="actionImage = ''">
      <div class="action-sheet">
        <p class="as-title">图片操作</p>
        <button class="as-btn" @click="saveImage">
          <svg viewBox="0 0 24 24"><path d="M12 4v10m0 0 4-4m-4 4-4-4" /><path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" /></svg>
          <span>保存图片</span>
        </button>
        <button class="as-btn" @click="shareImage">
          <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>
          <span>分享</span>
        </button>
        <button class="as-btn" @click="openFriendPicker">
          <svg viewBox="0 0 24 24"><path d="M21 3 3 10.5l7 3 3 7z" /></svg>
          <span>发送给好友</span>
        </button>
        <button class="as-btn" @click="askAgent">
          <svg viewBox="0 0 24 24"><path d="M12 3l2.2 5.4 5.8.5-4.4 3.8 1.3 5.6L12 15.4l-4.9 2.9 1.3-5.6L4 8.9l5.8-.5z" /></svg>
          <span>问小墙AI</span>
        </button>
        <button class="as-cancel" @click="actionImage = ''">取消</button>
      </div>
    </div>

    <div v-if="showFriendPicker" class="action-mask" @click.self="showFriendPicker = false">
      <div class="action-sheet">
        <p class="as-title">发送给好友</p>
        <div class="friend-list">
          <button
            v-for="f in friends"
            :key="f.id"
            class="friend-item"
            :disabled="sendingTo === f.id"
            @click="sendToFriend(f)"
          >
            <span class="fi-avatar">{{ (f.nickname || '同').slice(0, 1) }}</span>
            <span class="fi-name">{{ f.nickname }}</span>
            <span class="fi-state">{{ sendingTo === f.id ? '发送中…' : '发送' }}</span>
          </button>
          <p v-if="!friends.length" class="fi-empty">还没有好友，先去「消息」里添加好友吧</p>
        </div>
        <button class="as-cancel" @click="showFriendPicker = false">取消</button>
      </div>
    </div>
  </div>

  <div v-else class="empty">内容不存在或已被删除</div>
</template>

<style scoped>
.detail {
  position: relative;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  padding: 10px 0 0;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 14px 10px;
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--c-glass-strong);
  border: 1px solid var(--c-line);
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

.nav-title {
  font-size: 14px;
  font-weight: 700;
}

.audit-banner {
  display: flex;
  gap: 9px;
  margin: 0 14px 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--c-warm-soft);
  color: #fbbf24;
}

.audit-banner span {
  font-size: 12px;
}

.audit-banner p {
  font-size: 10.5px;
  line-height: 1.6;
}

.audit-banner.bad {
  background: var(--c-danger-soft);
  color: #f87171;
}

.body {
  background: var(--c-surface);
  margin: 0 12px;
  padding: 16px 15px;
  border-radius: 18px;
  border: 1px solid var(--c-line);
}

.author {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 13px;
}

.avatar {
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 17px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avatar.anon {
  background: linear-gradient(145deg, rgba(124, 108, 240, 0.16), rgba(124, 108, 240, 0.22));
  color: #8b7ff5;
}

.who {
  flex: 1;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.name-row strong {
  font-size: 14.5px;
}

.meta {
  font-size: 10.5px;
  color: var(--c-ink-3);
  margin-top: 3px;
  display: block;
}

.text {
  font-size: 16px;
  line-height: 1.78;
  letter-spacing: -0.005em;
  color: var(--c-ink);
  white-space: pre-wrap;
}

.media {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  margin-top: 14px;
}

.media-item {
  height: 150px;
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.media-item span {
  font-size: 40px;
  filter: drop-shadow(0 8px 12px rgba(16, 48, 47, 0.16));
}

.timestamp {
  font-size: 10.5px;
  color: var(--c-ink-3);
  margin-top: 14px;
}

.stats {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-top: 14px;
  padding-top: 13px;
  border-top: 1px solid var(--c-line);
}

.like {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--c-surface-2);
  font-size: 12px;
  font-weight: 700;
  color: var(--c-ink);
}

.like svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
}

.like.on {
  background: var(--c-danger-soft);
  color: #f43f5e;
}

.like.on svg {
  fill: #f43f5e;
  stroke: #f43f5e;
}

.stat {
  font-size: 11px;
  color: var(--c-ink-3);
}

.stat strong {
  color: var(--c-ink);
  font-size: 12px;
}

.comments {
  flex: 1;
  display: flex;
  flex-direction: column;
  margin: 12px 12px 0;
  padding: 15px;
  background: var(--c-surface);
  border-radius: 18px;
  border: 1px solid var(--c-line);
}

.comments .empty {
  margin: auto;
  padding: 28px 0;
}

.comments-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 14px;
}

.comments-head h3 {
  font-size: 13.5px;
}

.comments-head h3 span {
  color: var(--c-ink-3);
  font-weight: 500;
}

.order {
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.comment {
  display: flex;
  gap: 9px;
  padding: 11px 0;
  border-top: 1px solid var(--c-line);
}

.comment:first-of-type {
  border-top: none;
  padding-top: 0;
}

.c-avatar {
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 10px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.c-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.c-avatar.anon {
  background: rgba(124, 108, 240, 0.16);
  color: #8b7ff5;
}

.c-main {
  flex: 1;
}

.c-top {
  display: flex;
  align-items: center;
  gap: 8px;
}

.c-top strong {
  font-size: 12px;
}

.c-top .time {
  font-size: 10px;
  color: var(--c-ink-3);
}

.c-main p {
  font-size: 13px;
  line-height: 1.62;
  margin: 4px 0 5px;
  color: var(--c-ink-2);
}

.c-actions {
  display: flex;
  gap: 14px;
  font-size: 10px;
  color: var(--c-ink-3);
}

.tag-anon,
.tag-real {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 999px;
}

.tag-anon {
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.tag-ai {
  background: rgba(124, 108, 240, 0.16);
  color: #8b7ff5;
}

.mention {
  color: var(--c-primary-deep);
  font-weight: 600;
}

.c-images {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 6px;
}

.c-images img {
  width: 64px;
  height: 64px;
  object-fit: cover;
  border-radius: 10px;
  display: block;
}

.comment-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 16px 0;
  flex-wrap: wrap;
}

.tool-mini {
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 50%;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.tool-mini:disabled {
  opacity: 0.6;
}

.c-img-strip {
  display: flex;
  gap: 6px;
}

.c-img-thumb {
  position: relative;
  width: 40px;
  height: 40px;
  border-radius: 9px;
  overflow: hidden;
}

.c-img-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.c-img-rm {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  background: rgba(10, 26, 24, 0.7);
  color: #fff;
  font-size: 10px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.img-preview {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(4, 12, 11, 0.94);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.img-preview img {
  max-width: 100%;
  max-height: 82vh;
  object-fit: contain;
  border-radius: 10px;
}

.ip-close {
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

.ip-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 24px;
}

.ip-nav.prev {
  left: 14px;
}

.ip-nav.next {
  right: 14px;
}

.ip-count {
  position: absolute;
  top: 22px;
  left: 50%;
  transform: translateX(-50%);
  color: rgba(255, 255, 255, 0.8);
  font-size: 12px;
}

.img-preview img,
.media-img,
.c-images img {
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  user-select: none;
}

.action-mask {
  position: fixed;
  inset: 0;
  z-index: 96;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.action-sheet {
  width: 100%;
  padding: 10px 16px calc(12px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 70vh;
}

.as-title {
  padding: 6px 4px 8px;
  font-size: 12px;
  color: var(--c-ink-3);
  text-align: center;
}

.as-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 52px;
  padding: 0 14px;
  border-radius: 14px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  color: var(--c-ink);
  font-size: 14px;
  font-weight: 600;
}

.as-btn svg {
  width: 20px;
  height: 20px;
  flex: none;
  fill: none;
  stroke: var(--c-primary-deep);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.as-btn:active {
  background: var(--c-primary-soft);
}

.as-cancel {
  height: 46px;
  margin-top: 2px;
  border-radius: 14px;
  background: transparent;
  color: var(--c-ink-2);
  font-size: 14px;
  font-weight: 600;
}

.friend-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
}

.friend-item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 50px;
  padding: 0 12px;
  border-radius: 13px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  color: var(--c-ink);
  font-size: 13.5px;
  font-weight: 600;
}

.friend-item:disabled {
  opacity: 0.6;
}

.fi-avatar {
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 50%;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.fi-name {
  flex: 1;
  text-align: left;
}

.fi-state {
  font-size: 12px;
  color: var(--c-primary-deep);
  font-weight: 600;
}

.fi-empty {
  padding: 16px 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--c-ink-3);
}

.vis-note {
  display: inline-block;
  margin-top: 4px;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--c-surface-2);
  color: var(--c-ink-3);
}

.tag-real {
  background: var(--c-surface-2);
  color: var(--c-ink-3);
}

.c-del {
  font-size: 10px;
  font-weight: 600;
  color: var(--c-danger);
}

.c-act {
  font-size: 10px;
  font-weight: 600;
  color: var(--c-primary-deep);
}

.replies {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 12px;
  background: var(--c-surface-2);
}

.comment.reply {
  padding: 0;
  margin: 0;
}

.comment.reply .c-avatar {
  width: 24px;
  height: 24px;
  border-radius: 8px;
  font-size: 10px;
}

.comment.reply .c-main p {
  margin: 3px 0 4px;
}

.reply-to {
  color: var(--c-primary-deep);
  font-weight: 600;
}

.reply-tip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 6px 16px;
  padding: 8px 12px;
  border-radius: 10px;
  background: var(--c-primary-soft);
  font-size: 11.5px;
  color: var(--c-primary-deep);
}

.reply-tip strong {
  font-weight: 800;
}

.cancel-reply {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-danger);
}

.comment-bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 4px 12px calc(12px + env(safe-area-inset-bottom));
  padding: 8px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: 16px;
  z-index: 1;
}

.anon-toggle {
  flex: none;
  height: 32px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-2);
}

.anon-toggle.on {
  background: var(--c-primary-soft);
  border-color: transparent;
  color: var(--c-primary-deep);
}

.comment-bar input {
  flex: 1;
  min-width: 0;
  height: 36px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 12.5px;
  outline: none;
}

.comment-bar input:focus {
  border-color: var(--c-primary);
  background: var(--c-surface);
}

.send {
  flex: none;
  height: 34px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--c-primary);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.send:disabled {
  opacity: 0.4;
}

.mask {
  position: fixed;
  inset: 0;
  background: rgba(9, 32, 31, 0.45);
  z-index: 60;
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.sheet {
  width: 375px;
  max-width: 100%;
  background: var(--c-surface);
  border-radius: 22px 22px 0 0;
  padding: 10px 16px 22px;
  max-height: 82vh;
  overflow-y: auto;
}

.sheet-handle {
  width: 38px;
  height: 4px;
  border-radius: 2px;
  background: var(--c-line-strong);
  margin: 0 auto 14px;
}

.sheet h4 {
  font-size: 16px;
  margin-bottom: 5px;
}

.sheet-sub {
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
  margin-bottom: 12px;
}

.reason {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 13px;
  border-radius: 12px;
  background: var(--c-surface-2);
  margin-bottom: 7px;
  font-size: 12.5px;
  font-weight: 500;
}

.reason.on {
  background: var(--c-danger-soft);
  color: #f87171;
  font-weight: 700;
}

.reason i {
  font-style: normal;
  font-size: 12px;
}

.wide {
  width: 100%;
  margin-top: 8px;
}

.cancel {
  width: 100%;
  height: 40px;
  margin-top: 8px;
  font-size: 12.5px;
  color: var(--c-ink-3);
}

.reported-flag {
  position: fixed;
  right: 14px;
  bottom: 82px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--c-danger-soft);
  color: #f87171;
  font-size: 10px;
  font-weight: 700;
}
.media-img {
  width: 100%;
  border-radius: 14px;
  display: block;
}
</style>