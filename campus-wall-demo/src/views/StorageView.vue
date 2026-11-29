<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pushToast } from '../store'
import { api } from '../api'
import { smartBack } from '../navigation'

const router = useRouter()

const stats = ref(null)
const loading = ref(true)
const device = ref({ usage: 0, quota: 0 })
const localSize = ref(0)

function formatSize(n) {
  const size = Number(n) || 0
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  if (size < 1024 * 1024 * 1024) return `${(size / 1024 / 1024).toFixed(1)} MB`
  return `${(size / 1024 / 1024 / 1024).toFixed(2)} GB`
}

function calcLocalSize() {
  let total = 0
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i) || ''
    const value = localStorage.getItem(key) || ''
    total += (key.length + value.length) * 2
  }
  return total
}

const usagePercent = computed(() => {
  if (!device.value.quota) return 0
  return Math.min(100, Math.round((device.value.usage / device.value.quota) * 100))
})

const serverTotal = computed(() => (stats.value ? stats.value.dbSize + stats.value.uploadsSize : 0))

async function load() {
  loading.value = true
  localSize.value = calcLocalSize()
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const est = await navigator.storage.estimate()
      device.value = { usage: est.usage || 0, quota: est.quota || 0 }
    }
  } catch {
    /* 浏览器不支持时保持 0 */
  }
  try {
    stats.value = await api.storageStats()
  } catch (error) {
    pushToast(error.message || '统计加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

function clearLocal() {
  if (!window.confirm('清理本地缓存不会退出登录，但会重置主题、输入草稿等本机偏好，确定吗？')) return
  const token = localStorage.getItem('qh_token')
  localStorage.clear()
  if (token) localStorage.setItem('qh_token', token)
  localSize.value = calcLocalSize()
  pushToast('本地缓存已清理')
}

function goBack() {
  smartBack(router)
}
</script>

<template>
  <div class="storage">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="goBack">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">存储</span>
      <span class="nav-space"></span>
    </header>

    <p class="sec-title">本设备</p>
    <section class="card">
      <div class="row">
        <span class="label">应用本地数据</span>
        <span class="value">{{ formatSize(localSize) }}</span>
      </div>
      <div class="row">
        <span class="label">浏览器已用 / 可用</span>
        <span class="value">{{ formatSize(device.usage) }} / {{ formatSize(device.quota) }}</span>
      </div>
      <div class="bar">
        <i :style="{ width: `${usagePercent}%` }"></i>
      </div>
      <p class="hint">本地只保存登录状态与本机偏好，聊天和动态都在服务器。</p>
    </section>

    <p class="sec-title">我的内容</p>
    <section class="card">
      <div class="row">
        <span class="label">图片与文件</span>
        <span class="value">{{ formatSize(stats ? stats.myUploadsSize : 0) }} · {{ stats ? stats.myUploadsCount : 0 }} 个</span>
      </div>
      <div class="row">
        <span class="label">发布的动态</span>
        <span class="value">{{ stats ? stats.myPosts : 0 }} 条</span>
      </div>
      <div class="row">
        <span class="label">评论</span>
        <span class="value">{{ stats ? stats.myComments : 0 }} 条</span>
      </div>
      <div class="row">
        <span class="label">发出的聊天消息</span>
        <span class="value">{{ stats ? stats.myMessages : 0 }} 条</span>
      </div>
    </section>

    <p class="sec-title">服务器占用</p>
    <section class="card">
      <div class="row">
        <span class="label">站内文件总量</span>
        <span class="value">{{ formatSize(serverTotal) }}</span>
      </div>
      <div class="row">
        <span class="label">图片与文件目录</span>
        <span class="value">{{ formatSize(stats ? stats.uploadsSize : 0) }} · {{ stats ? stats.uploadsCount : 0 }} 个</span>
      </div>
      <div class="row">
        <span class="label">数据库</span>
        <span class="value">{{ formatSize(stats ? stats.dbSize : 0) }}</span>
      </div>
      <p class="hint">以上为服务器实时读取，包含全站同学的图片、文件与数据。</p>
    </section>

    <button class="clear-btn" :disabled="loading" @click="clearLocal">清理本地缓存</button>
    <p class="foot">清理本地缓存不影响你发布过的内容和聊天记录。</p>
  </div>
</template>

<style scoped>
.storage {
  padding: 10px 0 28px;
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
  padding: 4px 14px;
  border-radius: 18px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 46px;
  border-bottom: 1px solid var(--c-line);
}

.row:last-of-type {
  border-bottom: none;
}

.label {
  font-size: 13px;
  color: var(--c-ink);
  font-weight: 600;
}

.value {
  font-size: 12px;
  color: var(--c-ink-3);
  text-align: right;
}

.bar {
  height: 6px;
  margin: 10px 0 8px;
  border-radius: 999px;
  background: var(--c-surface-2);
  overflow: hidden;
}

.bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--c-primary), var(--c-accent-2));
  transition: width 0.3s ease;
}

.hint {
  padding: 2px 0 12px;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
}

.clear-btn {
  display: block;
  width: calc(100% - 28px);
  height: 46px;
  margin: 20px 14px 0;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  color: #e11d48;
  font-size: 13.5px;
  font-weight: 700;
}

.clear-btn:disabled {
  opacity: 0.55;
}

.foot {
  margin-top: 10px;
  text-align: center;
  font-size: 10.5px;
  color: var(--c-ink-3);
}
</style>