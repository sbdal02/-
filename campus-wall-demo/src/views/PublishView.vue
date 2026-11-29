<script setup>
import { computed, ref } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { channels, publishPostAsync, pushToast } from '../store'
import { api } from '../api'
import { compressImage } from '../image'
import { i18n } from '../i18n'
import MentionPicker from '../components/MentionPicker.vue'
import EmojiPicker from '../components/EmojiPicker.vue'

const router = useRouter()
const route = useRoute()
const channel = ref(route.query.channel === 'lost' ? 'lost' : 'treehole')
const body = ref('')
const anonymous = ref(true)
const selected = ref([])
const fileInput = ref(null)
const cameraInput = ref(null)
const showImageSource = ref(false)
const uploading = ref(false)
const submitting = ref(false)
const visibility = ref('public')
const mentions = ref([])
const showMention = ref(false)
const showEmoji = ref(false)
const showCompose = ref(false)
const composeMode = ref('auto')
const composeTopic = ref('')
const composing = ref(false)

const visibilityOptions = [
  { key: 'public', name: '公开', hint: '所有同学可见' },
  { key: 'friends', name: '仅好友', hint: '仅好友可见' },
  { key: 'private', name: '私密', hint: '仅自己可见' }
]

const composeModes = [
  { key: 'auto', name: '自动生成' },
  { key: 'topic', name: '按主题' },
  { key: 'polish', name: '润色草稿' }
]

const options = [
  { key: 'treehole', name: '树洞', hint: '匿名情绪与日常' },
  { key: 'study', name: '学习', hint: '资料、答疑、组队' },
  { key: 'lost', name: '失物', hint: '失物与招领' },
  { key: 'activity', name: '活动', hint: '社团与搭子' }
]


const canPublish = computed(() => body.value.trim().length > 0 && !submitting.value)

function pickImage() {
  if (selected.value.length >= 5) {
    pushToast('最多上传 5 张照片', 'error')
    return
  }
  showImageSource.value = true
}

function takePhoto() {
  showImageSource.value = false
  if (cameraInput.value) cameraInput.value.click()
}

function chooseFromGallery() {
  showImageSource.value = false
  if (fileInput.value) fileInput.value.click()
}

function removeImage(index) {
  selected.value.splice(index, 1)
  if (previewIndex.value >= selected.value.length) {
    previewIndex.value = selected.value.length - 1
  }
}

const previewIndex = ref(-1)

function openPreview(index) {
  previewIndex.value = index
}

function removePreview() {
  const idx = previewIndex.value
  selected.value.splice(idx, 1)
  if (!selected.value.length) {
    previewIndex.value = -1
  } else {
    previewIndex.value = Math.min(idx, selected.value.length - 1)
  }
  pushToast('已删除照片')
}

function prevPreview() {
  previewIndex.value = (previewIndex.value + selected.value.length - 1) % selected.value.length
}

function nextPreview() {
  previewIndex.value = (previewIndex.value + 1) % selected.value.length
}

async function onFile(event) {
  const file = event.target.files && event.target.files[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    pushToast('照片太大了，请换一张', 'error')
    return
  }
  uploading.value = true
  try {
    const dataUri = await compressImage(file)
    const { url } = await api.upload(dataUri)
    selected.value.push(url)
  } catch (error) {
    pushToast(error.message || '图片上传失败', 'error')
  } finally {
    uploading.value = false
  }
  event.target.value = ''
}

async function submit() {
  if (!canPublish.value) return
  submitting.value = true
  try {
    const post = await publishPostAsync({
      channel: channel.value,
      body: body.value.trim(),
      anonymous: anonymous.value,
      visibility: visibility.value,
      mentions: mentions.value,
      images: selected.value
    })
    pushToast(anonymous.value ? '已匿名提交' : '已发布，所有同学都能看到')
    router.push(`/m/post/${post.id}`)
  } catch (error) {
    pushToast(error.message || '发布失败，请先登录', 'error')
  } finally {
    submitting.value = false
  }
}

function saveDraft() {
  pushToast('草稿已保存到本地')
}

function addMention(item) {
  showMention.value = false
  if (item.type === 'ai') {
    if (!mentions.value.includes('ai')) mentions.value.push('ai')
    body.value = `${body.value}${body.value && !body.value.endsWith(' ') ? ' ' : ''}@小墙AI `
  } else {
    if (!mentions.value.includes(item.id)) mentions.value.push(item.id)
    body.value = `${body.value}${body.value && !body.value.endsWith(' ') ? ' ' : ''}@${item.name} `
  }
}

function insertEmoji(emoji) {
  showEmoji.value = false
  body.value += emoji
}

