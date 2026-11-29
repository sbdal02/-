<script setup>
import { computed } from 'vue'
import { toggleLike, pushToast } from '../store'
import { api } from '../api'
import { relativeTime, nowTick } from '../time'

const props = defineProps({
  post: { type: Object, required: true }
})

const emit = defineEmits(['open'])

const timeLabel = computed(() => {
  nowTick.value
  return props.post.createdAt ? relativeTime(props.post.createdAt) : props.post.time || ''
})


const mediaClass = computed(() => {
  const count = props.post.images?.length || 0
  if (count === 1) return 'one'
  if (count === 2) return 'two'
  return 'many'
})

function handleLike(event) {
  event.stopPropagation()
  if (props.post.status !== 'published') return
  toggleLike(props.post)
}

async function handleSave(event) {
  event.stopPropagation()
  try {
    const res = await api.toggleFavorite(props.post.id)
    props.post.favorited = res.favorited
    pushToast(res.favorited ? '已收藏' : '已取消收藏')
  } catch (error) {
    pushToast(error.message || '请先登录', 'error')
  }
}

function handleShare(event) {
  event.stopPropagation()
  pushToast('分享链接已复制')
}

function isImageAvatar(value) {
  const v = String(value || '')
  return /^(https?:)?\/\//.test(v) || v.startsWith('/uploads')
}
</script>

<template>
  <article class="post" @click="emit('open', post)">
    <header class="post-head">
      <div class="avatar" :class="{ anon: post.anonymous }">
        <img v-if="isImageAvatar(post.avatar)" :src="post.avatar" alt="头像" />
        <template v-else>{{ post.avatar }}</template>
      </div>
      <div class="who">
        <div class="name-row">
          <span class="name">{{ post.anonymous ? (post.anonName || post.author) : post.author }}</span>
          <span v-if="post.authorRole === 'owner'" class="role-badge role-official"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.7 6.8 19.5l1-5.8-4.3-4.1 5.9-.8z" /></svg>官方</span>
          <span v-else-if="post.authorRole === 'admin'" class="role-badge role-admin"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5.6c0 4.3-2.9 7.6-7 9.4-4.1-1.8-7-5.1-7-9.4V6z" /></svg>管理员</span>
          <span v-if="post.anonymous" class="tag tag-anon">匿名</span>
          <span v-if="post.visibility === 'private'" class="tag tag-vis">私密</span>
          <span v-else-if="post.visibility === 'friends'" class="tag tag-vis">仅好友</span>
          <span v-if="post.mine" class="tag tag-mine">我发布的</span>
        </div>
        <div class="meta">
          <span class="tag tag-channel">{{ post.channelName }}</span>
          <span class="time">{{ timeLabel }}</span>
        </div>
      </div>
      <span v-if="post.status === 'pending'" class="status pending">审核中</span>
      <span v-else-if="post.status === 'removed'" class="status removed">已下架</span>
    </header>

    <p class="post-body">{{ post.body }}</p>

    <div v-if="post.tags?.length" class="hash-row">
      <span v-for="tag in post.tags" :key="tag" class="hash">#{{ tag }}</span>
    </div>

    <div v-if="post.images?.length" class="media" :class="mediaClass">
      <div v-for="(img, i) in post.images" :key="i" class="media-item">
        <img :src="img" class="media-img" alt="图片" loading="lazy" />
      </div>
    </div>

    <footer class="post-actions">
      <button class="act" :class="{ liked: post.liked }" @click="handleLike">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20.4S5.6 16.3 3.2 12.7C1.7 10.4 2.4 7 4.9 5.6c2-1.2 4.3-.6 5.8 1.1L12 8l1.3-1.3c1.5-1.7 3.8-2.3 5.8-1.1 2.5 1.4 3.2 4.8 1.7 7.1C18.4 16.3 12 20.4 12 20.4z" />
        </svg>
        <span>{{ post.likes }}</span>
      </button>
      <button class="act" @click.stop="emit('open', post)">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H7l-4 3v-4.2A8.5 8.5 0 1 1 21 11.5z" />
        </svg>
        <span>{{ post.commentCount || 0 }}</span>
      </button>
      <button class="act" :class="{ saved: post.favorited }" @click="handleSave">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1z" />
        </svg>
        <span>{{ post.favorited ? '已收藏' : '收藏' }}</span>
      </button>
      <button class="act" @click="handleShare">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="18" cy="5" r="2.4" />
          <circle cx="6" cy="12" r="2.4" />
          <circle cx="18" cy="19" r="2.4" />
          <path d="m8.2 10.9 7.6-4.6M8.2 13.1l7.6 4.6" />
        </svg>
        <span>分享</span>
      </button>
    </footer>
  </article>
