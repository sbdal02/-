<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import PostCard from '../components/PostCard.vue'
import { state, loadPosts } from '../store'

const router = useRouter()
const active = ref('treehole')

const catalog = [
  { key: 'treehole', name: '树洞', icon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', desc: '匿名表达，被温柔接住', tone: 'a' },
  { key: 'study', name: '学习互助', icon: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 16a2 2 0 0 1 2-2h13', desc: '资料、答疑、组队复习', tone: 'b' },
  { key: 'lost', name: '失物招领', icon: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.35-4.35', desc: '让丢失的东西回家', tone: 'c' },
  { key: 'activity', name: '活动搭子', icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75', desc: '社团、运动、周末搭子', tone: 'd' }
]

const list = computed(() => state.posts.filter((p) => p.channel === active.value && p.status !== 'removed'))
const current = computed(() => catalog.find((c) => c.key === active.value))
const countOf = (key) => state.posts.filter((p) => p.channel === key).length

onMounted(() => {
  loadPosts().catch(() => {})
})

function openPost(post) {
  router.push(`/m/post/${post.id}`)
}
</script>

<template>
  <div class="channels">
    <header class="head">
      <p class="kicker">CHANNELS</p>
      <h2>校园频道</h2>
      <p class="sub">把信息放进正确的抽屉里，更容易被看见。</p>
    </header>

    <div class="grid">
      <button
        v-for="item in catalog"
        :key="item.key"
        class="channel-card"
        :class="[item.tone, { on: active === item.key }]"
        @click="active = item.key"
      >
        <span class="ch-icon"><svg viewBox="0 0 24 24"><path :d="item.icon" /></svg></span>
        <strong>{{ item.name }}</strong>
        <p>{{ item.desc }}</p>
        <em>{{ countOf(item.key) }} 条内容</em>
      </button>
    </div>

    <div class="section-head">
      <h3>{{ current.name }}</h3>
      <span>{{ list.length }} 条</span>
    </div>

    <div class="list">
      <PostCard v-for="post in list" :key="post.id" :post="post" @open="openPost" />
      <p v-if="!list.length" class="empty">这个频道还没有内容<br />去发布第一条吧</p>
    </div>
  </div>
</template>

<style scoped>
.channels {
  padding: 22px 16px 8px;
}

.head {
  padding: 0 2px 18px;
}

.kicker {
  font-size: 10px;
  letter-spacing: 0.22em;
  color: var(--c-primary-deep);
  font-weight: 700;
  margin-bottom: 8px;
}

.head h2 {
  font-size: 25px;
  letter-spacing: -0.03em;
  margin-bottom: 6px;
}

.sub {
  font-size: 12px;
  color: var(--c-ink-3);
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 22px;
}

.channel-card {
  position: relative;
  text-align: left;
  padding: 13px 13px 12px;
  border-radius: 17px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  overflow: hidden;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}

.channel-card:active {
  transform: scale(0.98);
}

.channel-card.on {
  border-color: var(--c-primary);
  box-shadow: 0 8px 20px rgba(14, 165, 164, 0.14);
}

.channel-card::after {
  content: '';
  position: absolute;
  width: 74px;
  height: 74px;
  right: -26px;
  top: -26px;
  border-radius: 50%;
  opacity: 0.5;
}

.channel-card.a::after {
  background: radial-gradient(circle, rgba(124, 108, 240, 0.22), transparent 70%);
}

.channel-card.b::after {
  background: radial-gradient(circle, rgba(20, 184, 166, 0.18), transparent 70%);
}

.channel-card.c::after {
  background: radial-gradient(circle, rgba(56, 189, 248, 0.16), transparent 70%);
}

.channel-card.d::after {
  background: radial-gradient(circle, rgba(245, 158, 11, 0.16), transparent 70%);
}

.ch-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  margin-bottom: 9px;
}

.ch-icon svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.a .ch-icon {
  background: rgba(124, 108, 240, 0.16);
  color: #8b7ff5;
}

.b .ch-icon {
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.c .ch-icon {
  background: var(--c-sky-soft);
  color: #0ea5e9;
}

.d .ch-icon {
  background: var(--c-warm-soft);
  color: #f59e0b;
}

.channel-card strong {
  display: block;
  font-size: 13.5px;
  margin-bottom: 4px;
}

.channel-card p {
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--c-ink-3);
  min-height: 31px;
}

.channel-card em {
  display: block;
  font-style: normal;
  font-size: 10px;
  font-weight: 600;
  color: var(--c-ink-3);
  margin-top: 7px;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 0 2px 10px;
}

.section-head h3 {
  font-size: 16px;
  letter-spacing: -0.01em;
}

.section-head span {
  font-size: 11px;
  color: var(--c-ink-3);
}

.list {
  padding: 0;
}
</style>