async function runCompose() {
  if (composing.value) return
  composing.value = true
  try {
    const res = await api.compose({
      mode: composeMode.value,
      channel: channels.find((c) => c.key === channel.value)?.name || channel.value,
      topic: composeTopic.value,
      draft: body.value,
      lang: i18n.global.locale.value
    })
    body.value = res.content
    showCompose.value = false
    pushToast('文案已生成，可继续修改')
  } catch (error) {
    pushToast(error.message || '生成失败', 'error')
  } finally {
    composing.value = false
  }
}
</script>

<template>
  <div class="publish">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <strong>发布</strong>
      <button class="draft" @click="saveDraft">存草稿</button>
    </header>

    <section class="block">
      <p class="block-title">发到哪个频道</p>
      <div class="options">
        <button
          v-for="item in options"
          :key="item.key"
          class="option"
          :class="{ on: channel === item.key }"
          @click="channel = item.key"
        >
          <strong>{{ item.name }}</strong>
          <span>{{ item.hint }}</span>
        </button>
      </div>
    </section>

    <section class="editor">
      <textarea
        v-model="body"
        maxlength="2000"
        placeholder="分享此刻的校园……"
        rows="6"
      ></textarea>
      <div class="counter">{{ body.length }} / 2000</div>
    </section>

    <div class="compose-tools">
      <button class="tool-chip" @click="showCompose = true">✨ AI 帮写</button>
      <button class="tool-chip" @click="showMention = true">@ 提及</button>
      <button class="tool-chip" @click="showEmoji = true">😊 表情</button>
    </div>

    <section class="block">
      <p class="block-title">添加图片（最多 5 张）</p>
      <div class="gallery">
        <div v-for="(url, index) in selected" :key="url" class="thumb pick">
          <img :src="url" alt="图片" @click="openPreview(index)" />
          <button class="rm" aria-label="删除照片" @click.stop="removeImage(index)">×</button>
        </div>
        <button
          v-if="selected.length < 5"
          class="thumb add"
          :disabled="uploading"
          @click="pickImage"
        >
          <span>{{ uploading ? '…' : '＋' }}</span>
        </button>
        <input ref="fileInput" type="file" accept="image/*" hidden @change="onFile" />
        <input ref="cameraInput" type="file" accept="image/*" capture="environment" hidden @change="onFile" />
      </div>
    </section>

    <section class="block">
      <p class="block-title">谁可以看</p>
      <div class="vis-row">
        <button
          v-for="v in visibilityOptions"
          :key="v.key"
          class="vis-btn"
          :class="{ on: visibility === v.key }"
          @click="visibility = v.key"
        >
          <strong>{{ v.name }}</strong>
          <span>{{ v.hint }}</span>
        </button>
      </div>
    </section>

    <section class="anon" :class="{ on: anonymous }">
      <div class="anon-copy">
        <strong>匿名发布</strong>
        <p>其他同学看不到你的真实身份。平台保留可溯源记录，仅用于安全合规核查。</p>
      </div>
      <button class="switch" :class="{ on: anonymous }" @click="anonymous = !anonymous">
        <i></i>
      </button>
    </section>

    <section class="notice">
      <span class="shield">✓</span>
      <p>发布即表示同意《社区规范》。树洞与匿名内容默认进入复审，通常 30 分钟内完成。</p>
    </section>

    <button class="btn btn-primary submit" :disabled="!canPublish" @click="submit">
      {{ submitting ? '提交中…' : anonymous ? '匿名发布' : '发布' }}
    </button>

    <div v-if="previewIndex >= 0" class="preview" @click.self="previewIndex = -1">
      <div class="pv-top">
        <span>{{ previewIndex + 1 }} / {{ selected.length }}</span>
        <button class="pv-close" aria-label="关闭" @click="previewIndex = -1">×</button>
      </div>
      <img :src="selected[previewIndex]" class="pv-img" alt="预览" />
      <div class="pv-foot">
        <button v-if="selected.length > 1" class="pv-nav" aria-label="上一张" @click="prevPreview">‹</button>
        <button class="pv-del" @click="removePreview">删除这张</button>
        <button v-if="selected.length > 1" class="pv-nav" aria-label="下一张" @click="nextPreview">›</button>
      </div>
    </div>

    <div v-if="showImageSource" class="src-mask" @click.self="showImageSource = false">
      <div class="src-sheet">
        <p class="src-title">添加图片</p>
        <button class="src-btn" @click="takePhoto">
          <svg viewBox="0 0 24 24"><path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.7l1.1-1.6A1 1 0 0 1 9.1 4h5.8a1 1 0 0 1 .8.4L16.8 6h1.7A2.5 2.5 0 0 1 21 8.5v9A2.5 2.5 0 0 1 18.5 20h-13A2.5 2.5 0 0 1 3 17.5z" /><circle cx="12" cy="13" r="3.2" /></svg>
          <span>拍照</span>
        </button>
        <button class="src-btn" @click="chooseFromGallery">
          <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="M4 18l4.5-4.5 3.5 3.5 3-3L20 18" /></svg>
          <span>从手机相册选择</span>
        </button>
        <button class="src-cancel" @click="showImageSource = false">取消</button>
      </div>
    </div>

    <MentionPicker v-if="showMention" @select="addMention" @close="showMention = false" />
    <EmojiPicker v-if="showEmoji" @pick="insertEmoji" @close="showEmoji = false" />

    <div v-if="showCompose" class="compose-mask" @click.self="showCompose = false">
      <div class="compose-sheet">
        <div class="cs-head">
          <strong>AI 帮写</strong>
          <button class="cs-close" aria-label="关闭" @click="showCompose = false">×</button>
        </div>
        <div class="cs-tabs">
          <button
            v-for="m in composeModes"
            :key="m.key"
            class="cs-tab"
            :class="{ on: composeMode === m.key }"
            @click="composeMode = m.key"
          >
            {{ m.name }}
          </button>
        </div>
        <input
          v-if="composeMode === 'topic'"
          v-model="composeTopic"
          class="cs-input"
          placeholder="输入主题，例如：食堂新窗口、期末复习、社团招新"
        />
        <p v-if="composeMode === 'auto'" class="cs-hint">将根据所选频道自动生成一条校园动态文案</p>
        <p v-if="composeMode === 'polish'" class="cs-hint">将润色当前草稿（{{ body.length }} 字），保留原意并更自然</p>
        <button class="cs-go" :disabled="composing" @click="runCompose">
          {{ composing ? '生成中…' : '生成文案' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.publish {
  padding: 12px 16px 30px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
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

.nav strong {
  font-size: 15px;
}

.draft {
  font-size: 12px;
  font-weight: 600;
  color: var(--c-ink-3);
  padding: 6px 8px;
}

.block-title {
  font-size: 12px;
  font-weight: 700;
  color: var(--c-ink-2);
  margin-bottom: 9px;
}

.options {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.option {
  text-align: left;
  padding: 10px 12px;
  border-radius: 13px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  transition: all 0.16s ease;
}

.option.on {
  border-color: var(--c-primary);
  background: var(--c-primary-soft);
  box-shadow: 0 6px 16px rgba(14, 165, 164, 0.1);
}

.option strong {
  display: block;
  font-size: 13px;
  margin-bottom: 2px;
}

.option.on strong {
  color: var(--c-primary-deep);
}

.option span {
  font-size: 10px;
  color: var(--c-ink-3);
}

.editor {
  position: relative;
  margin: 14px 0;
  background: var(--c-surface);
  border-radius: 16px;
  border: 1px solid var(--c-line);
  padding: 13px 13px 26px;
}

.editor textarea {
  width: 100%;
  border: none;
  outline: none;
  resize: none;
  font-size: 15px;
  line-height: 1.7;
  background: transparent;
}

.editor textarea::placeholder {
  color: var(--c-ink-3);
}

.counter {
  position: absolute;
  right: 13px;
  bottom: 9px;
  font-size: 10px;
  color: var(--c-ink-3);
}

.gallery {
  display: flex;
  gap: 8px;
}

.thumb {
  position: relative;
  width: 62px;
  height: 62px;
  flex: none;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid transparent;
  overflow: hidden;
  transition: all 0.16s ease;
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.gallery {
  flex-wrap: wrap;
}

.thumb span {
  font-size: 24px;
}

.thumb.picked {
  border-color: var(--c-primary);
}

.thumb i {
  position: absolute;
  right: -4px;
  top: -4px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--c-primary);
  color: #fff;
  font-size: 10px;
  font-style: normal;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 2px solid #fff;
}

.thumb.add {
  background: var(--c-surface-2);
  border: 1px dashed var(--c-line-strong);
  color: var(--c-ink-3);
}

.thumb.add span {
  font-size: 22px;
}

.thumb .rm {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 2;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgba(10, 26, 24, 0.66);
  border: 1px solid rgba(255, 255, 255, 0.55);
  color: #fff;
  font-size: 12px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.14s ease;
}

.thumb .rm:active {
  transform: scale(0.88);
}

.preview {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px calc(18px + env(safe-area-inset-bottom));
  background: rgba(4, 12, 11, 0.94);
}

.pv-top {
  width: 100%;
  max-width: 900px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: rgba(234, 250, 247, 0.85);
  font-size: 13px;
}

.pv-close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 19px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pv-img {
  max-width: 100%;
  max-height: 68vh;
  object-fit: contain;
  border-radius: 10px;
  display: block;
}

.pv-foot {
  width: 100%;
  max-width: 900px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.pv-nav {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
  font-size: 22px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pv-del {
  height: 44px;
  padding: 0 22px;
  border-radius: 999px;
  background: rgba(244, 63, 94, 0.92);
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.pv-del:active {
  transform: scale(0.96);
}

.anon {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 16px 0 12px;
  padding: 13px 14px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.anon.on {
  background: rgba(124, 108, 240, 0.16);
  border-color: rgba(124, 108, 240, 0.3);
}

.anon-copy {
  flex: 1;
}

.anon-copy strong {
  display: block;
  font-size: 13px;
  margin-bottom: 4px;
}

.anon.on .anon-copy strong {
  color: #8b7ff5;
}

.anon-copy p {
  font-size: 10.5px;
  line-height: 1.55;
  color: var(--c-ink-3);
}

.switch {
  width: 46px;
  height: 27px;
  flex: none;
  border-radius: 999px;
  background: var(--c-line-strong);
  padding: 3px;
  transition: background 0.2s ease;
}

.switch i {
  display: block;
  width: 21px;
  height: 21px;
  border-radius: 50%;
  background: var(--c-surface);
  box-shadow: 0 2px 5px rgba(16, 48, 47, 0.2);
  transition: transform 0.2s ease;
}

.switch.on {
  background: #6366f1;
}

.switch.on i {
  transform: translateX(19px);
}

.notice {
  display: flex;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 12px;
  background: var(--c-surface-2);
  margin-bottom: 18px;
}

.notice p {
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
}

.shield {
  flex: none;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 1px;
}

.submit {
  width: 100%;
  height: 48px;
}

.submit:disabled {
  opacity: 0.45;
  box-shadow: none;
}

.compose-tools {
  display: flex;
  gap: 8px;
  margin: -4px 0 14px;
  flex-wrap: wrap;
}

.tool-chip {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
  font-size: 11.5px;
  font-weight: 700;
}

.vis-row {
  display: flex;
  gap: 8px;
}

.vis-btn {
  flex: 1;
  text-align: left;
  padding: 9px 11px;
  border-radius: 12px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  transition: all 0.16s ease;
}

.vis-btn strong {
  display: block;
  font-size: 12.5px;
  margin-bottom: 2px;
}

.vis-btn span {
  font-size: 10px;
  color: var(--c-ink-3);
}

.vis-btn.on {
  border-color: var(--c-primary);
  background: var(--c-primary-soft);
}

.vis-btn.on strong {
  color: var(--c-primary-deep);
}

.src-mask {
  position: fixed;
  inset: 0;
  z-index: 88;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.src-sheet {
  width: 100%;
  padding: 10px 16px calc(12px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.src-title {
  padding: 6px 4px 8px;
  font-size: 12px;
  color: var(--c-ink-3);
  text-align: center;
}

.src-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 52px;
  padding: 0 14px;
  border-radius: 14px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  color: var(--c-ink);
  font-size: 14px;
  font-weight: 600;
}

.src-btn svg {
  width: 20px;
  height: 20px;
  flex: none;
  fill: none;
  stroke: var(--c-primary-deep);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.src-btn:active {
  background: var(--c-primary-soft);
}

.src-cancel {
  height: 46px;
  margin-top: 2px;
  border-radius: 14px;
  background: transparent;
  color: var(--c-ink-2);
  font-size: 14px;
  font-weight: 600;
}

.compose-mask {
  position: fixed;
  inset: 0;
  z-index: 85;
  background: rgba(9, 42, 40, 0.45);
  display: flex;
  align-items: flex-end;
}

.compose-sheet {
  width: 100%;
  padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
  border-radius: 24px 24px 0 0;
  background: var(--c-surface);
}

.cs-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.cs-head strong {
  font-size: 16px;
}

.cs-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--c-surface-2);
  color: var(--c-ink-2);
  font-size: 18px;
}

.cs-tabs {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background: var(--c-surface-2);
  margin-bottom: 12px;
}

.cs-tab {
  flex: 1;
  height: 32px;
  border-radius: 9px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--c-ink-3);
}

.cs-tab.on {
  background: var(--c-surface);
  color: var(--c-primary-deep);
  font-weight: 800;
  box-shadow: var(--shadow-sm);
}

.cs-input {
  width: 100%;
  height: 42px;
  padding: 0 13px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  color: var(--c-ink);
  font-size: 13px;
  outline: none;
  margin-bottom: 10px;
}

.cs-hint {
  font-size: 11px;
  color: var(--c-ink-3);
  margin-bottom: 10px;
  line-height: 1.6;
}

.cs-go {
  width: 100%;
  height: 44px;
  border-radius: 13px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.cs-go:disabled {
  opacity: 0.6;
}
</style>