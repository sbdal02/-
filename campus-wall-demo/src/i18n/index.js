import { createI18n } from 'vue-i18n'
import zhCN from './locales/zh-CN.js'
import zhTW from './locales/zh-TW.js'
import en from './locales/en.js'
import ja from './locales/ja.js'
import ko from './locales/ko.js'
import de from './locales/de.js'
import fr from './locales/fr.js'
import es from './locales/es.js'
import ru from './locales/ru.js'
import ar from './locales/ar.js'
import kk from './locales/kk.js'
import th from './locales/th.js'
import vi from './locales/vi.js'
import id from './locales/id.js'
import bo from './locales/bo.js'
import ug from './locales/ug.js'
import mn from './locales/mn.js'
import za from './locales/za.js'
import ii from './locales/ii.js'

export const LANGUAGES = [
  { code: 'zh-CN', label: '简体中文', dir: 'ltr' },
  { code: 'zh-TW', label: '繁體中文', dir: 'ltr' },
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'ja', label: '日本語', dir: 'ltr' },
  { code: 'ko', label: '한국어', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'ru', label: 'Русский', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'kk', label: 'Қазақша', dir: 'ltr' },
  { code: 'th', label: 'ไทย', dir: 'ltr' },
  { code: 'vi', label: 'Tiếng Việt', dir: 'ltr' },
  { code: 'id', label: 'Bahasa Indonesia', dir: 'ltr' },
  { code: 'bo', label: 'བོད་ཡིག', dir: 'ltr' },
  { code: 'ug', label: 'ئۇيغۇرچە', dir: 'rtl' },
  { code: 'mn', label: 'Монгол', dir: 'ltr' },
  { code: 'za', label: 'Vahcuengh', dir: 'ltr' },
  { code: 'ii', label: 'ꆈꌠꉙ', dir: 'ltr' }
]

export const FONT_SCALES = [
  { key: 'small', zoom: 0.9, labelKey: 'display.fontSmall' },
  { key: 'normal', zoom: 1, labelKey: 'display.fontNormal' },
  { key: 'large', zoom: 1.08, labelKey: 'display.fontLarge' },
  { key: 'xlarge', zoom: 1.16, labelKey: 'display.fontXLarge' },
  { key: 'xxlarge', zoom: 1.24, labelKey: 'display.fontXXLarge' }
]

const LANG_KEY = 'hz_lang'
const FONT_KEY = 'hz_font'

export function getSavedLocale() {
  const saved = localStorage.getItem(LANG_KEY)
  return saved && LANGUAGES.some((l) => l.code === saved) ? saved : 'zh-CN'
}

export const i18n = createI18n({
  legacy: false,
  locale: getSavedLocale(),
  fallbackLocale: 'zh-CN',
  messages: {
    'zh-CN': zhCN,
    'zh-TW': zhTW,
    en,
    ja,
    ko,
    de,
    fr,
    es,
    ru,
    ar,
    kk,
    th,
    vi,
    id,
    bo,
    ug,
    mn,
    za,
    ii
  }
})

export function applyLocaleMeta(code) {
  const lang = LANGUAGES.find((l) => l.code === code)
  document.documentElement.lang = code
  document.documentElement.dir = lang?.dir || 'ltr'
}

export function setLocale(code) {
  if (!LANGUAGES.some((l) => l.code === code)) return
  i18n.global.locale.value = code
  localStorage.setItem(LANG_KEY, code)
  applyLocaleMeta(code)
}

export function getSavedFont() {
  const saved = localStorage.getItem(FONT_KEY)
  return FONT_SCALES.some((f) => f.key === saved) ? saved : 'normal'
}

export function applyFontScale(key) {
  const scale = FONT_SCALES.find((f) => f.key === key) || FONT_SCALES[1]
  const root = document.getElementById('app')
  if (root) root.style.zoom = String(scale.zoom)
  localStorage.setItem(FONT_KEY, scale.key)
}

export function initI18n() {
  applyLocaleMeta(i18n.global.locale.value)
  applyFontScale(getSavedFont())
}