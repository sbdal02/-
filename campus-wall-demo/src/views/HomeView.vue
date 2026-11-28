<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PostCard from '../components/PostCard.vue'
import aiBotUrl from '../assets/ai-bot.png'
import { currentUser, state, loadPosts } from '../store'

const router = useRouter()
const activeTab = ref('recommend')
const scope = ref('campus')

const tabs = [
  { key: 'recommend', label: '推荐' },
  { key: 'treehole', label: '树洞' },
  { key: 'market', label: '二手' }
]

const feed = computed(() => {
  let list = state.posts.filter((p) => p.status !== 'removed')
  if (activeTab.value === 'treehole') {
    list = list.filter((p) => p.channel === 'treehole')
  }
  return list
})

function selectTab(key) {
  if (key === 'market') {
    router.push('/m/market')
    return
  }
  activeTab.value = key
}

function openPost(post) {
  router.push(`/m/post/${post.id}`)
}

function goNotices() {
  router.push('/m/notices')
}

onMounted(() => {
  loadPosts().catch(() => {})
})

function openSearch() {
  router.push('/m/search')
}
</script>

<template>
  <div class="home">
    <header class="top">
      <div class="top-left">
        <button class="ai-entry" aria-label="小墙AI" @click="router.push('/m/agent')">
          <span class="ai-bot"><img :src="aiBotUrl" alt="小墙AI" /></span>
          <span class="ai-name">小墙AI</span>
        </button>
      </div>
      <div class="top-title">
        <strong>吐职院校园墙</strong>
        <span>{{ currentUser.school }}</span>
      </div>
      <div class="tools">
        <button class="icon-btn" aria-label="搜索" @click="openSearch">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.2-3.2" /></svg>
        </button>
        <button class="icon-btn" aria-label="消息中心" @click="goNotices">
          <svg viewBox="0 0 24 24"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 21a2 2 0 0 1-3.4 0" /></svg>
          <i v-if="state.unread" class="dot"></i>
        </button>
      </div>
    </header>

    <div class="main-tabs">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        class="main-tab"
        :class="{ on: activeTab === tab.key }"
        @click="selectTab(tab.key)"
      >
        {{ tab.label }}
      </button>
    </div>

    <div class="filter-row">
      <button class="filter" :class="{ on: scope === 'campus' }" @click="scope = 'campus'">本校</button>
      <button class="filter" :class="{ on: scope === 'all' }" @click="scope = 'all'">全部</button>
    </div>

    <div class="feed">
      <PostCard v-for="post in feed" :key="post.id" :post="post" @open="openPost" />
      <p v-if="!feed.length" class="empty">这个频道还没有内容<br />去发布第一条吧</p>
    </div>
  </div>
</template>

<style scoped>
.home {
  padding-bottom: 8px;
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px 12px;
  position: sticky;
  top: 0;
  z-index: 10;
  background: linear-gradient(180deg, var(--c-bg) 70%, transparent);
}

.identity {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mark {
  width: 36px;
  height: 36px;
  border-radius: 11px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 17px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 14px rgba(14, 165, 164, 0.24);
}

.school {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.school strong {
  font-size: 14.5px;
  letter-spacing: -0.01em;
}

.school span {
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.tools {
  display: flex;
  gap: 4px;
}

.icon-btn {
  position: relative;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: var(--c-glass-strong);
  border: 1px solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--c-ink-2);
}

.icon-btn svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.dot {
  position: absolute;
  top: 7px;
  right: 8px;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #f43f5e;
  border: 1.5px solid #fff;
}

.brief {
  margin: 4px 16px 0;
  padding: 16px 16px 15px;
  border-radius: 20px;
  background: linear-gradient(120deg, var(--c-primary-deep) 0%, var(--c-accent-2) 58%, var(--c-accent-3) 100%);
  color: #eafaf7;
  display: flex;
  align-items: center;
  justify-content: space-between;
  overflow: hidden;
  position: relative;
  box-shadow: 0 14px 28px rgba(11, 127, 126, 0.22);
}

.brief-copy {
  position: relative;
  z-index: 1;
}

.brief-tag {
  display: inline-block;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.12em;
  padding: 3px 7px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.18);
  margin-bottom: 8px;
}

.brief h3 {
  font-size: 17px;
  letter-spacing: -0.02em;
  margin-bottom: 5px;
}

.brief p {
  font-size: 11px;
  color: rgba(234, 250, 247, 0.72);
}

.brief-art {
  position: relative;
  width: 68px;
  height: 68px;
  flex: none;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
}

.brief-art span {
  font-size: 30px;
  filter: drop-shadow(0 8px 14px rgba(0, 0, 0, 0.2));
}

.brief-art i {
  position: absolute;
  width: 26px;
  height: 26px;
  right: -8px;
  top: -8px;
  border-radius: 50%;
  background: rgba(251, 191, 36, 0.85);
  filter: blur(0.5px);
}

.tabs {
  display: flex;
  gap: 22px;
  padding: 18px 18px 6px;
}

.tab {
  position: relative;
  padding: 2px 0 7px;
  font-size: 14px;
  font-weight: 500;
  color: var(--c-ink-3);
  transition: color 0.18s ease;
}

.tab.active {
  color: var(--c-ink);
  font-weight: 700;
}

.tab.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 16px;
  height: 3px;
  border-radius: 2px;
  background: var(--c-primary);
}

