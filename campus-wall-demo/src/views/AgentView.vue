<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { pushToast, currentUser } from '../store'
import { api, getToken } from '../api'
import { compressImage } from '../image'
import { i18n } from '../i18n'
import { wallStyle } from '../wallpaper'
import { PROVIDER_PRESETS } from '../agentProviders'
import aiBotUrl from '../assets/ai-bot.png'

const router = useRouter()
const route = useRoute()
const drawerOpen = ref(false)
const providerSheetOpen = ref(false)
const activeProvider = ref(null)

const providerPresets = PROVIDER_PRESETS


function openModelConfig(key) {
  providerSheetOpen.value = false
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

function openAgentSettings() {
  drawerOpen.value = false
  router.push('/m/agent/settings')
}

function openProviderSheet() {
  drawerOpen.value = false
  providerSheetOpen.value = true
}

const conversations = ref([])
const currentConv = ref(null)
const recentConvs = computed(() => conversations.value.filter((c) => !c.archived))
const archivedConvs = computed(() => conversations.value.filter((c) => c.archived))

const messages = ref([])
const input = ref('')
const running = ref(false)
const active = ref('')
const started = ref(false)
const listRef = ref(null)
const fileInput = ref(null)
const speakingId = ref(0)
const providerListRef = ref(null)
const suggestRef = ref(null)

function enableDragScroll(el, horizontal = false) {
  if (!el) return
  let startPos = 0
  let startScroll = 0
  let activeDrag = false
  let dragged = false
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.target.closest('input, textarea')) return
    activeDrag = true
    dragged = false
    startPos = horizontal ? e.clientX : e.clientY
    startScroll = horizontal ? el.scrollLeft : el.scrollTop
    el.setPointerCapture(e.pointerId)
  })
  el.addEventListener('pointermove', (e) => {
    if (!activeDrag) return
    const delta = (horizontal ? e.clientX : e.clientY) - startPos
    if (Math.abs(delta) > 4) dragged = true
    if (dragged) {
      if (horizontal) el.scrollLeft = startScroll - delta
      else el.scrollTop = startScroll - delta
    }
  })
  const end = () => {
    activeDrag = false
  }
  el.addEventListener('pointerup', end)
  el.addEventListener('pointercancel', end)
  el.addEventListener(
    'click',
    (e) => {
      if (dragged) {
        e.stopPropagation()
        e.preventDefault()
        dragged = false
      }
    },
    true
  )
}

const scenarios = [
  { key: 'lost', name: '失物招领', desc: '丢了东西？发一句话，我来帮你找。', tone: 'coral', icon: 'M13 5l4 4-4 4M9 5l-4 4 4 4M5 5v14h14V5' },
  { key: 'study', name: '学习互助', desc: '学习方法、考试安排、论文写作，都能聊。', tone: 'sky', icon: 'M12 5v14M5 12h14' },
  { key: 'treehole', name: '树洞安全', desc: '情绪出口，内容加密保护，敏感时有人工兜底。', tone: 'violet', icon: 'M12 3l8 4v5c0 5-3.5 8.4-8 9-4.5-.6-8-4-8-9V7z' },
  { key: 'service', name: '校园百事通', desc: '校园周边、公交、办事窗口，一句话查询。', tone: 'mint', icon: 'M13 5l4 4-4 4M9 5l-4 4 4 4M5 5v14h14V5' }
]

const defaultSuggest = [
  '帮我写个旧物出售文案',
  '高数期末怎么复习？',
  '食堂有什么好吃的？',
  '宿舍几点熄灯？'
]
const scenarioSuggest = {
  lost: ['我在实训楼丢了校园卡', '昨天下午在食堂丢了一副耳机', '捡到一串钥匙怎么找人'],
  study: ['高数期末怎么复习？', '有没有计算机四级资料推荐', '论文开题不会写怎么办'],
  treehole: ['最近压力有点大，想找人聊聊', '感觉最近心情低落', '考试前紧张睡不着'],
  service: ['学院地址和公交怎么走', '奖学金什么时候发', '图书馆几点开门']
}

