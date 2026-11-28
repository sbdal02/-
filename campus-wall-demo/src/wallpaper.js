import { ref } from 'vue'

const KEYS = { agent: 'hz_wall_agent', chat: 'hz_wall_chat' }

function read(target) {
  try {
    return localStorage.getItem(KEYS[target]) || ''
  } catch {
    return ''
  }
}

export const agentWall = ref(read('agent'))
export const chatWall = ref(read('chat'))

export function getWallpaper(target) {
  return target === 'agent' ? agentWall.value : chatWall.value
}

export function setWallpaper(target, dataUrl) {
  try {
    if (dataUrl) localStorage.setItem(KEYS[target], dataUrl)
    else localStorage.removeItem(KEYS[target])
  } catch {
    throw new Error('图片太大，换一张小一点的')
  }
  if (target === 'agent') agentWall.value = dataUrl || ''
  else chatWall.value = dataUrl || ''
}

export function clearWallpaper(target) {
  setWallpaper(target, '')
}

export function wallStyle(target) {
  const url = target === 'agent' ? agentWall.value : chatWall.value
  if (!url) return {}
  const dark = document.documentElement.getAttribute('data-theme') === 'dark'
  const shade = dark
    ? 'linear-gradient(rgba(8, 20, 19, 0.62), rgba(8, 20, 19, 0.74))'
    : 'linear-gradient(rgba(255, 255, 255, 0.7), rgba(255, 255, 255, 0.8))'
  return {
    backgroundImage: `${shade}, url("${url}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center'
  }
}