.chips {
  display: flex;
  gap: 8px;
  padding: 6px 18px 12px;
  overflow-x: auto;
}

.chip-icon {
  font-size: 11px;
  opacity: 0.8;
}

.quick {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 16px 0;
  padding: 13px 15px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}
.quick-icon {
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 13px;
  background: linear-gradient(145deg, rgba(245, 158, 11, 0.16), rgba(245, 158, 11, 0.22));
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}
.quick strong { font-size: 14px; }
.quick p { font-size: 11px; color: var(--c-ink-3); margin-top: 2px; }
.quick span { margin-left: auto; font-size: 20px; color: var(--c-ink-3); }

.feed {
  padding: 0 12px;
}
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 14px 16px 10px;
  position: sticky;
  top: 0;
  z-index: 10;
  background: linear-gradient(180deg, var(--c-bg) 78%, transparent);
}
.top-left { flex: none; display: flex; }
.top-title { flex: 1; min-width: 0; text-align: center; display: flex; flex-direction: column; gap: 2px; }
.top-title strong { font-size: 16.5px; letter-spacing: -0.02em; font-weight: 800; white-space: nowrap; }
.top-title span { font-size: 10px; color: var(--c-ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tools { flex: none; display: flex; justify-content: flex-end; gap: 4px; }
.main-tabs { display: flex; gap: 22px; padding: 6px 18px 8px; }
.main-tab { position: relative; padding: 4px 0 8px; font-size: 15px; font-weight: 600; color: var(--c-ink-3); transition: color 0.18s var(--ease-out); }
.main-tab.on { color: var(--c-ink); font-weight: 800; }
.main-tab.on::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  transform: translateX(-50%);
  width: 18px;
  height: 3px;
  border-radius: 2px;
  background: var(--c-primary);
}
.filter-row { display: flex; gap: 8px; padding: 0 18px 10px; }
.filter {
  height: 26px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  font-size: 11px;
  color: var(--c-ink-2);
}
.filter.on {
  background: var(--c-primary);
  border-color: var(--c-primary);
  color: #fff;
  font-weight: 700;
}

.ai-entry {
  position: relative;
  flex: none;
  white-space: nowrap;
  height: 38px;
  padding: 3px 14px 3px 4px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary-deep), var(--c-primary) 45%, var(--c-accent-2) 75%, var(--c-accent-3));
  border: 1px solid rgba(255, 255, 255, 0.55);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.55),
    inset 0 -1px 0 rgba(255, 255, 255, 0.12),
    0 6px 18px rgba(14, 165, 164, 0.32);
  overflow: hidden;
  transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.18s ease;
}

.ai-entry::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.42) 0%, rgba(255, 255, 255, 0.08) 42%, rgba(255, 255, 255, 0.02) 60%, rgba(255, 255, 255, 0.18) 100%);
  pointer-events: none;
}

.ai-entry:active {
  transform: scale(0.95);
}

.ai-bot {
  position: relative;
  z-index: 1;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: inset 0 1px 3px rgba(255, 255, 255, 0.5), 0 2px 6px rgba(8, 40, 38, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.ai-bot img {
  width: 26px;
  height: 26px;
  object-fit: contain;
  display: block;
  filter: drop-shadow(0 1px 2px rgba(6, 30, 30, 0.35));
}

.ai-entry .ai-name {
  position: relative;
  z-index: 1;
  white-space: nowrap;
  line-height: 1;
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.03em;
  color: #fff;
  text-shadow: 0 1px 2px rgba(6, 30, 30, 0.35);
}

@media (max-width: 380px) {
  .top {
    padding: 12px 12px 10px;
  }

  .top-title strong {
    font-size: 15px;
  }

  .ai-entry {
    height: 34px;
    padding: 2px 10px 2px 3px;
    gap: 5px;
  }

  .ai-bot {
    width: 27px;
    height: 27px;
  }

  .ai-bot img {
    width: 23px;
    height: 23px;
  }

  .ai-entry .ai-name {
    font-size: 11.5px;
  }
}
</style>