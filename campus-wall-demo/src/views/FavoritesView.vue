<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const posts = ref([])
const loading = ref(false)

async function load() {
  loading.value = true
  try {
    const res = await api.favorites()
    posts.value = res.posts || []
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

function openPost(post) {
  router.push(`/m/post/${post.id}`)
}

async function remove(post) {
  try {
    await api.toggleFavorite(post.id)
    posts.value = posts.value.filter((p) => p.id !== post.id)
    pushToast('已取消收藏')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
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
  <div class="fav">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <strong>我的收藏</strong>
      <div class="nav-space"></div>
    </header>

    <p class="count">共 {{ posts.length }} 条收藏</p>

    <div class="list">
      <p v-if="loading" class="empty">正在加载…</p>
      <p v-else-if="!posts.length" class="empty">
        还没有收藏<br />在帖子卡片上点「收藏」即可保存
      </p>
      <div v-for="post in posts" :key="post.id" class="item">
        <div class="item-main" @click="openPost(post)">
          <div class="item-top">
            <span class="tag">{{ post.channel }}</span>
            <span class="time">{{ timeText(post.createdAt) }}</span>
          </div>
          <p class="body">{{ post.body }}</p>
          <p class="meta">by {{ post.authorName }} · {{ post.likeCount }} 赞 · {{ post.commentCount }} 评论</p>
        </div>
        <button class="unfav" @click="remove(post)">取消收藏</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.fav {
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

.nav-space {
  width: 34px;
}

.count {
  font-size: 11.5px;
  color: var(--c-ink-3);
  padding: 0 2px 8px;
}

.list {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.empty {
  padding: 40px 0;
  text-align: center;
  font-size: 12px;
  line-height: 1.8;
  color: var(--c-ink-3);
}

.item {
  padding: 13px 14px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.item-main {
  cursor: pointer;
}

.item-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.tag {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.time {
  font-size: 9.5px;
  color: var(--c-ink-3);
}

.body {
  margin: 8px 0 6px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--c-ink-2);
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.meta {
  font-size: 10px;
  color: var(--c-ink-3);
}

.unfav {
  margin-top: 9px;
  height: 28px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 11px;
  font-weight: 600;
  color: var(--c-ink-2);
}
</style>