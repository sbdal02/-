import { ref } from 'vue'

export const nowTick = ref(Date.now())

if (typeof window !== 'undefined') {
  window.setInterval(() => {
    nowTick.value = Date.now()
  }, 60000)
}

export function relativeTime(ts) {
  const time = Number(ts) || 0
  if (!time) return '刚刚'
  const diff = Math.max(0, Date.now() - time)
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hour = Math.floor(min / 60)
  if (hour < 24) return `${hour} 小时前`
  const day = Math.floor(hour / 24)
  if (day < 30) return `${day} 天前`
  const d = new Date(time)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function clockTime(ts) {
  const d = new Date(Number(ts) || 0)
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`
}