const suggestionList = computed(() => (active.value ? scenarioSuggest[active.value] : defaultSuggest) || [])

const quickActions = [
  { key: 'lost', label: '挂失校园卡', scenario: 'lost', text: '我的校园卡丢了，帮我挂失并找找线索。' },
  { key: 'notice', label: '写寻物启事', scenario: 'lost', text: '帮我写一条失物招领启事，放在树洞频道。' },
  { key: 'makefriend', label: '找搭子', scenario: 'study', text: '帮我找个周末一起复习的搭子。' }
]

function renderMarkdown(text) {
  return text
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br />')
}

function onResultAction(result) {
  if (!result) return
  if (result.actionKey === 'publishLost') {
    router.push('/m/publish?channel=lost')
  }
}

function scrollToBottom() {
  nextTick(() => {
    if (listRef.value) listRef.value.scrollTop = listRef.value.scrollHeight
  })
}

async function callAgent(payload) {
  const token = getToken()
  const resp = await fetch('/api/agent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ ...payload, conversationId: currentConv.value?.id, lang: i18n.global.locale.value })
  })
  const data = await resp.json()
  if (!resp.ok) throw new Error(data.error || '智能体请求失败')
  return data
}

async function refreshConversations() {
  try {
    const res = await api.agentConversations()
    conversations.value = res.conversations || []
    if (currentConv.value) {
      const mine = conversations.value.find((c) => String(c.id) === String(currentConv.value.id))
      if (mine) currentConv.value = mine
    }
  } catch {
    /* 忽略 */
  }
}

async function loadMessages(id) {
  try {
    const res = await api.conversationMessages(id)
    messages.value = (res.messages || []).map((m) => ({
      id: `h-${m.id}`,
      role: m.role === 'assistant' ? 'agent' : 'user',
      type: m.text && m.text.startsWith('[图片]') ? 'text' : 'text',
      text: m.text
    }))
    started.value = messages.value.length > 0
    scrollToBottom()
  } catch {
    /* 忽略 */
  }
}

async function loadConversations() {
  try {
    const res = await api.agentConversations()
    conversations.value = res.conversations || []
    if (!conversations.value.length) {
      const created = await api.createConversation()
      conversations.value = [created.conversation]
    }
    currentConv.value = recentConvs.value[0] || archivedConvs.value[0] || conversations.value[0]
    await loadMessages(currentConv.value.id)
  } catch {
    /* 未登录或网络异常 */
  }
}

async function openConversation(c) {
  drawerOpen.value = false
  currentConv.value = c
  active.value = ''
  await loadMessages(c.id)
}

async function newChat() {
  try {
    const created = await api.createConversation()
    conversations.value.unshift(created.conversation)
    currentConv.value = created.conversation
  } catch {
    /* 忽略 */
  }
  messages.value = []
  started.value = false
  active.value = ''
  drawerOpen.value = false
  pushToast('已开始新聊天')
}

async function renameConv(c) {
  const name = window.prompt('会话名称', c.name)
  if (!name || !name.trim()) return
  try {
    await api.updateConversation(c.id, { name: name.trim() })
    c.name = name.trim().slice(0, 20)
    pushToast('已重命名')
  } catch (error) {
    pushToast(error.message || '重命名失败', 'error')
  }
}

