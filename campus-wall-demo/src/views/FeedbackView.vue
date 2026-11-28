<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const body = ref('')
const submitting = ref(false)
const list = ref([])

async function loadList() {
  try {
    const res = await api.myFeedback()
    list.value = res.list || []
  } catch {
    /* 忽略 */
  }
}

onMounted(loadList)

async function submit() {
  const text = body.value.trim()
  if (!text) {
    pushToast('请填写反馈内容', 'error')
    return
  }
  submitting.value = true
  try {
    await api.sendFeedback(text)
    pushToast('已收到你的反馈，感谢！')
    body.value = ''
    loadList()
  } catch (error) {
    pushToast(error.message || '提交失败', 'error')
  } finally {
    submitting.value = false
  }
}

function timeText(ts) {
  const d = new Date(ts)
  return `${d.getMonth() + 1}-${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<template>
  <div class="feedback-page">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">意见反馈</span>
      <span class="nav-spacer"></span>
    </header>

    <section class="form-card">
      <p class="f-title">说说你的建议或遇到的问题</p>
      <textarea
        v-model="body"
        rows="5"
        maxlength="1000"
        placeholder="例如：界面哪里不好用、想要什么新功能、发现了什么问题……"
      ></textarea>
      <div class="f-foot">
        <span class="counter">{{ body.length }} / 1000</span>
        <button class="submit" :disabled="submitting" @click="submit">
          {{ submitting ? '提交中…' : '提交反馈' }}
        </button>
      </div>
    </section>

    <p class="list-title">我的反馈</p>
    <div v-if="!list.length" class="empty">还没有提交过反馈</div>
    <div class="fb-list">
      <div v-for="item in list" :key="item.id" class="fb-item">
        <p>{{ item.body }}</p>
        <span>{{ timeText(item.createdAt) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.feedback-page {
  padding: 14px 16px 24px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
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

.nav-spacer {
  width: 34px;
}

.form-card {
  padding: 15px;
  border-radius: 18px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
}

.f-title {
  font-size: 13px;
  font-weight: 800;
  margin-bottom: 10px;
}

textarea {
  width: 100%;
  border: none;
  outline: none;
  resize: none;
  font-size: 13.5px;
  line-height: 1.7;
  background: var(--c-surface-2);
  border-radius: 12px;
  padding: 11px 12px;
}

textarea::placeholder {
  color: var(--c-ink-3);
}

.f-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}

.counter {
  font-size: 10px;
  color: var(--c-ink-3);
}

.submit {
  height: 36px;
  padding: 0 18px;
  border-radius: 999px;
  background: #1a1a1a;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.submit:disabled {
  opacity: 0.5;
}

.list-title {
  font-size: 13px;
  font-weight: 800;
  margin: 20px 2px 8px;
}

.empty {
  padding: 22px 0;
  text-align: center;
  font-size: 12px;
  color: var(--c-ink-3);
}

.fb-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.fb-item {
  padding: 12px 14px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.fb-item p {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--c-ink-2);
}

.fb-item span {
  display: block;
  font-size: 10px;
  color: var(--c-ink-3);
  margin-top: 6px;
}
</style>