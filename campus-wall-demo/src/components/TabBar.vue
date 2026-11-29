<script setup>
import { useRoute, useRouter } from 'vue-router'
import { state } from '../store'

const route = useRoute()
const router = useRouter()

const tabs = [
  {
    key: 'home',
    label: '首页',
    path: '/m/home',
    icon: 'M3 10.5 12 3l9 7.5V21a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z'
  },
  {
    key: 'channels',
    label: '发现',
    path: '/m/channels',
    icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM15.5 8.5l-2 5-5 2 2-5z'
  },
  {
    key: 'messages',
    label: '消息',
    path: '/m/messages',
    icon: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H7l-4 3v-4.2A8.5 8.5 0 1 1 21 11.5z'
  },
  {
    key: 'profile',
    label: '我的',
    path: '/m/profile',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0'
  }
]

function isActive(key) {
  return route.meta.tabKey === key
}
</script>

<template>
  <nav class="tabbar">
    <template v-for="(tab, index) in tabs" :key="tab.key">
      <router-link
        :to="tab.path"
        :replace="route.path !== '/m/home'"
        class="tab"
        :class="{ active: isActive(tab.key) }"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path :d="tab.icon" />
        </svg>
        <span v-if="tab.key === 'messages' && state.unread" class="badge">{{ state.unread > 99 ? '99+' : state.unread }}</span>
        <span>{{ tab.label }}</span>
      </router-link>

      <div v-if="index === 1" class="tab-center">
        <button class="fab" aria-label="发布" @click="router.push('/m/publish')">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <span class="fab-label">发布</span>
      </div>
    </template>
  </nav>
</template>

<style scoped>
.tabbar {
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: calc(12px + env(safe-area-inset-bottom));
  display: flex;
  align-items: center;
  padding: 6px;
  border-radius: 28px;
  background: var(--c-glass);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border: 1px solid var(--c-glass-border);
  box-shadow:
    0 12px 32px rgba(9, 42, 40, 0.14),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  z-index: 20;
  will-change: transform, opacity;
  transition: transform 0.28s cubic-bezier(0.22, 0.9, 0.3, 1), opacity 0.22s ease;
}

.tabbar.is-hidden {
  transform: translateY(calc(100% + 28px));
  opacity: 0;
  pointer-events: none;
}

.tab {
  flex: 1;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 8px 4px;
  border-radius: 20px;
  color: #93a8a6;
  font-size: 10px;
  font-weight: 600;
  transition: color 0.25s ease, transform 0.18s ease;
}

.tab svg {
  width: 21px;
  height: 21px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.tab:active {
  transform: scale(0.92);
}

.badge {
  position: absolute;
  top: 3px;
  right: 22%;
  min-width: 16px;
  height: 16px;
  padding: 0 4px;
  border-radius: 999px;
  background: #fa5151;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.18);
}

.tab.active {
  color: var(--c-ink);
  font-weight: 800;
}

.tab.active svg {
  transform: translateY(-1px) scale(1.08);
}

.tab.active::before {
  content: '';
  position: absolute;
  inset: 2px;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(20, 184, 166, 0.16), rgba(56, 189, 248, 0.1));
  border: 1px solid rgba(255, 255, 255, 0.85);
  box-shadow: inset 0 1px 2px rgba(255, 255, 255, 0.6);
  z-index: -1;
  animation: pill-in 0.3s cubic-bezier(0.34, 1.4, 0.64, 1);
}

@keyframes pill-in {
  from {
    opacity: 0;
    transform: scale(0.82);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.tab-center {
  width: 66px;
  flex: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}

.fab {
  width: 50px;
  height: 50px;
  margin-top: -26px;
  border-radius: 50%;
  background: linear-gradient(140deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow:
    0 10px 24px rgba(14, 165, 164, 0.4),
    inset 0 1px 2px rgba(255, 255, 255, 0.35);
  border: 4px solid var(--c-bg);
  transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.fab:active {
  transform: scale(0.9);
}

.fab svg {
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
}

.fab-label {
  font-size: 10px;
  font-weight: 700;
  color: var(--c-primary-deep);
}
</style>