</template>

<style scoped>
.post {
  background: var(--c-surface);
  border-radius: 20px;
  padding: 15px 16px 6px;
  margin-bottom: 12px;
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-card);
  transition: transform 0.2s var(--ease-out), box-shadow 0.2s var(--ease-out);
}

.post:active {
  transform: scale(0.995);
  box-shadow: var(--shadow-sm);
}

.post-head {
  display: flex;
  align-items: center;
  gap: 11px;
}

.avatar {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  box-shadow: inset 0 -6px 12px rgba(0, 0, 0, 0.08), 0 0 0 3px rgba(13, 148, 136, 0.08);
}

.avatar.anon {
  background: linear-gradient(145deg, rgba(124, 108, 240, 0.16), rgba(124, 108, 240, 0.22));
  color: #8b7ff5;
  box-shadow: none;
}

.avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
  display: block;
}

.who {
  flex: 1;
  min-width: 0;
}

.name-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.name {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tag {
  flex: none;
  font-size: 9.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 5px;
}

.tag-anon {
  background: rgba(124, 108, 240, 0.16);
  color: #8b7ff5;
}

.tag-mine {
  background: var(--c-primary-soft);
  color: var(--c-primary);
}

.meta {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 4px;
}

.tag-channel {
  background: var(--c-surface-2);
  color: var(--c-primary-deep);
}

.tag-vis {
  background: var(--c-surface-2);
  color: var(--c-ink-3);
}

.meta .time {
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.status {
  flex: none;
  font-size: 10px;
  font-weight: 700;
  padding: 4px 8px;
  border-radius: 7px;
}

.status.pending {
  background: var(--c-warm-soft);
  color: #f59e0b;
}

.status.removed {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.post-body {
  margin: 11px 0 8px;
  font-size: 14.5px;
  line-height: 1.68;
  color: var(--c-ink-2);
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.hash-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 9px;
}

.hash {
  font-size: 11.5px;
  font-weight: 700;
  color: #0ea5e9;
  background: var(--c-sky-soft);
  padding: 3px 8px;
  border-radius: 6px;
}

.media {
  display: grid;
  gap: 5px;
  margin-bottom: 6px;
}

.media.one {
  grid-template-columns: 1fr;
}

.media.two {
  grid-template-columns: 1fr 1fr;
}

.media.many {
  grid-template-columns: repeat(3, 1fr);
}

.media-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 13px;
}

.media-item {
  border-radius: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.media.one .media-item {
  height: 158px;
}

.media.two .media-item {
  height: 108px;
}

.media.many .media-item {
  height: 84px;
}

.media-item span {
  font-size: 34px;
  filter: drop-shadow(0 6px 10px rgba(16, 48, 47, 0.16));
}

.media.many .media-item span {
  font-size: 26px;
}

.media-item {
  background: var(--c-surface-2);
}

.post-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px 0 6px;
  border-top: 1px solid var(--c-line);
  margin-top: 4px;
}

.act {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  border-radius: 10px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--c-ink-3);
  transition: background 0.16s ease, color 0.16s ease;
}

.act:active {
  background: var(--c-surface-2);
}

.act svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.act.liked {
  color: #f43f5e;
}

.act.liked svg {
  fill: #f43f5e;
  stroke: #f43f5e;
}

.act.saved {
  color: var(--c-primary-deep);
}

.act.saved svg {
  fill: rgba(13, 148, 136, 0.18);
}
</style>