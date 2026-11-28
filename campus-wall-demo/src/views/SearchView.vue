<script setup>
import { nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import { pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const keyword = ref('')
const users = ref([])
const posts = ref([])
const loading = ref(false)
const searched = ref(false)
const inputRef = ref(null)

let debounceTimer = null

function timeText(ts) {
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚'
  if (min < 60) return min + ' 分钟前'
  const hour = Math.floor(min / 60)
  if (hour < 24) return hour + ' 小时前'
  return Math.floor(hour / 24) + ' 天前'
}

async function doSearch() {
  const q = keyword.value.trim()
  if (!q) {
    users.value = []
    posts.value = []
    searched.value = false
    return
  }
  loading.value = true
  try {
    const res = await api.search(q)
    users.value = res.users || []
    posts.value = res.posts || []
    searched.value = true
  } catch (error) {
    pushToast(error.message || '搜索失败', 'error')
  } finally {
    loading.value = false
  }
}

watch(keyword, () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(doSearch, 300)
})

function clearKeyword() {
  keyword.value = ''
  nextTick(() => {
    if (inputRef.value) inputRef.value.focus()
  })
}

onMounted(() => {
  nextTick(() => {
    if (inputRef.value) inputRef.value.focus()
  })
})

async function add(user) {
  try {
    const res = await api.addFriend({ uid: user.uid })
    if (res.status === 'accepted') {
      user.relation = 'friend'
      pushToast(`已添加 ${user.nickname} 为好友`)
    } else {
      user.relation = 'pending_out'
      pushToast('好友请求已发送，可先发 2 条消息')
    }
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

async function accept(user) {
  try {
    await api.acceptFriend(user.id)
    user.relation = 'friend'
    pushToast(`已添加 ${user.nickname} 为好友`)
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

function openChat(user) {
  router.push(`/m/friends/${user.id}`)
}

function openPost(post) {
  router.push(`/m/post/${post.id}`)
}
</script>

<template>
  <div class="search-page">
    <header class="search-head">
      <button class="back" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <div class="search-box">
        <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.2-3.2" /></svg>
        <input
          ref="inputRef"
          v-model="keyword"
          placeholder="搜索同学昵称、用户 ID 或帖子内容"
          @keyup.enter="doSearch"
        />
        <button v-if="keyword" class="clear" aria-label="清空" @click="clearKeyword">×</button>
      </div>
    </header>

    <p v-if="!keyword" class="hint">输入昵称、用户 ID 或帖子关键词开始搜索</p>
    <p v-else-if="loading" class="hint">搜索中…</p>
    <template v-else>
      <template v-if="users.length">
        <p class="sec-label">同学 · {{ users.length }}</p>
        <div class="list">
          <div v-for="user in users" :key="user.id" class="user-row">
            <Avatar :src="user.avatar" :name="user.nickname" :size="44" />
            <div class="u-main">
              <strong>{{ user.nickname }}</strong>
              <p>ID：{{ user.uid }} · {{ user.college || '未填写学院' }}</p>
            </div>
            <button v-if="user.relation === 'none'" class="act" @click="add(user)">加好友</button>
            <button v-else-if="user.relation === 'pending_in'" class="act" @click="accept(user)">接受</button>
            <button v-else-if="user.relation === 'friend'" class="act ghost" @click="openChat(user)">聊天</button>
            <span v-else class="state">已申请</span>
          </div>
        </div>
      </template>

      <template v-if="posts.length">
        <p class="sec-label">相关动态 · {{ posts.length }}</p>
        <div class="list">
          <button v-for="post in posts" :key="post.id" class="post-row" @click="openPost(post)">
            <div class="p-main">
              <p class="p-body">{{ post.body }}</p>
              <div class="p-meta">
                <span>{{ post.authorName }}</span>
                <span>{{ post.channel }}</span>
                <span>{{ timeText(post.createdAt) }}</span>
              </div>
            </div>
            <svg class="chev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
          </button>
        </div>
      </template>

      <p v-if="searched && !users.length && !posts.length" class="hint">
        没有找到相关内容，换个关键词试试
      </p>
    </template>
  </div>
</template>

<style scoped>
.search-page {
  padding: 0 0 24px;
}

.search-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px;
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-line);
}

.back {
  width: 34px;
  height: 34px;
  flex: none;
  border-radius: 50%;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
}

.back svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.search-box {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 40px;
  padding: 0 12px;
  border-radius: 12px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
}

.search-box svg {
  width: 17px;
  height: 17px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.search-box input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--c-ink);
  font-size: 13.5px;
}

.clear {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--c-line-strong);
  color: var(--c-ink-3);
  font-size: 13px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.hint {
  padding: 30px 20px;
  text-align: center;
  font-size: 12px;
  color: var(--c-ink-3);
}

.sec-label {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  margin: 16px 18px 8px;
}

.list {
  display: flex;
  flex-direction: column;
}

.user-row {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 11px 16px;
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-line);
}

.u-main {
  flex: 1;
  min-width: 0;
}

.u-main strong {
  font-size: 14.5px;
}

.u-main p {
  font-size: 11px;
  color: var(--c-ink-3);
  margin-top: 3px;
}

.act {
  flex: none;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 11.5px;
  font-weight: 700;
}

.act.ghost {
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.state {
  flex: none;
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.post-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background: var(--c-surface);
  border-bottom: 1px solid var(--c-line);
  text-align: left;
}

.p-main {
  flex: 1;
  min-width: 0;
}

.p-body {
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--c-ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.p-meta {
  display: flex;
  gap: 10px;
  margin-top: 5px;
  font-size: 10px;
  color: var(--c-ink-3);
}

.chev {
  width: 15px;
  height: 15px;
  flex: none;
  fill: none;
  stroke: var(--c-ink-3);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.5;
}
</style>