async function archiveConv(c) {
  try {
    await api.updateConversation(c.id, { archived: !c.archived })
    c.archived = !c.archived
    pushToast(c.archived ? '已归档' : '已恢复')
    if (c.archived && currentConv.value && currentConv.value.id === c.id) {
      const next = recentConvs.value.find((x) => x.id !== c.id)
      if (next) {
        await openConversation(next)
      } else {
        await newChat()
      }
    }
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

function shortTime(ts) {
  const d = new Date(ts)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  }
  return `${d.getMonth() + 1}-${d.getDate()}`
}

async function execute(text, scenario = '') {
  if (!text.trim() || running.value) return
  if (!currentConv.value) await newChat()
  started.value = true
  active.value = scenario || active.value
  input.value = ''
  const userMsgId = Date.now()
  messages.value.push({ id: userMsgId, role: 'user', type: 'text', text })
  scrollToBottom()

  running.value = true
  const loadingId = Date.now() + 1
  messages.value.push({ id: loadingId, role: 'agent', type: 'loading' })
  scrollToBottom()
  try {
    const data = await callAgent({ message: text, scenario })
    messages.value = messages.value.filter((m) => m.id !== loadingId)
    const replyId = Date.now() + 2
    const isWorkflow = data.steps && data.steps.length > 1
    messages.value.push({
      id: replyId,
      role: 'agent',
      type: isWorkflow ? 'workflow' : 'text',
      steps: data.steps || [],
      result: data.result,
      text: data.reply
    })
    scrollToBottom()
    refreshConversations()
  } catch (error) {
    messages.value = messages.value.filter((m) => m.id !== loadingId)
    messages.value.push({
      id: Date.now() + 2,
      role: 'agent',
      type: 'text',
      text: error.message || '智能体暂时不可用，请稍后重试。'
    })
    scrollToBottom()
  } finally {
    running.value = false
  }
}

function submit() {
  execute(input.value, active.value)
}

function handleKeydown(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    submit()
  }
}

async function onFile(event) {
  const file = event.target.files && event.target.files[0]
  event.target.value = ''
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    pushToast('照片太大了，请换一张', 'error')
    return
  }
  await sendImageFile(file)
}

async function sendSharedImage(url) {
  try {
    const resp = await fetch(url)
    if (!resp.ok) throw new Error('图片加载失败')
    const blob = await resp.blob()
    const file = new File([blob], `shared-${Date.now()}.jpg`, { type: blob.type || 'image/jpeg' })
    await sendImageFile(file)
  } catch {
    pushToast('图片加载失败，请稍后重试', 'error')
  }
}

async function sendImageFile(file) {
  if (running.value) return
  try {
    const dataUri = await compressImage(file, { maxSize: 1024, quality: 0.75 })
    if (!currentConv.value) await newChat()
    started.value = true
    messages.value.push({ id: Date.now(), role: 'user', type: 'image', url: dataUri })
    scrollToBottom()
    running.value = true
    const loadingId = Date.now() + 1
    messages.value.push({ id: loadingId, role: 'agent', type: 'loading' })
    scrollToBottom()
    try {
      const data = await callAgent({ image: dataUri })
      messages.value = messages.value.filter((m) => m.id !== loadingId)
      messages.value.push({ id: Date.now() + 2, role: 'agent', type: 'text', text: data.reply })
      scrollToBottom()
      refreshConversations()
    } catch (error) {
      messages.value = messages.value.filter((m) => m.id !== loadingId)
      messages.value.push({
        id: Date.now() + 2,
        role: 'agent',
        type: 'text',
        text: error.message || '图片识别失败，请稍后重试。'
      })
      scrollToBottom()
    } finally {
      running.value = false
    }
  } catch {
    pushToast('图片读取失败，请重试', 'error')
  }
}

const recording = ref(false)
const transcribing = ref(false)
let recognition = null
let recognitionTimer = null

const recognitionSupported = computed(() => {
  return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window
})

function cleanupRecognition() {
  if (recognitionTimer) {
    clearTimeout(recognitionTimer)
    recognitionTimer = null
  }
  if (recognition) {
    try { recognition.onresult = null; recognition.onend = null; recognition.onerror = null; recognition.stop() } catch { /* 忽略 */ }
    recognition = null
  }
}

