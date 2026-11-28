<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { logoutSession, pushToast } from '../store'

const router = useRouter()
const { t } = useI18n()

const groups = computed(() => [
  {
    title: t('settings.account'),
    items: [
      { name: t('settings.accountSecurity'), path: '/m/settings/account' },
      { name: '登录设备管理', path: '/m/settings/devices' },
      { name: t('settings.privacy'), path: '/m/privacy' }
    ]
  },
  {
    title: t('settings.service'),
    items: [
      { name: t('settings.display'), path: '/m/settings/display' },
      { name: t('settings.storage'), path: '/m/settings/storage' },
      { name: t('settings.rules'), path: '/m/rules' },
      { name: t('settings.about'), path: '/m/about' },
      { name: t('settings.feedback'), path: '/m/feedback' }
    ]
  }
])

async function logout() {
  if (!window.confirm(t('settings.logoutConfirm'))) return
  await logoutSession()
  pushToast(t('settings.loggedOut'))
  router.replace('/m/login')
}
</script>

<template>
  <div class="settings">
    <header class="nav">
      <button class="nav-icon" aria-label="back" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">{{ t('settings.title') }}</span>
      <span class="nav-spacer"></span>
    </header>

    <template v-for="group in groups" :key="group.title">
      <p class="sec-title">{{ group.title }}</p>
      <section class="group">
        <button v-for="item in group.items" :key="item.path" class="row" @click="router.push(item.path)">
          <span class="label">{{ item.name }}</span>
          <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      </section>
    </template>

    <button class="logout" @click="logout">{{ t('settings.logout') }}</button>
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
  padding: 4px 14px 12px;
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
  margin: 16px 18px 8px;
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  letter-spacing: 0.04em;
}

.group {
  margin: 0 14px;
  border-radius: 18px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 50px;
  padding: 0 16px;
  border-bottom: 1px solid var(--c-line);
  text-align: left;
}

.row:last-child {
  border-bottom: none;
}

.row:active {
  background: var(--c-surface-2);
}

.label {
  font-size: 13.5px;
  color: var(--c-ink);
  font-weight: 600;
}

.chev {
  width: 16px;
  height: 16px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.logout {
  display: block;
  width: calc(100% - 28px);
  height: 48px;
  margin: 24px 14px 0;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  color: #e11d48;
  font-size: 14px;
  font-weight: 700;
}

.logout:active {
  background: rgba(225, 29, 72, 0.08);
}
</style>