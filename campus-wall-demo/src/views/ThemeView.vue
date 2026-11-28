<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { getThemeMode, getThemeSchedule, setThemeMode, setThemeSchedule, ACCENTS, getAccentKey, getAccentCustomColor, setAccent, setAccentCustom } from '../theme'

const router = useRouter()
const mode = ref(getThemeMode())
const schedule = ref(getThemeSchedule())
const accentKey = ref(getAccentKey())
const customColor = ref(getAccentCustomColor())

function chooseAccent(key) {
  accentKey.value = key
  setAccent(key)
}

function pickCustom(event) {
  const hex = event.target.value
  customColor.value = hex
  accentKey.value = 'custom'
  setAccentCustom(hex)
}

const options = [
  { key: 'light', name: '浅色模式', desc: '始终使用浅色外观' },
  { key: 'dark', name: '深色模式', desc: '始终使用深色外观' },
  { key: 'auto', name: '跟随系统', desc: '跟随手机系统的深浅色设置' },
  { key: 'schedule', name: '定时切换', desc: '按设定的时间自动切换深浅色' }
]

function choose(key) {
  mode.value = key
  setThemeMode(key)
}

function updateSchedule() {
  setThemeSchedule({ ...schedule.value })
}
</script>

<template>
  <div class="theme-page">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">深色模式</span>
      <span class="nav-spacer"></span>
    </header>

    <section class="menu-card">
      <button v-for="item in options" :key="item.key" class="menu-item" @click="choose(item.key)">
        <span class="m-text">
          <strong>{{ item.name }}</strong>
          <em>{{ item.desc }}</em>
        </span>
        <span class="radio" :class="{ on: mode === item.key }"></span>
      </button>
    </section>

    <p class="sec-title">主题色</p>
    <section class="accent-card">
      <div class="swatches">
        <button
          v-for="a in ACCENTS"
          :key="a.key"
          class="swatch"
          :class="{ on: accentKey === a.key }"
          :style="{ background: `linear-gradient(135deg, ${a.color}, ${a.c3})` }"
          :aria-label="a.name"
          @click="chooseAccent(a.key)"
        >
          <svg v-if="accentKey === a.key" viewBox="0 0 24 24"><path d="M5 12l4 4L19 6" /></svg>
        </button>
        <label class="swatch custom" :class="{ on: accentKey === 'custom' }" :style="{ background: customColor }">
          <svg v-if="accentKey === 'custom'" viewBox="0 0 24 24"><path d="M5 12l4 4L19 6" /></svg>
          <span v-else class="plus">+</span>
          <input type="color" :value="customColor" hidden @input="pickCustom" />
        </label>
      </div>
      <p class="accent-hint">{{ ACCENTS.find((a) => a.key === accentKey)?.name || '自定义' }} · 全站按钮、导航与强调色同步生效</p>
    </section>

    <template v-if="mode === 'schedule'">
      <p class="sec-title">切换时间</p>
      <section class="time-card">
        <div class="row">
          <div class="row-text">
            <strong>深色开始</strong>
            <em>到这个时间自动切为深色</em>
          </div>
          <input v-model="schedule.darkStart" type="time" @change="updateSchedule" />
        </div>
        <div class="row">
          <div class="row-text">
            <strong>浅色开始</strong>
            <em>到这个时间自动切回浅色</em>
          </div>
          <input v-model="schedule.lightStart" type="time" @change="updateSchedule" />
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.theme-page {
  padding: 14px 16px 24px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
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

.menu-card {
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  text-align: left;
  border-bottom: 1px solid var(--c-line);
}

.menu-item:last-child {
  border-bottom: none;
}

.m-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.m-text strong {
  font-size: 14.5px;
  font-weight: 600;
}

.m-text em {
  font-style: normal;
  font-size: 11px;
  color: var(--c-ink-3);
}

.radio {
  width: 20px;
  height: 20px;
  flex: none;
  border-radius: 50%;
  border: 2px solid var(--c-line-strong);
  transition: all 0.16s ease;
}

.radio.on {
  border-color: var(--c-primary);
  background: radial-gradient(circle, var(--c-primary) 45%, transparent 50%);
}

.sec-title {
  font-size: 13px;
  font-weight: 800;
  margin: 20px 2px 8px;
}

.time-card {
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-card);
  overflow: hidden;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--c-line);
}

.row:last-child {
  border-bottom: none;
}

.row-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.row-text strong {
  font-size: 14.5px;
  font-weight: 600;
}

.row-text em {
  font-style: normal;
  font-size: 11px;
  color: var(--c-ink-3);
}

.row input {
  height: 38px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  color: var(--c-ink);
  font-size: 14px;
  outline: none;
}

.accent-card {
  padding: 14px 16px;
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-card);
}

.swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.swatch {
  position: relative;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.swatch:active {
  transform: scale(0.94);
}

.swatch.on {
  box-shadow: 0 0 0 3px var(--c-surface), 0 0 0 5px var(--c-primary);
}

.swatch svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: #fff;
  stroke-width: 2.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.swatch.custom .plus {
  color: #fff;
  font-size: 18px;
  font-weight: 700;
}

.accent-hint {
  margin-top: 10px;
  font-size: 11px;
  color: var(--c-ink-3);
}
</style>