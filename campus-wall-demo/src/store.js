import { reactive } from 'vue'
import { api, getToken, setToken } from './api'
import { relativeTime } from './time'

const CHANNEL_NAMES = { treehole: '树洞', study: '学习互助', lost: '失物招领', activity: '活动' }

export const currentUser = reactive({
  id: 0,
  name: '',
  avatar: '同',
  email: '',
  school: '吐鲁番 · 校园版',
  schoolShort: '火洲',
  college: '',
  major: '',
  grade: '',
  studentNo: '',
  isAdmin: false,
  profileCompleted: false,
  verified: false
})

export const auth = reactive({
  token: getToken(),
  ready: false
})

function applyUser(user) {
  if (!user) return
  Object.assign(currentUser, {
    id: user.id,
    uid: user.uid || '',
    name: user.nickname,
    avatar: user.avatar,
    email: user.email,
    school: user.school || currentUser.school,
    college: user.college || '',
    major: user.major || '',
    grade: user.grade || '',
    className: user.className || '',
    studentNo: user.studentNo || '',
    role: user.role || (user.isAdmin ? 'admin' : 'user'),
    isAdmin: Boolean(user.isAdmin),
    profileCompleted: Boolean(user.profileCompleted),
    verified: true
  })
}

export async function saveProfile(payload) {
  const { user } = await api.updateProfile(payload)
  applyUser(user)
  return user
}

export async function restoreSession() {
  if (!auth.token) {
    auth.ready = true
    return null
  }
  try {
    const { user } = await api.me()
    if (user) {
      applyUser(user)
      auth.ready = true
      return user
    }
    setToken('')
    auth.token = ''
  } catch {
    setToken('')
    auth.token = ''
  }
  auth.ready = true
  return null
}

export async function loginWithEmail(email, password) {
  const { token, user } = await api.login({ email, password })
  setToken(token)
  auth.token = token
  applyUser(user)
  return user
}

export async function loginWithCode(email, code) {
  const { token, user } = await api.loginByCode({ email, code })
  setToken(token)
  auth.token = token
  applyUser(user)
  return user
}

export async function registerWithEmail(payload) {
  const { token, user } = await api.register(payload)
  setToken(token)
  auth.token = token
  applyUser(user)
  return user
}

export async function logoutSession() {
  try {
    await api.logout()
  } catch {
    /* 忽略网络错误 */
  }
  setToken('')
  auth.token = ''
}

export async function loadPosts(params = {}) {
  const { posts } = await api.posts(params)
  const mapped = posts.map((p) => ({
    id: p.id,
    author: p.authorName,
    avatar: p.authorAvatar,
    authorRole: p.authorRole || '',
    anonymous: Boolean(p.anonymous),
    anonName: p.anonymous ? '匿名同学' : '',
    channel: p.channel,
    visibility: p.visibility || 'public',
    channelName: CHANNEL_NAMES[p.channel] || p.channel || '校园',
    body: p.body,
    images: p.images || [],
    time: relativeTime(p.createdAt),
    createdAt: p.createdAt,
    likes: p.likeCount,
    liked: p.liked,
    favorited: Boolean(p.favorited),
    comments: [],
    status: 'published',
    risk: 'low'
  }))
  if (mapped.length) state.posts = mapped
  return mapped
}

export const channels = [
  { key: 'all', name: '全部', icon: '◎' },
  { key: 'treehole', name: '树洞', icon: '☾' },
  { key: 'study', name: '学习', icon: '✎' },
  { key: 'lost', name: '失物', icon: '⌕' },
  { key: 'activity', name: '活动', icon: '✦' }
]

export const state = reactive({
  posts: [],
  toasts: [],
  unread: 0
})

let toastId = 0

export function pushToast(message, type = 'success') {
  const id = ++toastId
  state.toasts.push({ id, message, type })
  window.setTimeout(() => {
    const index = state.toasts.findIndex((t) => t.id === id)
    if (index > -1) state.toasts.splice(index, 1)
  }, 2400)
}

export async function refreshUnread() {
  if (!getToken()) {
    state.unread = 0
    return
  }
  try {
    const [chatRes, marketRes, sysRes, interRes] = await Promise.all([
      api.chats(),
      api.messages(),
      api.systemMessages(),
      api.interactions()
    ])
    const chatUnread = (chatRes.chats || []).reduce((sum, c) => sum + (c.muted ? 0 : c.unread || 0), 0)
    const marketUnread = (marketRes.messages || []).filter((m) => !m.read).length
    const noticeUnread = sysRes.unread || 0
    const interactionUnread = interRes.unread || 0
    state.unread = chatUnread + marketUnread + noticeUnread + interactionUnread
  } catch {
    /* 忽略网络异常 */
  }
}

export function toggleLike(post) {
  post.liked = !post.liked
  post.likes += post.liked ? 1 : -1
  if (auth.token) api.likePost(post.id).catch(() => {})
}

export async function publishPostAsync(payload) {
  const { post } = await api.createPost({
    channel: payload.channel,
    body: payload.body,
    anonymous: Boolean(payload.anonymous),
    tags: payload.tags || [],
    images: payload.images || []
  })
  const mapped = {
    id: post.id,
    author: post.authorName,
    avatar: post.authorAvatar,
    authorRole: post.authorRole || '',
    anonymous: Boolean(post.anonymous),
    anonName: post.anonymous ? '匿名同学' : '',
    channel: post.channel,
    visibility: post.visibility || 'public',
    channelName: CHANNEL_NAMES[post.channel] || post.channel || '校园',
    body: post.body,
    images: post.images || [],
    time: relativeTime(post.createdAt || Date.now()),
    createdAt: post.createdAt || Date.now(),
    likes: 0,
    liked: false,
    comments: [],
    commentCount: 0,
    status: 'published',
    risk: 'low',
    mine: true
  }
  state.posts.unshift(mapped)
  return mapped
}