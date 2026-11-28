<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import QRCode from 'qrcode'
import jsQR from 'jsqr'
import { currentUser, pushToast } from '../store'
import { api } from '../api'
import { compressImage } from '../image'

const props = defineProps({
  mode: { type: String, required: true }
})

const emit = defineEmits(['close', 'added', 'agent'])

const qrDataUrl = ref('')
const uidText = ref(currentUser.uid || String(currentUser.id))

const avatarIsImage = computed(() => {
  const v = String(currentUser.avatar || '')
  return /^(https?:)?\/\//.test(v) || v.startsWith('/uploads')
})

const scanning = ref(false)
const cameraError = ref('')
const videoRef = ref(null)
const canvasRef = ref(null)
const fileInput = ref(null)
const aiFileInput = ref(null)

const skillTab = ref('qr')
const aiLoading = ref(false)
const aiResult = ref('')
const question = ref('')

const skills = [
  { key: 'qr', name: '扫码' },
  { key: 'recognize', name: '识物' },
  { key: 'translate', name: '翻译' },
  { key: 'ask', name: '问小墙' }
]

let stream = null
let scanTimer = null
let detector = null
let handled = false

function stopCamera() {
  scanning.value = false
  if (scanTimer) {
    clearInterval(scanTimer)
    scanTimer = null
  }
  if (stream) {
    stream.getTracks().forEach((t) => t.stop())
    stream = null
  }
}

function closeAll() {
  stopCamera()
  emit('close')
}

onBeforeUnmount(stopCamera)

onMounted(async () => {
  if (props.mode === 'mine') {
    try {
      qrDataUrl.value = await QRCode.toDataURL(uidText.value || 'unknown', {
        width: 480,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#0e2a29', light: '#ffffff' }
      })
    } catch {
      pushToast('二维码生成失败', 'error')
    }
    return
  }
  startCamera()
})

async function startCamera() {
  cameraError.value = ''
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    cameraError.value = '当前环境无法调用摄像头（手机端需 HTTPS），请用相册选择图片'
    return
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false
    })
    if (!videoRef.value) {
      stopCamera()
      return
    }
    videoRef.value.srcObject = stream
    await videoRef.value.play()
    scanning.value = true
    if ('BarcodeDetector' in window) {
      try {
        detector = new window.BarcodeDetector({ formats: ['qr_code'] })
      } catch {
        detector = null
      }
    }
    scanTimer = setInterval(capture, 320)
  } catch {
    cameraError.value = '无法打开摄像头（手机端 HTTP 环境不支持），请用相册选择图片，HTTPS 上线后即可直接拍摄'
  }
}

async function capture() {
  if (skillTab.value !== 'qr') return
  const video = videoRef.value
  const canvas = canvasRef.value
  if (!video || !canvas || !video.videoWidth || handled) return
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(video, 0, 0)
  try {
    if (detector) {
      const codes = await detector.detect(video)
      if (codes && codes.length && codes[0].rawValue) {
        handleResult(codes[0].rawValue)
        return
      }
    } else {
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(image.data, image.width, image.height)
      if (code && code.data) handleResult(code.data)
    }
  } catch {
    detector = null
  }
}

async function onFile(event) {
  const file = event.target.files && event.target.files[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  try {
    const dataUri = await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => reject(new Error('读取失败'))
      reader.readAsDataURL(file)
    })
    const img = new Image()
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = reject
      img.src = dataUri
    })
    const canvas = canvasRef.value
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height))
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const code = jsQR(image.data, image.width, image.height)
    if (code && code.data) {
      handleResult(code.data)
    } else {
      pushToast('没有识别到二维码，换一张更清晰的图片试试', 'error')
    }
  } catch {
    pushToast('图片读取失败', 'error')
  }
  event.target.value = ''
}

async function handleResult(raw) {
  if (handled) return
  const uid = String(raw || '').trim().toUpperCase()
  if (!uid) return
  if (uid === String(currentUser.uid || '').toUpperCase()) {
    pushToast('这是你自己的二维码', 'error')
    return
  }
  handled = true
  try {
    const res = await api.addFriend({ uid })
    stopCamera()
    if (res.status === 'accepted') {
      pushToast(`已添加 ${res.friend.nickname} 为好友`)
    } else {
      pushToast(`已向 ${res.friend.nickname} 发送好友请求，可先发 2 条消息`)
    }
    emit('added', res.friend)
  } catch (error) {
    handled = false
    pushToast(error.message || '添加失败', 'error')
    if (String(error.message || '').includes('已经是好友')) {
      stopCamera()
      emit('added', null)
    }
  }
}

async function captureFrame() {
  const video = videoRef.value
  const canvas = canvasRef.value
  if (!video || !canvas || !video.videoWidth) {
    pushToast('摄像头不可用，请用相册选择图片', 'error')
    return
  }
  const scale = Math.min(1, 1024 / Math.max(video.videoWidth, video.videoHeight))
  canvas.width = Math.round(video.videoWidth * scale)
  canvas.height = Math.round(video.videoHeight * scale)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
  runVision(canvas.toDataURL('image/jpeg', 0.82))
}

