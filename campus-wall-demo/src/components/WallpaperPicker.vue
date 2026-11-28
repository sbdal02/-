<script setup>
import { computed, ref } from 'vue'
import { compressImage } from '../image'
import { agentWall, chatWall, setWallpaper, clearWallpaper } from '../wallpaper'
import { pushToast } from '../store'

const props = defineProps({
  target: { type: String, default: 'agent' }
})
const emit = defineEmits(['close'])

const fileInput = ref(null)
const busy = ref(false)

const current = computed(() => (props.target === 'agent' ? agentWall.value : chatWall.value))
const title = computed(() => (props.target === 'agent' ? '小墙AI 聊天壁纸' : '聊天壁纸'))

function pick() {
  if (busy.value) return
  if (fileInput.value) fileInput.value.click()
}

async function onFile(event) {
  const file = event.target.files && event.target.files[0]
  event.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  busy.value = true
  try {
    const dataUrl = await compressImage(file, { maxSize: 1440, quality: 0.72 })
    setWallpaper(props.target, dataUrl)
    pushToast('壁纸已更新')
  } catch (error) {
    pushToast(error.message || '设置失败', 'error')
  } finally {
    busy.value = false
  }
}

function reset() {
  clearWallpaper(props.target)
  pushToast('已恢复默认背景')
}

function done() {
  emit('close')
}
</script>

<template>
  <div class="wall-mask" @click.self="done">
    <div class="wall-sheet">
      <p class="ws-title">{{ title }}</p>

      <div class="ws-preview" :class="{ empty: !current }" :style="current ? { backgroundImage: `url(${current})` } : null">
        <span v-if="!current">当前使用默认背景</span>
      </div>

      <input ref="fileInput" type="file" accept="image/*" hidden @change="onFile" />

      <button class="ws-btn" :disabled="busy" @click="pick">
        <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 18l4.5-4.5 3.5 3.5 3-3L20 18" /></svg>
        <span>{{ busy ? '处理中…' : '从相册选择图片' }}</span>
      </button>

      <button class="ws-btn ghost" :disabled="!current" @click="reset">恢复默认背景</button>
      <button class="ws-cancel" @click="done">完成</button>

      <p class="ws-hint">壁纸只保存在本机，换设备需要重新设置。</p>
    </div>
  </div>
</template>

<style scoped>
.wall-mask {
  position: fixed;
  inset: 0;
  z-index: 98;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.wall-sheet {
  width: 100%;
  padding: 14px 16px calc(14px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ws-title {
  font-size: 14px;
  font-weight: 800;
  text-align: center;
}

.ws-preview {
  height: 150px;
  border-radius: 16px;
  background-color: var(--c-surface-2);
  background-size: cover;
  background-position: center;
  border: 1px solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  color: var(--c-ink-3);
}

.ws-preview.empty {
  background-image: repeating-linear-gradient(45deg, rgba(20, 184, 166, 0.05) 0 10px, transparent 10px 20px);
}

.ws-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 46px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 13.5px;
  font-weight: 700;
}

.ws-btn svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ws-btn:disabled {
  opacity: 0.6;
}

.ws-btn.ghost {
  background: var(--c-surface-2);
  color: var(--c-ink);
  border: 1px solid var(--c-line);
}

.ws-cancel {
  height: 42px;
  border-radius: 14px;
  color: var(--c-ink-2);
  font-size: 13px;
  font-weight: 600;
}

.ws-hint {
  text-align: center;
  font-size: 10px;
  color: var(--c-ink-3);
}
</style>