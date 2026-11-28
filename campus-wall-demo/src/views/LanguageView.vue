<script setup>
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { LANGUAGES, setLocale } from '../i18n'
import { pushToast } from '../store'

const router = useRouter()
const { t, locale } = useI18n()

const PENDING = ['za', 'ii']

function pick(code) {
  setLocale(code)
  pushToast(t('common.done'))
}
</script>

<template>
  <div class="lang">
    <header class="nav">
      <button class="nav-icon" aria-label="back" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">{{ t('language.title') }}</span>
      <span class="nav-space"></span>
    </header>

    <p class="hint">{{ t('language.hint') }}</p>

    <section class="card">
      <button
        v-for="item in LANGUAGES"
        :key="item.code"
        class="row"
        :class="{ on: locale === item.code }"
        @click="pick(item.code)"
      >
        <span class="label">{{ item.label }}</span>
        <span v-if="PENDING.includes(item.code)" class="pending">校对中</span>
        <svg v-if="locale === item.code" class="check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 6.5" /></svg>
      </button>
    </section>
  </div>
</template>

<style scoped>
.lang {
  padding: 10px 0 26px;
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

.nav-space {
  width: 34px;
}

.hint {
  margin: 0 18px 10px;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
}

.card {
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
  gap: 8px;
  width: 100%;
  min-height: 50px;
  padding: 0 16px;
  border-bottom: 1px solid var(--c-line);
  text-align: left;
}

.row:last-child {
  border-bottom: none;
}

.row.on {
  background: var(--c-primary-soft);
}

.label {
  flex: 1;
  font-size: 13.5px;
  color: var(--c-ink);
  font-weight: 600;
}

.row.on .label {
  color: var(--c-primary-deep);
}

.pending {
  font-size: 9px;
  font-weight: 700;
  color: var(--c-ink-3);
  background: var(--c-surface-2);
  border-radius: 5px;
  padding: 1px 5px;
}

.check {
  width: 17px;
  height: 17px;
  flex: none;
  fill: none;
  stroke: var(--c-primary);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>