function startRecording() {
  if (!recognitionSupported.value) {
    pushToast('当前浏览器不支持语音识别，建议用 Chrome 或手机自带浏览器', 'error')
    return
  }
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
  recognition = new SpeechRecognition()
  recognition.lang = 'zh-CN'
  recognition.continuous = false
  recognition.interimResults = false
  recording.value = true
  recognitionTimer = setTimeout(() => {
    cleanupRecognition()
    recording.value = false
    pushToast('录音超时，请重试', 'error')
  }, 15000)
  recognition.onresult = (event) => {
    const transcript = Array.from(event.results).map((r) => r[0].transcript).join('')
    if (transcript && transcript.trim()) {
      execute(transcript.trim(), active.value)
    }
    cleanupRecognition()
    recording.value = false
  }
  recognition.onerror = () => {
    cleanupRecognition()
    recording.value = false
    pushToast('语音识别失败，请重试', 'error')
  }
  recognition.onend = () => {
    recording.value = false
    if (recognitionTimer) {
      clearTimeout(recognitionTimer)
      recognitionTimer = null
    }
  }
  try {
    recognition.start()
  } catch {
    cleanupRecognition()
    recording.value = false
    pushToast('语音启动失败，请检查麦克风权限', 'error')
  }
}

function stopRecording() {
  if (recognition) {
    try { recognition.stop() } catch { /* 忽略 */ }
  }
  recording.value = false
  if (recognitionTimer) {
    clearTimeout(recognitionTimer)
    recognitionTimer = null
  }
}

function toggleRecording() {
  if (recording.value) {
    stopRecording()
  } else {
    startRecording()
  }
}

const SILENT_AUDIO = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YQQAAAAAAA=='
let player = null
let speakTimer = null

function audioPlayer() {
  if (!player) {
    player = new Audio()
    player.preload = 'auto'
  }
  return player
}

async function speak(message) {
  if (!message.text) return
  const audio = audioPlayer()
  if (speakingId.value === message.id) {
    audio.pause()
    audio.currentTime = 0
    speakingId.value = 0
    return
  }
  try {
    audio.muted = true
    audio.src = SILENT_AUDIO
    await audio.play()
    audio.pause()
    audio.currentTime = 0
    audio.muted = false
  } catch {
    audio.muted = false
  }
  speakingId.value = message.id
  try {
    const { url } = await api.voiceTts(message.text.slice(0, 400))
    const safeUrl = window.location.protocol === 'https:' ? String(url).replace(/^http:/, 'https:') : url
    audio.src = safeUrl
    audio.onended = () => {
      speakingId.value = 0
      clearTimeout(speakTimer)
    }
    audio.onerror = () => {
      speakingId.value = 0
      clearTimeout(speakTimer)
      pushToast('音频加载失败，请检查网络后重试', 'error')
    }
    await audio.play()
    clearTimeout(speakTimer)
    speakTimer = window.setTimeout(() => { speakingId.value = 0 }, 60000)
  } catch (error) {
    audio.pause()
    speakingId.value = 0
    clearTimeout(speakTimer)
    const tip = error && error.name === 'NotAllowedError'
      ? '浏览器拦截了播放，请再点一次「朗读」'
      : (error && error.message) || '语音播报暂时不可用'
    pushToast(tip, 'error')
  }
}

onMounted(async () => {

  enableDragScroll(providerListRef.value)
  enableDragScroll(suggestRef.value, true)
  await loadConversations()
  try {
    const res = await api.getAgentProvider()
    activeProvider.value = res.provider
  } catch {
    /* 忽略 */
  }
  const shared = route.query.image
  if (typeof shared === 'string' && shared) sendSharedImage(shared)
})
</script>

