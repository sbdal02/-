import {
  readFileSync,
  writeFileSync,
  existsSync,
  renameSync,
  mkdirSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const dataDir = join(__dirname, 'data')
const dbPath = join(dataDir, 'db.json')
const lostSeedPath = join(dataDir, 'lost-items.json')

export const ADMIN_EMAIL = '2762992512@qq.com'

function buildSeed() {
  const lost = existsSync(lostSeedPath)
    ? JSON.parse(readFileSync(lostSeedPath, 'utf-8'))
    : []
  return {
    users: [],
    posts: [],
    lostItems: lost.map((item, index) => ({
      id: index + 1,
      title: item.title,
      item: item.item,
      description: item.description,
      location: item.location,
      timeDesc: item.timeDesc,
      contact: item.contact,
      feature: item.feature,
      userId: null,
      createdAt: Date.now()
    })),
    marketItems: [],
    comments: [],
    favorites: [],
    messages: [],
    agentMessages: [],
    friendships: [],
    friendMessages: [],
    blocks: [],
    reports: [],
    chatPrefs: [],
    chatClears: [],
    auditLogs: [],
    feedback: [],
    agentConversations: [],
    systemMessages: [],
    interactions: [],
    verifyCodes: {},
    sessions: {},
    counters: {
      user: 0,
      post: 0,
      lost: lost.length,
      market: 0,
      comment: 0,
      message: 0,
      agent: 0,
      friend: 0,
      friendMsg: 0,
      sysMsg: 0,
      interaction: 0
    }
  }
}

let cache = null

export function loadDb() {
  if (cache) return cache
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true })
  if (!existsSync(dbPath)) {
    cache = buildSeed()
    persist()
  } else {
    cache = JSON.parse(readFileSync(dbPath, 'utf-8'))
    cache.favorites = cache.favorites || []
    cache.friendships = cache.friendships || []
    cache.friendMessages = cache.friendMessages || []
    cache.blocks = cache.blocks || []
    cache.reports = cache.reports || []
    cache.chatPrefs = cache.chatPrefs || []
    cache.chatClears = cache.chatClears || []
    cache.auditLogs = cache.auditLogs || []
    cache.feedback = cache.feedback || []
    cache.agentConversations = cache.agentConversations || []
    cache.systemMessages = cache.systemMessages || []
    cache.interactions = cache.interactions || []
    cache.counters = cache.counters || {}
    cache.counters.agentConv = cache.counters.agentConv || 0
    cache.counters.friend = cache.counters.friend || 0
    cache.counters.friendMsg = cache.counters.friendMsg || 0
    cache.counters.sysMsg = cache.counters.sysMsg || 0
    cache.counters.interaction = cache.counters.interaction || 0
    cache.counters.feedback = cache.counters.feedback || 0
  }
  return cache
}

function persist() {
  const tmp = `${dbPath}.tmp`
  writeFileSync(tmp, JSON.stringify(cache, null, 2))
  renameSync(tmp, dbPath)
}

export function saveDb() {
  loadDb()
  persist()
}

export function nextId(key) {
  const db = loadDb()
  db.counters[key] = (db.counters[key] || 0) + 1
  return db.counters[key]
}

export function update(mutator) {
  const db = loadDb()
  const result = mutator(db)
  persist()
  return result
}

export function isOwner(user) {
  return Boolean(user && user.email === ADMIN_EMAIL)
}

export function isAdmin(user) {
  return Boolean(user && (user.email === ADMIN_EMAIL || user.role === 'admin'))
}

export function generateUid(db) {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  let uid = ''
  do {
    uid = ''
    for (let i = 0; i < 8; i += 1) {
      uid += chars[Math.floor(Math.random() * chars.length)]
    }
  } while (db.users.some((u) => u.uid === uid))
  return uid
}

export function publicUser(user) {
  if (!user) return null
  return {
    id: user.id,
    uid: user.uid || '',
    email: user.email,
    nickname: user.nickname,
    avatar: user.avatar || user.nickname?.slice(0, 1) || '同',
    school: user.school || '吐鲁番 · 校园版',
    college: user.college || '',
    major: user.major || '',
    grade: user.grade || '',
    className: user.className || '',
    studentNo: user.studentNo || '',
    role: isOwner(user) ? 'owner' : user.role === 'admin' ? 'admin' : 'user',
    isAdmin: isAdmin(user),
    profileCompleted: Boolean(user.studentNo && user.college && user.major),
    createdAt: user.createdAt
  }
}