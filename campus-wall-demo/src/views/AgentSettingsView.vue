<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pushToast } from '../store'
import { api } from '../api'
import { PROVIDER_PRESETS, providerLabel } from '../agentProviders'
import { agentWall } from '../wallpaper'
import WallpaperPicker from '../components/WallpaperPicker.vue'

const router = useRouter()
const activeProvider = ref(null)
const showWallpaper = ref(false)

const activeName = computed(() => providerLabel(activeProvider.value))
const activeKey = computed(() => (activeProvider.value ? activeProvider.value.provider : 'deepseek'))

onMounted(async () => {
  try {
    const res = await api.getAgentProvider()
    activeProvider.value = res.provider
  } catch {
    /* 忽略 */
  }
})

function openModel(key) {
  router.push(`/m/agent/models/${key}`)
}

async function resetProvider() {
  try {
    await api.deleteAgentProvider()
    activeProvider.value = null
    pushToast('已恢复默认模型')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}
</script>

<template>
  <div class="aset">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">设置</span>
      <span class="nav-space"></span>
    </header>

    <p class="sec-title">外观</p>
    <section class="card">
      <button class="row" @click="showWallpaper = true">
        <svg class="ico" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 18l4.5-4.5 3.5 3.5 3-3L20 18" /></svg>
        <span class="label">聊天壁纸</span>
        <em class="value">{{ agentWall ? '已自定义' : '默认' }}</em>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
    </section>

    <p class="sec-title">模型与 API</p>
    <section class="card">
      <div class="row static">
        <svg class="ico" viewBox="0 0 24 24"><path d="M12 3l2.2 5.4 5.8.5-4.4 3.8 1.3 5.6L12 15.4l-4.9 2.9 1.3-5.6L4 8.9l5.8-.5z" /></svg>
        <span class="label">当前模型</span>
        <em class="value strong">{{ activeName }}</em>
      </div>
      <button v-for="p in PROVIDER_PRESETS" :key="p.key" class="row" @click="openModel(p.key)">
        <span class="label">{{ p.name }}</span>
        <span v-if="p.tag" class="tag">{{ p.tag }}</span>
        <em v-if="activeKey === p.key && activeProvider" class="using">使用中</em>
        <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      <button v-if="activeProvider" class="row danger" @click="resetProvider">
        <span class="label">恢复默认（DeepSeek）</span>
      </button>
    </section>

    <p class="foot">壁纸仅保存在本机；模型配置保存在你的账号里，换设备可用。</p>

    <WallpaperPicker v-if="showWallpaper" target="agent" @close="showWallpaper = false" />
  </div>
</template>

<style scoped>
.aset {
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

.row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 50px;
  padding: 0 16px;
  border-bottom: 1px solid var(--c-line);
  text-align: left;
  color: var(--c-ink);
  font-size: 13px;
  font-weight: 600;
}

.row:last-child {
  border-bottom: none;
}

.row.static {
  cursor: default;
}

.row.danger {
  color: #e11d48;
}

.ico {
  width: 18px;
  height: 18px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-2);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.label {
  flex: 1;
}

.value {
  font-style: normal;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--c-ink-3);
}

.value.strong {
  color: var(--c-ink);
  font-weight: 700;
}

.tag {
  font-size: 9px;
  font-weight: 700;
  color: var(--c-primary-deep);
  background: var(--c-primary-soft);
  border-radius: 5px;
  padding: 1px 5px;
}

.using {
  font-style: normal;
  font-size: 10px;
  font-weight: 700;
  color: var(--c-primary-deep);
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

.foot {
  margin: 14px 18px 0;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
}
</style>