<template>
  <div class="agent" :style="wallStyle('agent')">
    <header class="top">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <div class="title">
        <strong>小墙AI</strong>
        <span>AI 生成可能有误，请注意核实</span>
      </div>
      <button class="nav-icon" aria-label="会话菜单" @click="drawerOpen = true">
        <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
    </header>

    <div v-if="!started" class="intro">
      <div class="banner">
        <p class="greet">
          说一句话，<br />
          把校园里的事办成。
        </p>
        <span>失物、学习、情绪、校园事务，交给 Agent。</span>
      </div>

      <div class="scenario-grid">
        <button v-for="item in scenarios" :key="item.key" class="scenario" :class="[item.tone, { on: active === item.key }]" @click="active = active === item.key ? '' : item.key">
          <svg viewBox="0 0 24 24"><path :d="item.icon" /></svg>
          <strong>{{ item.name }}</strong>
          <span>{{ item.desc }}</span>
        </button>
      </div>

      <div class="msg agent">
        <span class="avatar"><img :src="aiBotUrl" alt="小墙AI" /></span>
        <div class="bubble">
          你好，我是小墙AI。选一个场景，或者直接告诉我你遇到的事。
        </div>
      </div>
    </div>

    <div class="chat" ref="listRef">
      <template v-for="message in messages" :key="message.id">
        <div v-if="message.role === 'user'" class="msg user">
          <div v-if="message.type === 'image'" class="bubble image-bubble">
            <img :src="message.url" alt="图片" class="chat-image" loading="lazy" decoding="async" />
          </div>
          <div v-else class="bubble">{{ message.text }}</div>
        </div>
        <div v-else class="msg agent">
          <span class="avatar"><img :src="aiBotUrl" alt="小墙AI" /></span>
          <div class="bubble-wrap">
            <div v-if="message.type === 'loading'" class="bubble loading">
              <span class="dot"></span><span class="dot"></span><span class="dot"></span>
            </div>
            <template v-else-if="message.type === 'workflow'">
              <div class="bubble markdown" v-html="renderMarkdown(message.text)"></div>
              <div class="steps-card">
                <div v-for="step in message.steps" :key="step.text" class="step">
                  <strong>{{ step.agent }}</strong>
                  <p>{{ step.text }}</p>
                </div>
                <div v-if="message.result" class="result">
                  <h4>{{ message.result.title }}</h4>
                  <ul>
                    <li v-for="item in message.result.items" :key="item.name">
                      <div class="item-main">
                        <strong>{{ item.name }}</strong>
                        <p>{{ item.meta }}</p>
                      </div>
                      <span>{{ item.score }}</span>
                    </li>
                  </ul>
                  <p class="note">{{ message.result.note }}</p>
                  <button
                    v-if="message.result.actionKey"
                    class="result-action"
                    @click="onResultAction(message.result)"
                  >{{ message.result.action }}</button>
                </div>
              </div>
            </template>
            <div v-else class="bubble markdown" v-html="renderMarkdown(message.text)"></div>
            <button v-if="message.type === 'text'" class="voice-play" :disabled="speakingId === message.id" @click="speak(message)">
              {{ speakingId === message.id ? '播放中…' : '朗读' }}
            </button>
          </div>
        </div>
      </template>
    </div>

    <div v-if="suggestionList.length" class="suggest" ref="suggestRef">
      <button v-for="s in suggestionList" :key="s" @click="execute(s, active)">{{ s }}</button>
    </div>

    <div v-if="started" class="quick">
      <button v-for="action in quickActions" :key="action.key" @click="execute(action.text, action.scenario)">{{ action.label }}</button>
    </div>

    <div class="dock">
      <button class="tool" :class="{ disabled: !recognitionSupported }" aria-label="语音" @click="toggleRecording">
        <svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
      </button>
      <button class="tool" aria-label="图片" @click="fileInput && fileInput.click()">
        <svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m9 11 2.5 3 3.5-4 3 5H5z" /><circle cx="9" cy="8" r="1.5" /></svg>
      </button>
      <input v-model="input" :placeholder="recording ? '正在录音…' : '告诉智能体你遇到的事…'" @keydown="handleKeydown" />
      <button class="send" :disabled="!input.trim() || running" @click="submit">发送</button>
      <input ref="fileInput" type="file" accept="image/*" hidden @change="onFile" />
    </div>

    <transition name="fade">
      <div v-if="drawerOpen" class="drawer-mask" @click.self="drawerOpen = false">
        <aside class="drawer">
          <div class="d-head">
            <strong>聊天</strong>
            <button class="d-new" aria-label="新建聊天" @click="newChat">
              <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </div>
          <p class="d-label">最近</p>
          <div class="d-list">
            <div
              v-for="c in recentConvs"
              :key="c.id"
              class="d-item"
              :class="{ on: currentConv && currentConv.id === c.id }"
              @click="openConversation(c)"
            >
              <span class="d-name">{{ c.name }}</span>
              <span class="d-time">{{ shortTime(c.updatedAt) }}</span>
              <button class="d-act" aria-label="重命名" @click.stop="renameConv(c)">
                <svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
              </button>
              <button class="d-act" aria-label="归档" @click.stop="archiveConv(c)">
                <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="4" rx="1" /><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4" /></svg>
              </button>
            </div>
            <p v-if="!recentConvs.length" class="d-empty">暂无会话，点右上角新建</p>
          </div>
          <template v-if="archivedConvs.length">
            <p class="d-label">已归档</p>
            <div class="d-list">
              <div v-for="c in archivedConvs" :key="c.id" class="d-item archived" @click="openConversation(c)">
                <span class="d-name">{{ c.name }}</span>
                <span class="d-time">{{ shortTime(c.updatedAt) }}</span>
                <button class="d-act" aria-label="恢复" @click.stop="archiveConv(c)">
                  <svg viewBox="0 0 24 24"><path d="M9 14l-4-4 4-4M5 10h9a7 7 0 1 1 0 14h-1" /></svg>
                </button>
              </div>
            </div>
          </template>
          <button class="d-gear" @click="openAgentSettings">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55h0a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v0a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.5 1z" /></svg>
            <span>设置</span>
          </button>
        </aside>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="providerSheetOpen" class="mask" @click.self="providerSheetOpen = false">
        <div class="sheet">
          <div class="sheet-handle"></div>
          <h4>模型与 API</h4>
          <p class="sheet-label">切换模型</p>
          <div class="provider-list" ref="providerListRef">
            <div v-for="p in providerPresets" :key="p.key" class="provider-item">
              <button class="p-head" @click="openModelConfig(p.key)">
                <strong>{{ p.name }}</strong>
                <span v-if="p.tag" class="p-tag" :class="{ intl: p.tag === '国外' }">{{ p.tag }}</span>
                <em v-if="activeProvider && activeProvider.provider === p.key" class="using">使用中</em>
                <svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
              </button>
            </div>
          </div>
          <button v-if="activeProvider" class="reset-btn" @click="resetProvider">恢复默认（DeepSeek）</button>
          <button class="btn btn-primary wide" @click="providerSheetOpen = false">完成</button>
        </div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.agent {
  display: flex;
  flex-direction: column;
  min-height: 100%;
  padding: 14px 16px 12px;
  background: #fff;
}

