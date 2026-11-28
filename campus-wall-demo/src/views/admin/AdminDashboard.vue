<script setup>
import { computed, onMounted, ref } from 'vue'
import { pushToast } from '../../store'
import { api } from '../../api'

const stats = ref({ users: 0, posts: 0, market: 0, lost: 0, messages: 0 })
const loading = ref(false)

const kpis = computed(() => [
  { label: '注册用户', value: stats.value.users, tone: 'a' },
  { label: '动态', value: stats.value.posts, tone: 'b' },
  { label: '二手商品', value: stats.value.market, tone: 'c' },
  { label: '失物招领', value: stats.value.lost, tone: 'warn' },
  { label: '站内私信', value: stats.value.messages, tone: 'a' }
])

async function load() {
  loading.value = true
  try {
    stats.value = await api.adminStats()
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="dashboard">
    <div class="page-head">
      <div>
        <h1>运营概览</h1>
        <p>吐鲁番职业技术学院 · 实时统计 · 单校租户</p>
      </div>
      <button class="refresh" :disabled="loading" @click="load">{{ loading ? '刷新中…' : '刷新' }}</button>
    </div>

    <div class="kpis">
      <article v-for="kpi in kpis" :key="kpi.label" class="kpi" :class="kpi.tone">
        <span class="kpi-label">{{ kpi.label }}</span>
        <strong>{{ kpi.value }}</strong>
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

  .kpis {
    gap: 10px;
  }

  .kpi {
    padding: 14px;
  }

  .kpi strong {
    font-size: 24px;
  }
}

.page-head h1 {
  font-size: 24px;
  letter-spacing: -0.03em;
}

.page-head p {
  font-size: 11.5px;
  color: var(--c-ink-3);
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

.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 14px;
}

.kpi {
  position: relative;
  padding: 17px 18px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  overflow: hidden;
}

.kpi::after {
  content: '';
  position: absolute;
  width: 70px;
  height: 70px;
  right: -22px;
  top: -22px;
  border-radius: 50%;
  opacity: 0.5;
}

.kpi.a::after { background: radial-gradient(circle, rgba(20, 184, 166, 0.18), transparent 70%); }
.kpi.b::after { background: radial-gradient(circle, rgba(56, 189, 248, 0.16), transparent 70%); }
.kpi.c::after { background: radial-gradient(circle, rgba(245, 158, 11, 0.16), transparent 70%); }
.kpi.warn::after { background: radial-gradient(circle, rgba(244, 63, 94, 0.16), transparent 70%); }

.kpi-label {
  display: block;
  font-size: 11px;
  color: var(--c-ink-3);
  margin-bottom: 9px;
}

.kpi strong {
  font-size: 28px;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}
</style>