async function onAiFile(event) {
  const file = event.target.files && event.target.files[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  try {
    const dataUri = await compressImage(file, { maxSize: 1024, quality: 0.82 })
    runVision(dataUri)
  } catch {
    pushToast('图片读取失败，请重试', 'error')
  }
  event.target.value = ''
}

async function runVision(image) {
  if (aiLoading.value) return
  if (skillTab.value === 'ask' && !question.value.trim()) {
    pushToast('先写下想问小墙的问题', 'error')
    return
  }
  aiLoading.value = true
  aiResult.value = ''
  try {
    const res = await api.aiVision(
      image,
      skillTab.value,
      skillTab.value === 'ask' ? question.value.trim() : ''
    )
    aiResult.value = res.reply
  } catch (error) {
    pushToast(error.message || '识别失败，请稍后重试', 'error')
  } finally {
    aiLoading.value = false
  }
}

async function copyResult() {
  try {
    await navigator.clipboard.writeText(aiResult.value)
    pushToast('已复制')
  } catch {
    pushToast('复制失败，请长按文字手动复制', 'error')
  }
}

function continueInAgent() {
  stopCamera()
  emit('agent')
}
</script>

<template>
  <div class="qr-mask" @click.self="closeAll">
    <div v-if="mode === 'mine'" class="qr-card">
      <div class="qr-head">
        <strong>我的二维码</strong>
        <button class="qr-close" aria-label="关闭" @click="closeAll">×</button>
      </div>
      <div class="me">
        <img v-if="avatarIsImage" :src="currentUser.avatar" class="me-avatar" alt="头像" />
        <div v-else class="me-avatar text">{{ (currentUser.name || '同').slice(0, 1) }}</div>
        <div class="me-info">
          <strong>{{ currentUser.name || '同学' }}</strong>
          <p>{{ currentUser.school }}</p>
          <p class="uid">ID：{{ uidText }}</p>
        </div>
      </div>
      <div class="qr-wrap">
        <img v-if="qrDataUrl" :src="qrDataUrl" alt="我的二维码" />
        <span v-else>生成中…</span>
      </div>
      <p class="qr-tip">同学用「扫一扫」识别此二维码，即可加你为好友</p>
    </div>

    <div v-else class="qr-card scan-card">
      <div class="qr-head">
        <strong>扫一扫</strong>
        <button class="qr-close" aria-label="关闭" @click="closeAll">×</button>
      </div>

      <div class="skill-tabs">
        <button
          v-for="s in skills"
          :key="s.key"
          class="skill-tab"
          :class="{ on: skillTab === s.key }"
          @click="skillTab = s.key; aiResult = ''"
        >
          {{ s.name }}
        </button>
      </div>

      <div class="cam-box">
        <video ref="videoRef" playsinline muted class="cam-video"></video>
        <div v-if="!scanning" class="cam-fallback">
          <p>{{ cameraError || '正在打开摄像头…' }}</p>
        </div>
        <div v-if="scanning && skillTab === 'qr'" class="cam-frame"></div>
        <div v-if="aiLoading" class="cam-loading">
          <span class="dot"></span><span class="dot"></span><span class="dot"></span>
          <p>小墙AI 思考中…</p>
        </div>
      </div>

      <template v-if="skillTab === 'qr'">
        <p class="scan-tip">将对方的二维码放入框内，即可自动识别并添加好友</p>
        <button class="primary-btn" @click="fileInput && fileInput.click()">从相册选择二维码图片</button>
        <input ref="fileInput" type="file" accept="image/*" hidden @change="onFile" />
      </template>

      <template v-else-if="skillTab === 'ask'">
        <input
          v-model="question"
          class="ask-input"
          placeholder="想问小墙什么？例如：这是什么？能吃吗？"
        />
        <div class="action-row">
          <button v-if="scanning" class="ghost-btn" :disabled="aiLoading" @click="captureFrame">拍照提问</button>
          <button class="ghost-btn" :disabled="aiLoading" @click="aiFileInput && aiFileInput.click()">从相册选择</button>
        </div>
        <input ref="aiFileInput" type="file" accept="image/*" hidden @change="onAiFile" />
      </template>

      <template v-else>
        <p class="scan-tip">
          {{ skillTab === 'translate' ? '拍摄或选择含文字的图片，小墙AI 自动翻译' : '拍摄或选择图片，小墙AI 帮你识别是什么' }}
        </p>
        <div class="action-row">
          <button v-if="scanning" class="primary-btn" :disabled="aiLoading" @click="captureFrame">
            {{ skillTab === 'translate' ? '拍照翻译' : '拍照识物' }}
          </button>
          <button class="ghost-btn" :disabled="aiLoading" @click="aiFileInput && aiFileInput.click()">
            从相册选择
          </button>
        </div>
        <input ref="aiFileInput" type="file" accept="image/*" hidden @change="onAiFile" />
      </template>

      <div v-if="aiResult" class="ai-result">
        <div class="ai-result-head">
          <span class="ai-avatar">✦</span>
          <strong>小墙AI</strong>
        </div>
        <p class="ai-result-body">{{ aiResult }}</p>
        <div class="ai-result-foot">
          <button class="mini-btn" @click="copyResult">复制</button>
          <button v-if="skillTab === 'ask'" class="mini-btn accent" @click="continueInAgent">去和小墙继续聊</button>
        </div>
      </div>
    </div>
    <canvas ref="canvasRef" class="scan-canvas"></canvas>
  </div>
</template>

<style scoped>
.qr-mask {
  position: fixed;
  inset: 0;
  z-index: 80;
  background: rgba(9, 42, 40, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.qr-card {
  width: 100%;
  max-width: 340px;
  max-height: 88vh;
  overflow-y: auto;
  padding: 18px;
  border-radius: 22px;
  background: var(--c-surface);
  box-shadow: var(--shadow-lg);
}

.qr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.qr-head strong {
  font-size: 16px;
}

.qr-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--c-surface-2);
  color: var(--c-ink-2);
  font-size: 18px;
}

.me {
  display: flex;
  align-items: center;
  gap: 11px;
}

.me-avatar {
  width: 48px;
  height: 48px;
  flex: none;
  border-radius: 10px;
  object-fit: cover;
  display: block;
}

.me-avatar.text {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 19px;
  font-weight: 800;
}

.me-info strong {
  font-size: 15px;
}

.me-info p {
  font-size: 11px;
  color: var(--c-ink-3);
  margin-top: 2px;
}

.me-info .uid {
  font-variant-numeric: tabular-nums;
}

.qr-wrap {
  margin: 16px auto 10px;
  width: 232px;
  height: 232px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 14px;
  background: #fff;
  border: 1px solid var(--c-line);
}

.qr-wrap img {
  width: 100%;
  height: 100%;
  display: block;
  border-radius: 12px;
}

.qr-wrap span {
  font-size: 12px;
  color: var(--c-ink-3);
}

.qr-tip {
  text-align: center;
  font-size: 11px;
  color: var(--c-ink-3);
  margin-top: 4px;
}

.skill-tabs {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background: var(--c-surface-2);
  margin-bottom: 12px;
}

.skill-tab {
  flex: 1;
  height: 32px;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-ink-3);
  transition: all 0.16s ease;
}