:root[data-theme='dark'] .agent {
  background: var(--c-bg);
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 0 12px;
}

.nav-icon {
  width: 36px;
  height: 36px;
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

.title {
  flex: 1;
  text-align: center;
}

.title strong {
  display: block;
  font-size: 16px;
  letter-spacing: -0.01em;
}

.title span {
  display: inline-block;
  font-size: 10px;
  color: var(--c-ink-3);
  margin-top: 3px;
  letter-spacing: 0.01em;
}

.intro {
  padding-top: 4px;
}

.banner {
  padding: 17px 16px 15px;
  border-radius: 20px;
  background: linear-gradient(120deg, var(--c-primary-deep), var(--c-accent-2) 58%, var(--c-accent-3));
  color: #eafaf7;
  margin-bottom: 14px;
  box-shadow: 0 14px 28px rgba(11, 127, 126, 0.2);
}

.greet {
  font-size: 19px;
  line-height: 1.5;
  letter-spacing: -0.02em;
  font-weight: 700;
}

.banner span {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: rgba(234, 250, 247, 0.7);
}

.scenario-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
  margin-bottom: 14px;
}

.scenario {
  text-align: left;
  padding: 12px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}

.scenario:active {
  transform: scale(0.97);
}

.scenario.on {
  border-color: var(--c-primary);
  box-shadow: 0 8px 18px rgba(14, 165, 164, 0.12);
}

