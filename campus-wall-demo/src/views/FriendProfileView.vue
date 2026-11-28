<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import PostCard from '../components/PostCard.vue'
import { pushToast } from '../store'
import { api } from '../api'
import WallpaperPicker from '../components/WallpaperPicker.vue'
import { chatWall } from '../wallpaper'

const route = useRoute()
const router = useRouter()
const profile = ref(null)
const posts = ref([])
const loading = ref(true)
const remark = ref('')
const blocked = ref(false)
const muted = ref(false)
const pinned = ref(false)
const isFriend = ref(false)
const showRemark = ref(false)
const remarkDraft = ref('')
const showReport = ref(false)
const showWallpaper = ref(false)
const reportReason = ref('')
const acting = ref(false)

const displayName = computed(() => remark.value || profile.value?.nickname || '同学')

async function load() {
  loading.value = true
  try {
    const res = await api.userProfile(route.params.id)
    profile.value = res.user
    posts.value = (res.posts || []).map((p) => ({ ...p, status: 'published' }))
    remark.value = res.remark || ''
    isFriend.value = Boolean(res.isFriend)
    blocked.value = Boolean(res.blocked)
    muted.value = Boolean(res.muted)
    pinned.value = Boolean(res.pinned)
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

function openRemark() {
  remarkDraft.value = remark.value
  showRemark.value = true
}

async function saveRemark() {
  if (acting.value) return
  acting.value = true
  try {
    const res = await api.setRemark(route.params.id, remarkDraft.value.trim())
    remark.value = res.remark || ''
    showRemark.value = false
    pushToast('备注已保存')
  } catch (error) {
    pushToast(error.message || '保存失败', 'error')
  } finally {
    acting.value = false
  }
}

async function toggleBlock() {
  if (acting.value) return
  const next = !blocked.value
  if (next && !window.confirm(`确定拉黑「${displayName.value}」吗？拉黑后将无法互相发送消息。`)) return
  acting.value = true
  try {
    await (next ? api.blockUser(route.params.id) : api.unblockUser(route.params.id))
    blocked.value = next
    pushToast(next ? '已加入黑名单' : '已解除拉黑')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    acting.value = false
  }
}

async function togglePref(key) {
  if (acting.value) return
  acting.value = true
  const next = key === 'pinned' ? !pinned.value : !muted.value
  try {
    const res = await api.setChatPrefs(route.params.id, { [key]: next })
    if (key === 'pinned') {
      pinned.value = Boolean(res.pinned)
      pushToast(pinned.value ? '已置顶聊天' : '已取消置顶')
    } else {
      muted.value = Boolean(res.muted)
      pushToast(muted.value ? '已开启消息免打扰' : '已关闭消息免打扰')
    }
  } catch (error) {
    pushToast(error.message || '设置失败', 'error')
  } finally {
    acting.value = false
  }
}

async function clearChat() {
  if (acting.value) return
  if (!window.confirm('清空后你看不到这段聊天记录，对方不受影响，确定吗？')) return
  acting.value = true
  try {
    await api.clearChat(route.params.id)
    pushToast('聊天记录已清空')
  } catch (error) {
    pushToast(error.message || '清空失败', 'error')
  } finally {
    acting.value = false
  }
}

async function removeFriend() {
  if (acting.value) return
  if (!window.confirm(`删除好友「${displayName.value}」后，好友关系和聊天记录都会被清空，确定吗？`)) return
  acting.value = true
  try {
    await api.deleteFriend(route.params.id)
    pushToast('已删除好友并清空聊天记录')
    router.replace('/m/messages')
  } catch (error) {
    pushToast(error.message || '删除失败', 'error')
  } finally {
    acting.value = false
  }
}

async function submitReport() {
  const reason = reportReason.value.trim()
  if (!reason) {
    pushToast('请填写举报原因', 'error')
    return
  }
  if (acting.value) return
  acting.value = true
  try {
    await api.reportUser(route.params.id, reason)
    showReport.value = false
    reportReason.value = ''
    pushToast('举报已提交，管理员会尽快处理')
  } catch (error) {
    pushToast(error.message || '提交失败', 'error')
  } finally {
    acting.value = false
  }
}

function openPost(post) {
  router.push(`/m/post/${post.id}`)
}
</script>

<template>
  <div class="fp">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">好友资料</span>
      <span class="nav-space"></span>
    </header>

    <div v-if="loading" class="empty">加载中…</div>

    <template v-else-if="profile">
      <section class="card hero">
        <Avatar :src="profile.avatar" :name="profile.nickname" :size="64" />
        <div class="hero-main">
          <h1>{{ displayName }}</h1>
          <p v-if="remark" class="nick">昵称：{{ profile.nickname }}</p>
          <p class="uid">ID：{{ profile.uid }}</p>
          <p v-if="profile.college || profile.major" class="meta">
            {{ profile.college || '未填写学院' }}<template v-if="profile.major"> · {{ profile.major }}</template>
          </p>
        </div>
      </section>

      <section class="card actions">
        <button class="act" @click="openRemark">
          <svg viewBox="0 0 24 24"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
          <span>设置备注</span>
          <em>{{ remark || '未设置' }}</em>
        </button>
        <button class="act" @click="showReport = true">
          <svg viewBox="0 0 24 24"><path d="M4 21V4h11l-1.5 3.5H20l-1.5 4H9" /></svg>
          <span>举报</span>
        </button>
        <button class="act" @click="showWallpaper = true">
          <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 18l4.5-4.5 3.5 3.5 3-3L20 18" /></svg>
          <span>聊天壁纸</span>
          <em>{{ chatWall ? '已自定义' : '默认' }}</em>
        </button>
      </section>

      <WallpaperPicker v-if="showWallpaper" target="chat" @close="showWallpaper = false" />

      <section class="pref-row">
        <button class="pref-chip" :class="{ on: pinned }" :disabled="acting" @click="togglePref('pinned')">
          <span class="pc-label">置顶聊天</span>
          <span class="switch" :class="{ on: pinned }"><i></i></span>
        </button>
        <button class="pref-chip" :class="{ on: muted }" :disabled="acting" @click="togglePref('muted')">
          <span class="pc-label">消息免打扰</span>
          <span class="switch" :class="{ on: muted }"><i></i></span>
        </button>
      </section>

      <section class="card danger">
        <button class="act danger-btn" :class="{ on: blocked }" :disabled="acting" @click="toggleBlock">
          <span>{{ blocked ? '解除拉黑' : '加入黑名单' }}</span>
        </button>
        <button class="act danger-btn" :disabled="acting" @click="clearChat">
          <span>清空聊天记录</span>
        </button>
        <button v-if="isFriend" class="act danger-btn" :disabled="acting" @click="removeFriend">
          <span>删除好友</span>
        </button>
      </section>

      <p class="sec-label">TA 的公开动态 <span>{{ posts.length }}</span></p>
      <div class="post-list">
        <PostCard v-for="p in posts" :key="p.id" :post="p" @open="openPost(p)" />
        <p v-if="!posts.length" class="empty">还没有公开动态</p>
      </div>
    </template>

    <div v-if="showRemark" class="mask" @click.self="showRemark = false">
      <div class="sheet">
        <p class="sheet-title">设置备注</p>
        <input v-model="remarkDraft" class="sheet-input" placeholder="给 TA 起个备注名（最多 20 字）" maxlength="20" />
        <button class="sheet-primary" :disabled="acting" @click="saveRemark">{{ acting ? '保存中…' : '保存' }}</button>
        <button class="sheet-cancel" @click="showRemark = false">取消</button>
      </div>
    </div>

    <div v-if="showReport" class="mask" @click.self="showReport = false">
      <div class="sheet">
        <p class="sheet-title">举报 {{ displayName }}</p>
        <textarea v-model="reportReason" class="sheet-textarea" placeholder="请描述举报原因，例如骚扰、冒充他人、发布违规内容" maxlength="200"></textarea>
        <button class="sheet-primary" :disabled="acting" @click="submitReport">{{ acting ? '提交中…' : '提交举报' }}</button>
        <button class="sheet-cancel" @click="showReport = false">取消</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fp {
  padding: 14px 16px 28px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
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
  font-size: 15px;
  font-weight: 800;
}

.nav-space {
  width: 34px;
}

.card {
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.hero {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
}

.hero-main {
  min-width: 0;
}

.hero-main h1 {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.nick {
  margin-top: 3px;
  font-size: 11px;
  color: var(--c-ink-3);
}

.uid {
  margin-top: 2px;
  font-size: 11px;
  color: var(--c-ink-3);
}

.meta {
  margin-top: 6px;
  font-size: 11.5px;
  color: var(--c-ink-2);
}

.actions,
.danger {
  margin-top: 12px;
}

.act {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 50px;
  padding: 0 16px;
  border-bottom: 1px solid var(--c-line);
  color: var(--c-ink);
  font-size: 13px;
  font-weight: 600;
  text-align: left;
}

.act:last-child {
  border-bottom: none;
}

.act svg {
  width: 18px;
  height: 18px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-2);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.act span {
  flex: 1;
}

.act em {
  font-style: normal;
  font-size: 11.5px;
  color: var(--c-ink-3);
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pref-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 12px;
}

.pref-chip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  height: 46px;
  padding: 0 12px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 6px 18px rgba(9, 42, 40, 0.04);
  transition: background 0.18s ease, border-color 0.18s ease;
}

.pref-chip.on {
  background: var(--c-primary-soft);
  border-color: rgba(20, 184, 166, 0.32);
}

.pref-chip:disabled {
  opacity: 0.65;
}

.pc-label {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-ink);
  white-space: nowrap;
}

.switch {
  flex: none;
  width: 34px;
  height: 20px;
  border-radius: 999px;
  background: var(--c-line-strong);
  position: relative;
  transition: background 0.18s ease;
}

.switch i {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
  transition: left 0.18s ease;
}

.switch.on {
  background: var(--c-primary);
}

.switch.on i {
  left: 16px;
}

.danger-btn {
  justify-content: center;
  color: #e11d48;
  font-weight: 700;
}

.danger-btn.on {
  color: var(--c-primary-deep);
}

.danger-btn:disabled {
  opacity: 0.6;
}

.sec-label {
  margin: 18px 2px 10px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-ink-2);
}

.sec-label span {
  font-size: 11px;
  color: var(--c-ink-3);
}

.post-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.empty {
  padding: 26px 0;
  text-align: center;
  font-size: 12px;
  color: var(--c-ink-3);
}

.mask {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  padding: 14px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.sheet-title {
  font-size: 14px;
  font-weight: 800;
  text-align: center;
}

.sheet-input,
.sheet-textarea {
  width: 100%;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 13px;
  outline: none;
}

.sheet-textarea {
  min-height: 96px;
  resize: none;
  line-height: 1.6;
}

.sheet-primary {
  height: 46px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}

.sheet-primary:disabled {
  opacity: 0.6;
}

.sheet-cancel {
  height: 42px;
  border-radius: 14px;
  color: var(--c-ink-2);
  font-size: 13px;
  font-weight: 600;
}
</style>