<script setup>
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { currentUser, pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const myPosts = ref([])
const loading = ref(false)

async function loadMine() {
  loading.value = true
  try {
    const { posts } = await api.posts()
    myPosts.value = posts.filter((p) => p.authorId === currentUser.id)
  } catch {
    /* 忽略 */
  } finally {
    loading.value = false
  }
}

onMounted(loadMine)

async function removePost(post) {
  if (!confirm(`确定删除这条内容吗？\n${post.body.slice(0, 30)}`)) return
  try {
    await api.deletePost(post.id)
    myPosts.value = myPosts.value.filter((p) => p.id !== post.id)
    pushToast('已删除')
  } catch (error) {
    pushToast(error.message || '删除失败', 'error')
  }
}

async function editPost(post) {
  const text = prompt('修改内容', post.body)
  if (text === null || !text.trim()) return
  try {
    const { post: updated } = await api.updatePost(post.id, { body: text.trim() })
    post.body = updated.body
    pushToast('已保存')
  } catch (error) {
    pushToast(error.message || '保存失败', 'error')
  }
}

function openPost(post) {
  router.push(`/m/post/${post.id}`)
}
</script>

<template>
  <div class="mine-page">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">我的发帖</span>
      <button class="refresh" @click="loadMine">{{ loading ? '刷新中…' : '刷新' }}</button>
    </header>

    <div v-if="!myPosts.length" class="empty">
      还没有发布内容<br />去首页发第一条吧
    </div>

    <div class="mine-list">
      <div v-for="post in myPosts" :key="post.id" class="mine-item">
        <div class="m-body" @click="openPost(post)">
          <p>{{ post.body }}</p>
          <div class="m-meta">
            <span>{{ post.channel }}</span>
            <span>♡ {{ post.likeCount || 0 }}</span>
            <span>💬 {{ post.commentCount || 0 }}</span>
          </div>
        </div>
        <div class="m-actions">
          <button @click="editPost(post)">编辑</button>
          <button class="danger" @click="removePost(post)">删除</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.mine-page {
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

.refresh {
  font-size: 11px;
  color: var(--c-ink-3);
  padding: 6px 10px;
}

.empty {
  padding: 40px 0;
  text-align: center;
  font-size: 12.5px;
  line-height: 1.8;
  color: var(--c-ink-3);
  background: var(--c-surface);
  border-radius: 16px;
  border: 1px solid var(--c-line);
}

.mine-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mine-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 13px 14px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.m-body {
  flex: 1;
  min-width: 0;
}

.m-body p {
  font-size: 13px;
  line-height: 1.55;
  color: var(--c-ink-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.m-meta {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 6px;
  font-size: 10px;
  color: var(--c-ink-3);
}

.m-actions {
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex: none;
}

.m-actions button {
  height: 26px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--c-ink-2);
}

.m-actions button.danger {
  color: var(--c-danger);
  border-color: rgba(244, 63, 94, 0.2);
  background: var(--c-danger-soft);
}
</style>