.scenario svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
  margin-bottom: 7px;
}

.scenario strong {
  display: block;
  font-size: 12px;
  margin-bottom: 3px;
}

.scenario span {
  font-size: 10px;
  line-height: 1.5;
  color: var(--c-ink-3);
  display: block;
}

.scenario.coral svg { color: #f43f5e; }
.scenario.sky svg { color: #0ea5e9; }
.scenario.violet svg { color: #7c6cf0; }
.scenario.mint svg { color: #10b981; }

.chat {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 0 10px;
}

.msg {
  display: flex;
  margin-bottom: 12px;
}

.msg.user {
  justify-content: flex-end;
}

.msg.agent {
  gap: 8px;
}

.avatar {
  width: 28px;
  height: 28px;
  flex: none;
  border-radius: 50%;
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.bubble-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 82%;
}

.bubble {
  padding: 10px 13px;
  border-radius: 16px;
  font-size: 13px;
  line-height: 1.65;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 6px 16px rgba(9, 42, 40, 0.05);
}

.msg.user .bubble {
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  border: none;
  border-radius: 16px 16px 4px 16px;
}

.msg.agent .bubble {
  border-radius: 4px 16px 16px 16px;
}

.bubble.markdown :deep(strong) {
  font-weight: 700;
}

.chat-image {
  max-width: 100%;
  border-radius: 12px;
  display: block;
}

.image-bubble {
  padding: 6px !important;
}

.bubble.loading {
  display: flex;
  gap: 5px;
  align-items: center;
}

.dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--c-primary);
  animation: blink 1.2s infinite ease-in-out;
}

.dot:nth-child(2) { animation-delay: 0.2s; }
.dot:nth-child(3) { animation-delay: 0.4s; }

@keyframes blink {
  0%, 80%, 100% { opacity: 0.3; transform: scale(0.9); }
  40% { opacity: 1; transform: scale(1); }
}

.steps-card {
  padding: 10px 12px;
  border-radius: 14px;
  background: var(--c-glass);
  border: 1px dashed var(--c-line);
}

.step {
  padding: 4px 0;
  border-bottom: 1px solid var(--c-line);
}

.step:last-child {
  border-bottom: none;
}

.step strong {
  font-size: 11px;
  color: var(--c-primary-deep);
}

.step p {
  font-size: 11px;
  color: var(--c-ink-3);
  margin-top: 2px;
}

.result {
  margin-top: 8px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.result h4 {
  font-size: 12px;
  margin-bottom: 6px;
}

.result ul {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.result li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.item-main strong {
  font-size: 12px;
}

.item-main p {
  font-size: 10px;
  color: var(--c-ink-3);
}

.result li span {
  font-size: 10px;
  font-weight: 700;
  color: var(--c-primary-deep);
}

.result .note {
  margin-top: 7px;
  font-size: 10px;
  color: var(--c-ink-3);
}

.result-action {
  margin-top: 8px;
  width: 100%;
  padding: 7px 10px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  background: var(--c-primary-deep);
}

.voice-play {
  align-self: flex-start;
  font-size: 10px;
  color: var(--c-primary-deep);
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--c-primary-soft);
}

.voice-play:disabled {
  opacity: 0.6;
}

.suggest {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 4px 0 8px;
}

.suggest button {
  flex: none;
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 11px;
  color: var(--c-ink-2);
}

.quick {
  display: flex;
  gap: 6px;
  padding: 0 0 8px;
}

.quick button {
  flex: none;
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  background: var(--c-primary-soft);
  font-size: 10.5px;
  font-weight: 700;
  color: var(--c-primary-deep);
}

.dock {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  border-radius: 999px;
  background: var(--c-glass-strong);
  border: 1px solid var(--c-line);
  box-shadow: 0 10px 24px rgba(9, 42, 40, 0.08);
}

.tool {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 50%;
  background: var(--c-surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
}

.tool svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: var(--c-ink-2);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.tool.disabled svg {
  stroke: var(--c-ink-3);
}

.dock input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13.5px;
}

.send {
  flex: none;
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 12.5px;
  font-weight: 700;
}

.send:disabled {
  opacity: 0.5;
}

.drawer-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(9, 42, 40, 0.4);
}

.drawer {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(300px, 82vw);
  display: flex;
  flex-direction: column;
  padding: 18px 14px 14px;
  background: var(--c-glass-strong);
  backdrop-filter: blur(24px) saturate(180%);
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  border-left: 1px solid var(--c-glass-border);
  box-shadow: -12px 0 32px rgba(9, 42, 40, 0.16);
  animation: slide-in 0.28s cubic-bezier(0.22, 0.9, 0.32, 1);
}

@keyframes slide-in {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}

.d-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

.d-head strong {
  font-size: 16px;
  font-weight: 800;
}

.d-new {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.16s ease;
}

.d-new:active {
  transform: scale(0.92);
}

.d-new svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: #fff;
  stroke-width: 2.2;
  stroke-linecap: round;
}

.d-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--c-ink-3);
  margin: 6px 2px 8px;
}

