<script setup>
import { computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { currentUser, pushToast } from '../../store'

const route = useRoute()
const router = useRouter()

onMounted(() => {
  if (!currentUser.isAdmin) {
    pushToast('仅管理员可访问后台', 'error')
    router.replace('/m/home')
  }
})

const nav = computed(() => [
  { path: '/admin/dashboard', label: '运营概览', icon: '◧' },
  { path: '/admin/content', label: '内容管理', icon: '▤' },
  { path: '/admin/users', label: '用户管理', icon: '☺' },
  { path: '/admin/feedback', label: '意见反馈', icon: '✉' },
  { path: '/admin/logs', label: '操作日志', icon: '▦' }
])

const title = computed(() => route.meta.title || '管理后台')
</script>

<template>
  <div class="admin">
    <aside class="side">
      <div class="brand">
        <div class="mark">火</div>
        <div>
          <strong>火洲校园墙</strong>
          <span>审核与管理后台</span>
        </div>
      </div>

      <div class="school-card">
        <span class="sc-dot"></span>
        <div>
          <strong>{{ currentUser.school }}</strong>
          <span>唯一管理员 · 全站管理</span>
        </div>
      </div>

      <nav class="nav">
        <router-link
          v-for="item in nav"
          :key="item.path"
          :to="item.path"
          :replace="route.path !== '/admin/dashboard'"
          class="nav-item"
          :class="{ on: route.path === item.path }"
        >
          <span class="n-icon">{{ item.icon }}</span>
          <span class="n-label">{{ item.label }}</span>
          <em v-if="item.badge" class="badge">{{ item.badge }}</em>
        </router-link>
      </nav>

      <div class="side-foot">
        <router-link to="/m/home" class="back-link">← 返回学生端</router-link>
        <p>火洲校园墙 · 管理后台</p>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="bar-left">
          <button class="top-back" aria-label="返回" @click="$back()">
            <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
            <span>返回</span>
          </button>
          <div class="crumb">
            <span>管理后台</span>
            <i>/</i>
            <strong>{{ title }}</strong>
          </div>
        </div>
        <div class="top-actions">
          <span class="env">管理员</span>
          <div class="admin-user">
            <span class="au-avatar">{{ (currentUser.name || '管').slice(0, 1) }}</span>
            <div>
              <strong>{{ currentUser.name || '管理员' }}</strong>
              <span>{{ currentUser.email }}</span>
            </div>
          </div>
        </div>
      </header>
      <div class="content">
        <router-view />
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin {
  display: flex;
  min-height: 100vh;
  background: var(--c-bg);
}

.side {
  width: 236px;
  flex: none;
  background: #0d2b2a;
  color: #dff3ef;
  padding: 22px 16px;
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
}

.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 4px;
}

.mark {
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: linear-gradient(145deg, #6ee7d7, #38bdf8);
  color: #0b2f2d;
  font-size: 18px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.brand strong {
  display: block;
  font-size: 13.5px;
}

.brand span {
  font-size: 10px;
  color: rgba(223, 243, 239, 0.5);
}

.school-card {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 20px 0 18px;
  padding: 11px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.sc-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.18);
}

.school-card strong {
  display: block;
  font-size: 11.5px;
}

.school-card span {
  font-size: 9px;
  color: rgba(223, 243, 239, 0.45);
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 42px;
  padding: 0 12px;
  border-radius: 10px;
  font-size: 12.5px;
  color: rgba(223, 243, 239, 0.62);
  transition: all 0.16s ease;
}

.nav-item:hover {
  background: rgba(255, 255, 255, 0.05);
  color: #eafaf7;
}

.nav-item.on {
  background: rgba(110, 231, 215, 0.14);
  color: #6ee7d7;
  font-weight: 700;
}

.n-icon {
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.07);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
}

.nav-item.on .n-icon {
  background: rgba(110, 231, 215, 0.2);
}

.n-label {
  flex: 1;
}

.badge {
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 999px;
  background: #f43f5e;
  color: #fff;
  font-size: 9.5px;
  font-style: normal;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.side-foot {
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.back-link {
  font-size: 11px;
  color: #6ee7d7;
  font-weight: 600;
}

.side-foot p {
  font-size: 9px;
  color: rgba(223, 243, 239, 0.32);
  margin-top: 8px;
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  height: 64px;
  flex: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 28px;
  background: var(--c-glass-strong);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--c-line);
  position: sticky;
  top: 0;
  z-index: 10;
}

.crumb {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--c-ink-3);
}

.crumb strong {
  color: var(--c-ink);
  font-size: 13px;
}

.crumb i {
  font-style: normal;
  color: rgba(223, 243, 239, 0.62);
}

.bar-left {
  display: flex;
  align-items: center;
  min-width: 0;
}

.top-back {
  display: none;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 14px;
}

.env {
  font-size: 10px;
  font-weight: 700;
  color: #f59e0b;
  background: var(--c-warm-soft);
  padding: 4px 9px;
  border-radius: 6px;
}

.admin-user {
  display: flex;
  align-items: center;
  gap: 8px;
}

.au-avatar {
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 12px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.admin-user strong {
  display: block;
  font-size: 11.5px;
}

.admin-user span {
  font-size: 9px;
  color: var(--c-ink-3);
}

.content {
  padding: 24px 28px 40px;
  max-width: 1280px;
  width: 100%;
}

@media (max-width: 900px) {
  .admin {
    flex-direction: column;
  }

  .side {
    width: 100%;
    height: auto;
    position: static;
    padding: 10px 12px;
    flex-direction: row;
    align-items: center;
    gap: 10px;
    overflow: hidden;
  }

  .brand {
    flex: none;
    padding: 0;
  }

  .brand div:last-child {
    display: none;
  }

  .mark {
    width: 30px;
    height: 30px;
    border-radius: 9px;
    font-size: 14px;
  }

  .school-card,
  .side-foot {
    display: none;
  }

  .nav {
    flex: 1;
    flex-direction: row;
    gap: 4px;
    overflow-x: auto;
    padding-bottom: 2px;
  }

  .nav-item {
    flex: none;
    height: 34px;
    padding: 0 12px;
    border-radius: 9px;
    font-size: 12.5px;
    white-space: nowrap;
  }

  .n-icon,
  .badge {
    display: none;
  }

  .n-label {
    display: block;
    flex: none;
  }

  .main {
    width: 100%;
  }

  .topbar {
    height: 50px;
    padding: 0 14px;
  }

  .bar-left {
    gap: 6px;
  }

  .top-back {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    height: 30px;
    padding: 0 9px 0 4px;
    border: none;
    border-radius: 9px;
    background: var(--c-surface-2);
    color: var(--c-ink);
    font-size: 12px;
    font-weight: 600;
  }

  .top-back svg {
    width: 16px;
    height: 16px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .crumb span,
  .crumb i {
    display: none;
  }

  .env {
    display: none;
  }

  .admin-user div {
    display: none;
  }

  .au-avatar {
    width: 28px;
    height: 28px;
    border-radius: 9px;
  }

  .content {
    padding: 14px 12px 28px;
  }
}
</style>