<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { LANGUAGES, FONT_SCALES, getSavedFont, applyFontScale } from '../i18n'
import { pushToast } from '../store'

const router = useRouter()
const { t, locale } = useI18n()
const font = ref(getSavedFont())

const currentLang = computed(() => LANGUAGES.find((l) => l.code === locale.value)?.label || '简体中文')

function chooseFont(key) {
  font.value = key
  applyFontScale(key)
  pushToast(t('common.done'))
}
</script>

<template>
  <div class="display">
    <header class="nav">
      <button class="nav-icon" aria-label="back" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">{{ t('display.title') }}</span>
      <span class="nav-space"></span>
    </header>

    <section class="card">
      <button class="row" @click="router.push('/m/theme')">
        <div class="row-main">
          <strong>{{ t('display.theme') }}</strong>
          <span>{{ t('display.themeHint') }}</span>
        </div>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </section>

    <p class="sec-title">{{ t('display.font') }}</p>
    <section class="card pad">
      <div class="font-options">
        <button
          v-for="item in FONT_SCALES"
          :key="item.key"
          class="font-chip"
          :class="{ on: font === item.key }"
          @click="chooseFont(item.key)"
        >
          {{ t(item.labelKey) }}
        </button>
      </div>
      <p class="preview-text">{{ t('display.preview') }}</p>
      <p class="hint">{{ t('display.fontHint') }}</p>
    </section>

    <p class="sec-title">{{ t('display.language') }}</p>
    <section class="card">
      <button class="row" @click="router.push('/m/settings/language')">
        <div class="row-main">
          <strong>{{ t('language.current') }}</strong>
          <span>{{ currentLang }}</span>
        </div>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </section>
    <p class="foot-hint">{{ t('display.languageHint') }}</p>
  </div>
</template>

<style scoped>
.display {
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

.sec-title {
  margin: 16px 18px 8px;
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  letter-spacing: 0.04em;
}

.card {
  margin: 0 14px;
  border-radius: 18px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.card.pad {
  padding: 14px;
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 13px 16px;
  text-align: left;
}

.row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.row-main strong {
  font-size: 13.5px;
  color: var(--c-ink);
}

.row-main span {
  font-size: 11px;
  color: var(--c-ink-3);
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

.font-options {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background: var(--c-surface-2);
}

.font-chip {
  height: 34px;
  border-radius: 9px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-ink-2);
}

.font-chip.on {
  background: var(--c-surface);
  color: var(--c-primary-deep);
  box-shadow: 0 2px 8px rgba(9, 42, 40, 0.08);
}

.preview-text {
  margin-top: 14px;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--c-ink);
}

.hint {
  margin-top: 6px;
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.foot-hint {
  margin: 10px 18px 0;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
}
</style>