const MODE_KEY = 'theme_mode'
const SCHEDULE_KEY = 'theme_schedule'
const ACCENT_KEY = 'theme_accent'
const ACCENT_CUSTOM_KEY = 'theme_accent_custom'

export const ACCENTS = [
  { key: 'teal', name: '青绿', color: '#0d9488', c2: '#14b8a6', c3: '#2fb8c9' },
  { key: 'blue', name: '湛蓝', color: '#2563eb', c2: '#3b82f6', c3: '#38bdf8' },
  { key: 'violet', name: '紫罗兰', color: '#7c6cf0', c2: '#8b5cf6', c3: '#a78bfa' },
  { key: 'orange', name: '暖阳橙', color: '#f97316', c2: '#fb923c', c3: '#fdba74' },
  { key: 'rose', name: '蜜桃粉', color: '#f43f5e', c2: '#fb7185', c3: '#fda4af' },
  { key: 'green', name: '森林绿', color: '#059669', c2: '#10b981', c3: '#34d399' }
]

function shade(hex, percent) {
  const num = parseInt(hex.slice(1), 16)
  let r = (num >> 16) & 255
  let g = (num >> 8) & 255
  let b = num & 255
  const target = percent > 0 ? 255 : 0
  const p = Math.abs(percent) / 100
  r = Math.round(r + (target - r) * p)
  g = Math.round(g + (target - g) * p)
  b = Math.round(b + (target - b) * p)
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}

function withAlpha(hex, alpha) {
  const num = parseInt(hex.slice(1), 16)
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function getAccentKey() {
  return localStorage.getItem(ACCENT_KEY) || 'teal'
}

export function getAccentCustomColor() {
  return localStorage.getItem(ACCENT_CUSTOM_KEY) || '#0d9488'
}

export function applyAccent() {
  const key = getAccentKey()
  let base
  if (key === 'custom') {
    const color = getAccentCustomColor()
    base = { color, c2: shade(color, 12), c3: shade(color, 30) }
  } else {
    base = ACCENTS.find((a) => a.key === key) || ACCENTS[0]
  }
  const root = document.documentElement.style
  root.setProperty('--c-primary', base.color)
  root.setProperty('--c-accent-2', base.c2)
  root.setProperty('--c-accent-3', base.c3)
  root.setProperty('--c-primary-deep', shade(base.color, -18))
  root.setProperty('--c-primary-soft', withAlpha(base.color, 0.15))
}

export function setAccent(key) {
  localStorage.setItem(ACCENT_KEY, key)
  applyAccent()
}

export function setAccentCustom(hex) {
  localStorage.setItem(ACCENT_KEY, 'custom')
  localStorage.setItem(ACCENT_CUSTOM_KEY, hex)
  applyAccent()
}

export function getThemeMode() {
  return localStorage.getItem(MODE_KEY) || 'auto'
}

export function getThemeSchedule() {
  try {
    const raw = localStorage.getItem(SCHEDULE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return { darkStart: parsed.darkStart || '20:00', lightStart: parsed.lightStart || '07:00' }
    }
  } catch {
    /* 忽略 */
  }
  return { darkStart: '20:00', lightStart: '07:00' }
}

function minutesOf(time) {
  const [h, m] = String(time).split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

function resolveDark() {
  const mode = getThemeMode()
  if (mode === 'dark') return true
  if (mode === 'light') return false
  if (mode === 'schedule') {
    const { darkStart, lightStart } = getThemeSchedule()
    const now = new Date()
    const cur = now.getHours() * 60 + now.getMinutes()
    const ds = minutesOf(darkStart)
    const ls = minutesOf(lightStart)
    if (ds === ls) return false
    if (ds < ls) return cur >= ds && cur < ls
    return cur >= ds || cur < ls
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function applyTheme() {
  document.documentElement.dataset.theme = resolveDark() ? 'dark' : 'light'
}

export function setThemeMode(mode) {
  localStorage.setItem(MODE_KEY, mode)
  applyTheme()
}

export function setThemeSchedule(schedule) {
  localStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule))
  applyTheme()
}

let timer = null

export function initTheme() {
  applyTheme()
  applyAccent()
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
    if (getThemeMode() === 'auto') applyTheme()
  })
  timer = setInterval(() => {
    if (getThemeMode() === 'schedule') applyTheme()
  }, 60000)
}