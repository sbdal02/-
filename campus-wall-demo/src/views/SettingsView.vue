<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()

const groups = [
  {
    title: '账号',
    items: [
      { name: '账号安全', path: '/m/settings/account' },
      { name: '隐私安全', path: '/m/privacy' }
    ]
  },
  {
    title: '服务',
    items: [
      { name: '深色模式', path: '/m/theme' },
      { name: '存储', path: '/m/settings/storage' },
      { name: '用户协议', path: '/m/rules' },
      { name: '关于火洲校园墙', path: '/m/about' },
      { name: '意见反馈', path: '/m/feedback' }
    ]
  }
]
</script>

<template>
  <div class="settings">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">设置</span>
      <span class="nav-spacer"></span>
    </header>

    <template v-for="group in groups" :key="group.title">
      <p class="sec-title">{{ group.title }}</p>
      <section class="group">
        <button v-for="item in group.items" :key="item.name" class="row" @click="router.push(item.path)">
          <span class="label">{{ item.name }}</span>
          <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </section>
    </template>
  </div>
</template>

<style scoped>
.settings {
  padding: 10px 0 24px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 16px 12px;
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

.nav-spacer {
  width: 34px;
}

.sec-title {
  font-size: 13px;
  font-weight: 700;
  color: var(--c-ink-3);
  margin: 12px 16px 8px;
}

.group {
  background: var(--c-surface);
}

.row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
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

.label {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 500;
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
</style>