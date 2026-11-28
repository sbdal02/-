<script setup>
import { onMounted, ref } from 'vue'
import { pushToast } from '../../store'
import { api } from '../../api'

const list = ref([])
const loading = ref(false)
const acting = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await api.adminFeedback()
    list.value = res.list || []
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function remove(item) {
  if (!window.confirm('确定删除这条反馈吗？（处理完成后删除）')) return
  acting.value = true
  try {
    await api.deleteFeedback(item.id)
    list.value = list.value.filter((f) => f.id !== item.id)
    pushToast('已删除')
  } catch (error) {
    pushToast(error.message || '删除失败', 'error')
  } finally {
    acting.value = false
  }
}

function timeText(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
</script>

<template>
  <div class="feedback-admin">
    <div class="page-head">
      <div>
        <h1>意见反馈</h1>
        <p>用户通过「我的 - 意见反馈」提交的建议与问题</p>
      </div>
      <button class="refresh" :disabled="loading" @click="load">{{ loading ? '刷新中…' : '刷新' }}</button>
    </div>

    <div v-if="!list.length" class="empty">{{ loading ? '加载中…' : '暂无反馈' }}</div>

    <div class="fb-list">
      <article v-for="item in list" :key="item.id" class="fb-card">
        <div class="fb-head">
          <div class="fb-user">
            <strong>{{ item.nickname }}</strong>
            <span>{{ item.email }}</span>
          </div>
          <div class="fb-side">
            <time>{{ timeText(item.createdAt) }}</time>
            <button class="link danger" :disabled="acting" @click="remove(item)">删除</button>
          </div>
        </div>
        <p class="fb-body">{{ item.body }}</p>
      </article>
    </div>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 20px;
}

@media (max-width: 640px) {
  .page-head {
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 14px;
  }

  .page-head h1 {
    font-size: 22px;
  }

  .fb-head {
    flex-direction: column;
    gap: 6px;
  }

  .fb-side {
    width: 100%;
    justify-content: space-between;
  }

  .fb-card {
    padding: 13px 14px;
  }
}

.page-head h1 {
  font-size: 26px;
  letter-spacing: -0.03em;
}

.page-head p {
  font-size: 13px;
  color: var(--c-ink-2);
  margin-top: 6px;
}

.refresh {
  height: 32px;
  padding: 0 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.refresh:disabled {
  opacity: 0.7;
}

.empty {
  padding: 48px 0;
  text-align: center;
  font-size: 13px;
  color: var(--c-ink-3);
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: 16px;
}

.fb-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.fb-card {
  padding: 16px 18px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.fb-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.fb-user strong {
  font-size: 14px;
  margin-right: 8px;
}

.fb-user span {
  font-size: 12px;
  color: var(--c-ink-3);
}

.fb-side {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.fb-side time {
  font-size: 12px;
  color: var(--c-ink-3);
  font-variant-numeric: tabular-nums;
}

.fb-body {
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--c-ink-2);
  white-space: pre-wrap;
}

.link {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-primary-deep);
  padding: 4px 8px;
  border-radius: 6px;
}

.link.danger {
  color: var(--c-danger);
}

.link.danger:hover {
  background: var(--c-danger-soft);
}

.link:disabled {
  opacity: 0.5;
}
</style>