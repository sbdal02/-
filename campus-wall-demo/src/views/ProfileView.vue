<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { currentUser, logoutSession, pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const stats = ref({ posts: 0, favorites: 0 })

const avatarIsImage = computed(() => {
  const v = String(currentUser.avatar || '')
  return /^(https?:)?\/\//.test(v) || v.startsWith('/uploads')
})

onMounted(async () => {
  try {
    const res = await api.myStats()
    stats.value = { posts: res.posts, favorites: res.favorites }
  } catch {
    /* 忽略 */
  }
})

async function logout() {
  await logoutSession()
  pushToast('已退出登录')
  router.replace('/m/login')
}

function openMap() {
  const keyword = encodeURIComponent(currentUser.school || '吐鲁番职业技术学院')
  window.open(`https://uri.amap.com/search?keyword=${keyword}`, '_blank')
}

</script>

<template>
  <div class="profile">

    <button class="user-block" @click="router.push('/m/profile/edit')">
      <div class="avatar">
        <img v-if="avatarIsImage" :src="currentUser.avatar" alt="头像" />
        <template v-else>{{ (currentUser.name || '同').slice(0, 1) }}</template>
      </div>
      <div class="identity">
        <div class="name-row">
          <strong>{{ currentUser.name || '同学' }}</strong>
          <span class="badge" :class="currentUser.isAdmin ? 'admin' : 'student'">
            {{ currentUser.isAdmin ? '管理员' : '学生' }}
          </span>
        </div>
        <p class="uid">用户ID：{{ currentUser.uid || '—' }}</p>
        <button class="school" @click.stop="openMap">
          <svg viewBox="0 0 24 24"><path d="M12 21s-7-5.3-7-11a7 7 0 0 1 14 0c0 5.7-7 11-7 11z" /><circle cx="12" cy="10" r="2.6" /></svg>
          {{ currentUser.school }}
        </button>
      </div>
      <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
    </button>

    <section class="group">
      <button class="row" @click="router.push('/m/profile/posts')">
        <span class="icon teal">
          <svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 16a2 2 0 0 1 2-2h13" /></svg>
        </span>
        <span class="label">我的发帖</span>
        <span class="value">{{ stats.posts || '' }}</span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      <button class="row" @click="router.push('/m/friends')">
        <span class="icon sky">
          <svg viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
        </span>
        <span class="label">我的好友</span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      <button class="row" @click="router.push('/m/favorites')">
        <span class="icon amber">
          <svg viewBox="0 0 24 24"><path d="M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1z" /></svg>
        </span>
        <span class="label">我的收藏</span>
        <span class="value">{{ stats.favorites || '' }}</span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      <button class="row" @click="router.push('/m/agent')">
        <span class="icon violet">
          <svg viewBox="0 0 24 24"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" /></svg>
        </span>
        <span class="label">小墙AI 聊天记录</span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </section>

    <section class="group">
      <button v-if="currentUser.isAdmin" class="row" @click="router.push('/admin/dashboard')">
        <span class="icon orange">
          <svg viewBox="0 0 24 24"><path d="M12 3l8 4v5c0 5-3.5 8.4-8 9-4.5-.6-8-4-8-9V7z" /></svg>
        </span>
        <span class="label">管理后台</span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      <button class="row" @click="router.push('/m/settings')">
        <span class="icon gray">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55h0a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v0a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.5 1z" /></svg>
        </span>
        <span class="label">设置</span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </section>

    <button class="logout" @click="logout">退出登录</button>
    <p class="version">吐职院校园墙 v1.0</p>

  </div>
</template>

<style scoped>
.profile {
  padding: 10px 0 24px;
  position: relative;
}


.user-block {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 18px 16px;
  background: var(--c-surface);
  text-align: left;
  transition: background 0.16s ease;
}

.user-block:active {
  background: var(--c-surface-2);
}

.avatar {
  width: 60px;
  height: 60px;
  flex: none;
  border-radius: 12px;
  overflow: hidden;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 24px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.identity {
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.name-row strong {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.badge {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
}

.badge.admin {
  background: var(--c-warm-soft);
  color: #f59e0b;
}

.badge.student {
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.uid {
  font-size: 12px;
  color: var(--c-ink-3);
  margin-top: 4px;
}

.school {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--c-ink-3);
  margin-top: 3px;
  padding: 0;
}

.school svg {
  width: 11px;
  height: 11px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.group {
  margin-top: 10px;
  background: var(--c-surface);
}

.row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  text-align: left;
  border-bottom: 1px solid var(--c-line);
  transition: background 0.16s ease;
}

.row:last-child {
  border-bottom: none;
}

.row:active {
  background: var(--c-surface-2);
}

.icon {
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: #fff;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.icon.teal { background: var(--c-accent-2); }
.icon.sky { background: #0ea5e9; }
.icon.amber { background: #f59e0b; }
.icon.violet { background: #7c6cf0; }
.icon.orange { background: #f97316; }
.icon.gray { background: #64748b; }

.label {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 500;
}

.value {
  flex: none;
  font-size: 13px;
  color: var(--c-ink-3);
}

.chev {
  width: 15px;
  height: 15px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.5;
}

.logout {
  width: 100%;
  margin-top: 10px;
  padding: 14px;
  background: var(--c-surface);
  font-size: 15px;
  font-weight: 600;
  color: var(--c-danger);
  transition: background 0.16s ease;
}

.logout:active {
  background: var(--c-surface-2);
}

.version {
  text-align: center;
  font-size: 11px;
  color: var(--c-ink-3);
  margin-top: 18px;
}

</style>