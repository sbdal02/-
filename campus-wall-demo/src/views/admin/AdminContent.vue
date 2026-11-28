<script setup>
import { computed, onMounted, ref } from 'vue'
import { pushToast } from '../../store'
import { api } from '../../api'

const keyword = ref('')
const posts = ref([])
const loading = ref(false)

const list = computed(() => {
  let items = posts.value
  const k = keyword.value.trim().toLowerCase()
  if (k) {
    items = items.filter((p) =>
      `${p.body} ${p.authorName}`.toLowerCase().includes(k)
    )
  }
  return items
})

async function load() {
  loading.value = true
  try {
    const res = await api.adminPosts()
    posts.value = res.posts || []
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function remove(post) {
  if (!confirm("确定删除这条内容吗？")) return
  try {
    await api.adminDeletePost(post.id)
    posts.value = posts.value.filter((p) => p.id !== post.id)
    pushToast('已删除')
  } catch (error) {
    pushToast(error.message || '删除失败', 'error')
  }
}

function timeText(ts) {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return min + ' 分钟前'
  const hour = Math.floor(min / 60)
  if (hour < 24) return hour + ' 小时前'
  return Math.floor(hour / 24) + ' 天前'
}
</script>

<template>
  <div class="content-page">
    <div class="page-head">
      <div>
        <h1>内容管理</h1>
        <p>全站内容 · 管理员可删除违规内容</p>
      </div>
      <button class="btn btn-ghost btn-sm" @click="load">{{ loading ? '刷新中…' : '刷新' }}</button>
    </div>

    <div class="toolbar">
      <div class="filters">
        <span class="filter on">全部 {{ list.length }} 条</span>
      </div>
      <input v-model="keyword" class="search" placeholder="搜索内容或作者" />
    </div>

    <div class="table-card">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>内容摘要</th>
            <th>作者</th>
            <th>频道</th>
            <th>互动</th>
            <th>时间</th>
            <th class="right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="post in list" :key="post.id">
            <td class="id" data-label="ID">#{{ post.id }}</td>
            <td class="summary" data-label="内容摘要">{{ post.body }}</td>
            <td data-label="作者"><span class="author">{{ post.authorName }}</span></td>
            <td data-label="频道">{{ post.channel }}</td>
            <td class="num" data-label="互动">{{ post.likeCount }} 赞 / {{ post.commentCount }} 评</td>
            <td class="time" data-label="时间">{{ timeText(post.createdAt) }}</td>
            <td class="right" data-label="操作">
              <button class="link danger" @click="remove(post)">删除</button>
            </td>
          </tr>
          <tr v-if="!list.length">
            <td colspan="7" class="empty">{{ loading ? '加载中…' : '暂无内容' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 18px;
}

@media (max-width: 900px) {
  .page-head {
    flex-wrap: wrap;
    gap: 10px;
  }

  .page-head h1 {
    font-size: 22px;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .search {
    width: 100%;
  }

  .table-card {
    overflow: visible;
    background: transparent;
    border: none;
    border-radius: 0;
  }

  table,
  tbody {
    display: block;
    width: 100%;
  }

  thead {
    display: none;
  }

  tbody tr {
    display: block;
    background: var(--c-surface);
    border: 1px solid var(--c-line);
    border-radius: 14px;
    margin-bottom: 10px;
    padding: 4px 0;
  }

  td {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 14px;
    border-bottom: 1px dashed var(--c-line);
    text-align: right;
  }

  td:last-child {
    border-bottom: none;
  }

  td::before {
    content: attr(data-label);
    flex: none;
    color: var(--c-ink-3);
    font-size: 11px;
    font-weight: 600;
  }

  td.summary {
    text-align: right;
    line-height: 1.6;
  }

  td.empty {
    display: block;
    text-align: center;
    border: none;
  }

  td.empty::before {
    content: none;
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

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.filters {
  display: flex;
  gap: 6px;
}

.filter {
  height: 32px;
  padding: 0 13px;
  border-radius: 999px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 11.5px;
  color: var(--c-ink-2);
}

.filter.on {
  background: var(--c-ink);
  border-color: var(--c-ink);
  color: #fff;
  font-weight: 700;
}

.search {
  height: 34px;
  width: 220px;
  padding: 0 13px;
  border-radius: 9px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  font-size: 11.5px;
  outline: none;
}

.search:focus {
  border-color: var(--c-primary);
}

.table-card {
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: 14px;
  overflow: hidden;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th {
  text-align: left;
  font-size: 10px;
  font-weight: 700;
  color: var(--c-ink-3);
  letter-spacing: 0.04em;
  padding: 12px 14px;
  background: var(--c-surface-2);
  border-bottom: 1px solid var(--c-line);
  white-space: nowrap;
}

td {
  padding: 13px 14px;
  font-size: 11.5px;
  border-bottom: 1px solid var(--c-line);
  vertical-align: middle;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr:hover {
  background: var(--c-surface-2);
}

.id {
  color: var(--c-ink-3);
  font-variant-numeric: tabular-nums;
}

.summary {
  max-width: 280px;
  color: var(--c-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.author {
  margin-right: 5px;
}

.status {
  font-size: 10px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 5px;
  white-space: nowrap;
}

.status.published {
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.status.pending {
  background: var(--c-warm-soft);
  color: #f59e0b;
}

.status.removed {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.num,
.time {
  color: var(--c-ink-3);
  white-space: nowrap;
}

.right {
  text-align: right;
  white-space: nowrap;
}

.link {
  font-size: 11px;
  font-weight: 600;
  color: var(--c-primary-deep);
  padding: 4px 6px;
}

.link.danger {
  color: var(--c-danger);
}

.page-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  font-size: 10px;
  color: var(--c-ink-3);
}
</style>