.d-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-y: auto;
}

.d-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 11px;
  border-radius: 12px;
  transition: background 0.16s ease;
}

.d-item.on {
  background: var(--c-primary-soft);
}

.d-item.archived {
  opacity: 0.6;
}

.d-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.d-time {
  flex: none;
  font-size: 10px;
  color: var(--c-ink-3);
}

.d-act {
  width: 26px;
  height: 26px;
  flex: none;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.d-act:active {
  background: var(--c-surface-2);
}

.d-act svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.d-empty {
  padding: 18px 4px;
  font-size: 11px;
  color: var(--c-ink-3);
}

.d-gear {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 12px 11px;
  border-radius: 13px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 13px;
  font-weight: 700;
  transition: background 0.16s ease;
}

.d-gear:active {
  background: var(--c-surface-2);
}

.d-gear svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--c-ink-2);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.mask {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.sheet {
  width: 100%;
  max-height: 86vh;
  overflow-y: auto;
  padding: 10px 18px 20px;
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
}

.sheet-handle {
  width: 36px;
  height: 4px;
  margin: 0 auto 12px;
  border-radius: 999px;
  background: var(--c-line-strong);
}

.sheet h4 {
  font-size: 16px;
  letter-spacing: -0.01em;
  margin-bottom: 12px;
}

.sheet-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  margin: 0 2px 8px;
}

.provider-list {
  max-height: 300px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 12px;
}

.provider-item {
  border: 1px solid var(--c-line);
  border-radius: 13px;
  overflow: hidden;
}

.p-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 11px 13px;
  text-align: left;
}

.p-head strong {
  flex: 1;
  font-size: 13px;
}

.p-tag {
  flex: none;
  font-size: 9px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.p-tag.intl {
  background: rgba(124, 108, 240, 0.16);
  color: #8b7ff5;
}

.using {
  flex: none;
  font-style: normal;
  font-size: 9px;
  font-weight: 700;
  color: #059669;
}

.p-head svg {
  width: 14px;
  height: 14px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}


.reset-btn {
  width: 100%;
  height: 36px;
  margin-bottom: 10px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 12px;
  font-weight: 600;
  color: var(--c-ink-2);
}

.btn {
  height: 42px;
  border-radius: 13px;
  font-size: 13px;
  font-weight: 700;
}

.btn-primary {
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
}

.wide {
  width: 100%;
}
</style>