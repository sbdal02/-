<script setup>
import { computed, onMounted, ref } from 'vue'
import { pushToast } from '../../store'
import { api } from '../../api'

const logs = ref([])
const actions = ref([])
const total = ref(0)
const page = ref(1)
const size = 30
const action = ref('')
const keyword = ref('')
const loading = ref(false)

const pages = computed(() => Math.max(1, Math.ceil(total.value / size)))

async function load() {
  loading.value = true
  try {
    const res = await api.adminLogs({
      page: page.value,
      size,
      action: action.value,
      q: keyword.value.trim()
    })
    logs.value = res.logs || []
    actions.value = res.actions || []
    total.value = res.total || 0
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

function search() {
  page.value = 1
  load()
}

function prev() {
  if (page.value <= 1) return
  page.value -= 1
  load()
}

function next() {
  if (page.value >= pages.value) return
  page.value += 1
  load()
}

function timeText(ts) {
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
</script>

<template>
  <div class="logs">
    <div class="toolbar">
      <select v-model="action" class="sel" @change="search">
        <option value="">全部行为</option>
        <option v-for="item in actions" :key="item.key" :value="item.key">{{ item.name }}</option>
      </select>
      <input
        v-model="keyword"
        class="search"
        placeholder="搜索用户、内容、IP"
        @keyup.enter="search"
      />
      <button class="btn" :disabled="loading" @click="search">{{ loading ? '查询中…' : '查询' }}</button>
    </div>

    <p class="summary">共 <strong>{{ total }}</strong> 条记录 · 最近保留 5000 条</p>

    <div class="table-card">
      <div class="thead">
        <span class="c-time">时间</span>
        <span class="c-user">操作人</span>
        <span class="c-act">行为</span>
        <span class="c-detail">详情</span>
        <span class="c-ip">IP</span>
      </div>

      <div v-for="item in logs" :key="item.id" class="trow">
        <span class="c-time">{{ timeText(item.at) }}</span>
        <span class="c-user">
          <strong>{{ item.userName || '未登录' }}</strong>
          <em v-if="item.userId">#{{ item.userId }}</em>
        </span>
        <span class="c-act"><i class="chip" :data-a="item.action">{{ item.actionName }}</i></span>
        <span class="c-detail">{{ item.detail || '—' }}</span>
        <span class="c-ip">{{ item.ip || '—' }}</span>
      </div>

      <p v-if="!logs.length" class="empty">{{ loading ? '加载中…' : '暂无日志' }}</p>
    </div>

    <div class="pager">
      <button :disabled="page <= 1 || loading" @click="prev">上一页</button>
      <span>{{ page }} / {{ pages }}</span>
      <button :disabled="page >= pages || loading" @click="next">下一页</button>
    </div>
  </div>
</template>

<style scoped>
.logs {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.sel,
.search {
  height: 38px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  font-size: 13px;
  outline: none;
}

.search {
  flex: 1;
  min-width: 180px;
}

.btn {
  height: 38px;
  padding: 0 18px;
  border-radius: 10px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 13px;
  font-weight: 700;
}

.btn:disabled {
  opacity: 0.6;
}

.summary {
  font-size: 12px;
  color: var(--c-ink-3);
}

.summary strong {
  color: var(--c-ink);
}

.table-card {
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.thead,
.trow {
  display: grid;
  grid-template-columns: 148px 140px 110px 1fr 120px;
  gap: 10px;
  padding: 10px 14px;
  align-items: center;
}

.thead {
  background: var(--c-surface-2);
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
}

.trow {
  border-top: 1px solid var(--c-line);
  font-size: 12px;
  color: var(--c-ink-2);
}

.c-time {
  font-variant-numeric: tabular-nums;
  color: var(--c-ink-3);
  font-size: 11.5px;
}

.c-user strong {
  display: block;
  color: var(--c-ink);
  font-size: 12.5px;
}

.c-user em {
  font-style: normal;
  font-size: 10px;
  color: var(--c-ink-3);
}

.chip {
  display: inline-block;
  font-style: normal;
  font-size: 10.5px;
  font-weight: 700;
  color: var(--c-primary-deep);
  background: var(--c-primary-soft);
  border-radius: 6px;
  padding: 2px 7px;
  white-space: nowrap;
}

.chip[data-a='report'],
.chip[data-a='user_block'],
.chip[data-a='device_block'],
.chip[data-a='admin_user_disable'] {
  color: #e11d48;
  background: rgba(225, 29, 72, 0.1);
}

.c-detail {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.c-ip {
  font-size: 11px;
  color: var(--c-ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
}

.empty {
  padding: 32px 0;
  text-align: center;
  font-size: 12px;
  color: var(--c-ink-3);
}

.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  font-size: 12px;
  color: var(--c-ink-3);
}

.pager button {
  height: 32px;
  padding: 0 14px;
  border-radius: 8px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 12px;
  font-weight: 600;
  color: var(--c-ink);
}

.pager button:disabled {
  opacity: 0.45;
}

@media (max-width: 720px) {
  .thead,
  .trow {
    grid-template-columns: 1fr;
    gap: 4px;
  }

  .thead {
    display: none;
  }

  .trow {
    padding: 12px 14px;
  }

  .c-detail,
  .c-ip {
    white-space: normal;
  }
}
</style>