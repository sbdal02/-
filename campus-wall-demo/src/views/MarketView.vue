<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { auth, currentUser, pushToast } from '../store'

const router = useRouter()
const items = ref([])
const loading = ref(false)
const category = ref('全部')
const type = ref('')
const showPublish = ref(false)
const detail = ref(null)
const submitting = ref(false)

const form = ref({
  title: '',
  description: '',
  category: '数码',
  type: 'sell',
  price: '',
  condition: '九成新'
})

const categories = ['全部', '数码', '书籍', '衣物', '生活', '出行', '其他']
const visible = computed(() => items.value)

async function load() {
  loading.value = true
  try {
    const res = await api.market({ category: category.value, type: type.value })
    items.value = res.items || []
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

function pickCategory(value) {
  category.value = value
  load()
}

function pickType(value) {
  type.value = value
  load()
}

function openPublish() {
  if (!auth.token) {
    pushToast('请先登录再发布', 'error')
    router.push('/m/login')
    return
  }
  showPublish.value = true
}

async function submitPublish() {
  if (!form.value.title.trim()) {
    pushToast('请填写物品名称', 'error')
    return
  }
  submitting.value = true
  try {
    await api.createMarket({
      title: form.value.title.trim(),
      description: form.value.description.trim(),
      category: form.value.category,
      type: form.value.type,
      price: Number(form.value.price || 0),
      condition: form.value.condition
    })
    pushToast('发布成功')
    showPublish.value = false
    form.value = { title: '', description: '', category: '数码', type: 'sell', price: '', condition: '九成新' }
    await load()
  } catch (error) {
    pushToast(error.message || '发布失败，请先登录', 'error')
  } finally {
    submitting.value = false
  }
}

async function contact(item) {
  if (!auth.token) {
    pushToast('请先登录再联系', 'error')
    router.push('/m/login')
    return
  }
  try {
    await api.contactMarket(item.id)
    pushToast('已发送联系请求，等待对方回复')
  } catch (error) {
    pushToast(error.message || '发送失败', 'error')
  }
}

async function closeItem(item) {
  try {
    await api.closeMarket(item.id)
    pushToast('已标记为已结束')
    detail.value = null
    await load()
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

function timeText(ts) {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return `${min} 分钟前`
  const hour = Math.floor(min / 60)
  if (hour < 24) return `${hour} 小时前`
  return `${Math.floor(hour / 24)} 天前`
}
</script>

<template>
  <div class="market">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <strong>二手市场</strong>
      <button class="publish-btn" @click="openPublish">发布</button>
    </header>

    <div class="chips no-scrollbar">
      <button
        v-for="item in categories"
        :key="item"
        class="chip"
        :class="{ on: category === item }"
        @click="pickCategory(item)"
      >
        {{ item }}
      </button>
    </div>

    <div class="type-row">
      <button :class="{ on: type === '' }" @click="pickType('')">全部</button>
      <button :class="{ on: type === 'sell' }" @click="pickType('sell')">出售</button>
      <button :class="{ on: type === 'free' }" @click="pickType('free')">赠送</button>
    </div>

    <div class="list">
      <p v-if="loading" class="empty">正在加载…</p>
      <p v-else-if="!visible.length" class="empty">
        这里还没有物品<br />发布第一件二手好物吧
      </p>
      <button v-for="item in visible" :key="item.id" class="card" @click="detail = item">
        <div class="thumb">{{ item.category.slice(0, 1) }}</div>
        <div class="info">
          <div class="card-top">
            <strong>{{ item.title }}</strong>
            <span class="price" :class="{ free: item.type === 'free' }">
              {{ item.type === 'free' ? '免费赠送' : `¥${item.price}` }}
            </span>
          </div>
          <p class="desc">{{ item.description || '暂无描述' }}</p>
          <div class="meta">
            <span>{{ item.category }} · {{ item.condition }}</span>
            <span>{{ item.sellerName }} · {{ timeText(item.createdAt) }}</span>
          </div>
        </div>
        <span v-if="item.status === 'closed'" class="closed">已结束</span>
      </button>
    </div>

    <div v-if="detail" class="overlay" @click.self="detail = null">
      <div class="sheet">
        <div class="sheet-head">
          <div class="thumb big">{{ detail.category.slice(0, 1) }}</div>
          <div>
            <strong>{{ detail.title }}</strong>
            <p class="price" :class="{ free: detail.type === 'free' }">
              {{ detail.type === 'free' ? '免费赠送' : `¥${detail.price}` }}
            </p>
          </div>
          <button class="close" @click="detail = null">×</button>
        </div>
        <p class="sheet-desc">{{ detail.description || '暂无描述' }}</p>
        <div class="sheet-meta">
          <span>分类：{{ detail.category }}</span>
          <span>成色：{{ detail.condition }}</span>
          <span>发布者：{{ detail.sellerName }}</span>
          <span>状态：{{ detail.status === 'closed' ? '已结束' : '在售' }}</span>
        </div>
        <div class="sheet-actions">
          <button
            v-if="detail.status !== 'closed'"
            class="btn primary"
            @click="contact(detail)"
          >
            {{ detail.type === 'free' ? '我想要，联系对方' : '联系卖家' }}
          </button>
          <button
            v-if="auth.token && detail.sellerId === currentUser.id"
            class="btn ghost"
            @click="closeItem(detail)"
          >
            标记已结束
          </button>
        </div>
      </div>
    </div>

    <div v-if="showPublish" class="overlay" @click.self="showPublish = false">
      <div class="sheet">
        <div class="sheet-head">
          <strong>发布二手</strong>
          <button class="close" @click="showPublish = false">×</button>
        </div>
        <label class="field">
          <span>物品名称</span>
          <input v-model="form.title" placeholder="例如：二手自行车、高数教材" maxlength="60" />
        </label>
        <label class="field">
          <span>描述</span>
          <textarea v-model="form.description" rows="3" placeholder="成色、使用情况、交易方式" maxlength="1000" />
        </label>
        <div class="two">
          <label class="field">
            <span>分类</span>
            <select v-model="form.category">
              <option v-for="c in categories.slice(1)" :key="c" :value="c">{{ c }}</option>
            </select>
          </label>
          <label class="field">
            <span>成色</span>
            <select v-model="form.condition">
              <option>全新</option>
              <option>九成新</option>
              <option>七成新</option>
              <option>有使用痕迹</option>
            </select>
          </label>
        </div>
        <div class="type-pick">
          <button :class="{ on: form.type === 'sell' }" @click="form.type = 'sell'">出售</button>
          <button :class="{ on: form.type === 'free' }" @click="form.type = 'free'">赠送</button>
        </div>
        <label v-if="form.type === 'sell'" class="field">
          <span>价格</span>
          <input v-model="form.price" type="number" placeholder="单位：元" />
        </label>
        <button class="btn primary wide" :disabled="submitting" @click="submitPublish">
          {{ submitting ? '发布中…' : '发布' }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.market {
  min-height: 100%;
  padding: 0 16px 20px;
  background: var(--c-bg);
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 2px 10px;
}

.nav strong {
  font-size: 16px;
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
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

.publish-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  border: none;
  background: linear-gradient(135deg, var(--c-primary-deep), var(--c-accent-2));
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.chips {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 4px 0 10px;
}

.chip {
  flex: none;
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: 12px;
  font-weight: 600;
}

.chip.on {
  background: var(--c-primary);
  border-color: var(--c-primary);
  color: #fff;
}

.type-row {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 10px;
  background: var(--c-surface-2);
  margin-bottom: 12px;
}

.type-row button {
  flex: 1;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--c-ink-2);
  font-size: 12px;
  font-weight: 700;
}

.type-row button.on {
  background: var(--c-surface);
  color: var(--c-primary-deep);
  box-shadow: var(--shadow-sm);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.empty {
  text-align: center;
  padding: 40px 0;
  font-size: 13px;
  line-height: 1.8;
  color: var(--c-ink-3);
}

.card {
  position: relative;
  display: flex;
  gap: 12px;
  padding: 13px;
  border-radius: 16px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  text-align: left;
}

.thumb {
  width: 56px;
  height: 56px;
  flex: none;
  border-radius: 13px;
  background: linear-gradient(145deg, var(--c-surface-2), var(--c-surface-2));
  color: var(--c-primary-deep);
  font-size: 20px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.thumb.big {
  width: 64px;
  height: 64px;
  border-radius: 16px;
}

.info {
  flex: 1;
  min-width: 0;
}

.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-top strong {
  font-size: 14px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.price {
  flex: none;
  font-size: 13px;
  font-weight: 800;
  color: #e11d48;
}

.price.free {
  color: var(--c-primary);
}

.desc {
  margin: 5px 0 6px;
  font-size: 11.5px;
  color: var(--c-ink-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 10px;
  color: var(--c-ink-3);
}

.closed {
  position: absolute;
  right: 12px;
  bottom: 12px;
  font-size: 10px;
  color: var(--c-ink-3);
}

.overlay {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(9, 42, 40, 0.42);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.sheet {
  width: 100%;
  max-width: 480px;
  padding: 18px 18px 24px;
  border-radius: 22px 22px 0 0;
  background: var(--c-surface);
  max-height: 86dvh;
  overflow-y: auto;
}

.sheet-head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.sheet-head strong {
  font-size: 16px;
  flex: 1;
}

.close {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 50%;
  background: var(--c-surface-2);
  font-size: 18px;
  color: var(--c-ink-2);
}

.sheet-desc {
  font-size: 13px;
  line-height: 1.7;
  color: var(--c-ink-2);
  margin-bottom: 12px;
}

.sheet-meta {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  font-size: 11.5px;
  color: var(--c-ink-2);
  background: var(--c-surface-2);
  padding: 12px;
  border-radius: 12px;
  margin-bottom: 14px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 10px;
}

.field span {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--c-ink-2);
}

.field input,
.field textarea,
.field select {
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 13px;
  font-family: inherit;
  outline: none;
}

.two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.type-pick {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 10px;
  background: var(--c-surface-2);
  margin-bottom: 10px;
}

.type-pick button {
  flex: 1;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  font-size: 12px;
  font-weight: 700;
  color: var(--c-ink-2);
}

.type-pick button.on {
  background: var(--c-primary);
  color: #fff;
}

.sheet-actions {
  display: flex;
  gap: 10px;
}

.btn {
  height: 44px;
  border-radius: 12px;
  border: none;
  font-size: 13px;
  font-weight: 700;
}

.btn.primary {
  flex: 1;
  background: linear-gradient(135deg, var(--c-primary-deep), var(--c-accent-2));
  color: #fff;
}

.btn.ghost {
  padding: 0 14px;
  background: var(--c-surface-2);
  color: var(--c-ink-2);
}

.btn:disabled {
  opacity: 0.7;
}

.wide {
  width: 100%;
  margin-top: 4px;
}
</style>