.skill-tab.on {
  background: var(--c-surface);
  color: var(--c-primary-deep);
  font-weight: 800;
  box-shadow: var(--shadow-sm);
}

.cam-box {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  border-radius: 16px;
  overflow: hidden;
  background: #000;
}

.cam-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.cam-fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 22px;
  text-align: center;
}

.cam-fallback p {
  font-size: 12px;
  line-height: 1.7;
  color: #d7e5e3;
}

.cam-frame {
  position: absolute;
  inset: 16%;
  border: 2px solid rgba(20, 184, 166, 0.9);
  border-radius: 14px;
  box-shadow: 0 0 0 999px rgba(0, 0, 0, 0.25);
  pointer-events: none;
}

.cam-loading {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  background: rgba(0, 0, 0, 0.45);
}

.cam-loading .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #2dd4bf;
  display: inline-block;
  animation: blink 1.2s infinite ease-in-out;
}

.cam-loading .dot:nth-child(2) { animation-delay: 0.2s; }
.cam-loading .dot:nth-child(3) { animation-delay: 0.4s; }

.cam-loading p {
  font-size: 11.5px;
  color: #d7e5e3;
  margin-top: 2px;
}

@keyframes blink {
  0%, 80%, 100% { opacity: 0.3; }
  40% { opacity: 1; }
}

.scan-tip {
  text-align: center;
  font-size: 11px;
  color: var(--c-ink-3);
  margin: 12px 0;
}

.primary-btn {
  width: 100%;
  height: 42px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.primary-btn:disabled {
  opacity: 0.6;
}

.action-row {
  display: flex;
  gap: 8px;
}

.action-row .primary-btn {
  flex: 1;
}

.ghost-btn {
  flex: 1;
  height: 42px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  color: var(--c-ink-2);
  font-size: 13px;
  font-weight: 600;
}

.ghost-btn:disabled {
  opacity: 0.6;
}

.ask-input {
  width: 100%;
  height: 42px;
  padding: 0 13px;
  margin-bottom: 10px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  color: var(--c-ink);
  font-size: 13px;
  outline: none;
}

.ask-input:focus {
  border-color: var(--c-primary);
}

.ai-result {
  margin-top: 12px;
  padding: 12px 13px;
  border-radius: 14px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
}

.ai-result-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}

.ai-avatar {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fef3c7;
  font-size: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ai-result-head strong {
  font-size: 12.5px;
}

.ai-result-body {
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--c-ink);
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 180px;
  overflow-y: auto;
}

.ai-result-foot {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.mini-btn {
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 11px;
  font-weight: 600;
  color: var(--c-ink-2);
}

.mini-btn.accent {
  background: var(--c-primary-soft);
  border-color: transparent;
  color: var(--c-primary-deep);
  font-weight: 700;
}

.scan-canvas {
  display: none;
}
</style>