import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadDb, saveDb, nextId, publicUser, isAdmin, isOwner } from './db.js'
import {
  register,
  login,
  loginByCode,
  logout,
  getUserByToken,
  tokenFromRequest,
  requestCode,
  resetPassword,
  updateProfile,
  changePassword,
  listDevices,
  setDeviceTrust,
  removeDevice,
  blockDevice,
  unblockDevice,
  removeOtherDevices
} from './auth.js'
import { textToSpeech, speechToText } from './voice.js'
import { audit, AUDIT_ACTIONS } from './audit.js'
import { callDeepSeek } from './llm.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const uploadsDir = join(__dirname, 'uploads')

function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch {
        reject(new Error('请求数据格式不正确'))
      }
    })
    req.on('error', reject)
  })
}

function currentUser(req) {
  return getUserByToken(tokenFromRequest(req))
}

function requireUser(req) {
  const user = currentUser(req)
  if (!user) {
    const error = new Error('请先登录')
    error.status = 401
    throw error
  }
  return user
}

function requireAdmin(req) {
  const user = requireUser(req)
  if (!isAdmin(user)) {
    const error = new Error('无管理员权限')
    error.status = 403
    throw error
  }
  return user
}

function requireOwner(req) {
  const user = requireUser(req)
  if (!isOwner(user)) {
    const error = new Error('仅官方账号可设置管理员')
    error.status = 403
    throw error
  }
  return user
}

function sanitizeText(value, maxLen = 500) {
  return String(value || '')
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .slice(0, maxLen)
}

const commentRate = new Map()
const composeRate = new Map()

function checkCommentRate(userId) {
  const now = Date.now()
  const last = commentRate.get(userId) || 0
  if (now - last < 3000) {
    throw Object.assign(new Error('评论太频繁，请稍后再试'), { status: 429 })
  }
  commentRate.set(userId, now)
}

function addInteraction(db, { userId, actorId, actorName, actorAvatar = '', type, postId = null, friendId = null, text = '' }) {
  if (!userId || userId < 0 || userId === actorId) return
  db.interactions = db.interactions || []
  const now = Date.now()
  const recent = db.interactions.find(
    (i) =>
      i.userId === userId &&
      i.actorId === actorId &&
      i.type === type &&
      i.postId === postId &&
      now - i.createdAt < 60000
  )
  if (recent) return
  db.interactions.push({
    id: nextId('interaction'),
    userId,
    actorId,
    actorName,
    actorAvatar,
    type,
    postId,
    friendId,
    text,
    read: false,
    createdAt: now
  })
}

function notifyUser(db, userId, type, title, body) {
  if (!userId || userId < 0) return
  db.systemMessages = db.systemMessages || []
  db.systemMessages.push({
    id: nextId('sysMsg'),
    userId,
    type,
    title,
    body,
    read: false,
    createdAt: Date.now()
  })
}

function parseMentionIds(list) {
  if (!Array.isArray(list)) return []
  const ids = list
    .map((v) => (v === 'ai' ? 'ai' : Number(v)))
    .filter((v) => v === 'ai' || (Number.isFinite(v) && v > 0))
  return [...new Set(ids)].slice(0, 10)
}

function canViewPost(post, viewerId, db) {
  const visibility = post.visibility || 'public'
  if (visibility === 'public') return true
  if (!viewerId) return false
  if (post.userId === viewerId) return true
  if (visibility === 'private') return false
  if (visibility === 'friends') {
    return db.friendships.some(
      (f) => f.userId === post.userId && f.friendId === viewerId && (f.status || 'accepted') === 'accepted'
    )
  }
  return true
}

function notifyMentions(db, fromUser, mentionIds, scene, post) {
  const ids = (mentionIds || []).filter((v) => v !== 'ai')
  ids.forEach((uid) => {
    if (uid === fromUser.id) return
    const target = db.users.find((u) => u.id === uid)
    if (!target) return
    notifyUser(
      db,
      uid,
      'mention',
      `${fromUser.nickname} 在${scene}中提到了你`,
      `帖子：${String(post.body || '').slice(0, 40)}${String(post.body || '').length > 40 ? '…' : ''}`
    )
    addInteraction(db, {
      userId: uid,
      actorId: fromUser.id,
      actorName: fromUser.nickname,
      actorAvatar: fromUser.avatar || '',
      type: 'mention',
      postId: post.id,
      text: `在${scene}中提到了你`
    })
  })
}

function aiCommentRecord(postId, text, parentId = null, replyToName = '') {
  return {
    id: nextId('comment'),
    postId,
    userId: -1,
    authorName: '小墙AI',
    authorAvatar: '✦',
    anonymous: false,
    ai: true,
    parentId,
    replyToName,
    images: [],
    mentions: [],
    body: sanitizeText(text, 200),
    createdAt: Date.now()
  }
}

async function generateAiComment(post) {
  const reply = await callDeepSeek([
    {
      role: 'system',
      content: '你是火洲校园墙的 AI 助手「小墙AI」。请用 1-2 句友善自然的话评论下面这条校园动态，像同学间的回应，不超过 60 字。只输出评论内容。'
    },
    { role: 'user', content: `动态内容：${String(post.body || '').slice(0, 500)}` }
  ])
  const db = loadDb()
  db.comments.push(aiCommentRecord(post.id, reply))
  addInteraction(db, {
    userId: post.userId,
    actorId: -1,
    actorName: '小墙AI',
    actorAvatar: '✦',
    type: 'ai',
    postId: post.id,
    text: `小墙AI 评论了你的动态：${String(reply).slice(0, 30)}`
  })
  saveDb()
}

async function generateAiReply(comment, post) {
  const reply = await callDeepSeek([
    {
      role: 'system',
      content: '你是火洲校园墙的 AI 助手「小墙AI」。请用 1-2 句友善自然的话回复这条评论，不超过 60 字。只输出回复内容。'
    },
    {
      role: 'user',
      content: `帖子：${String(post.body || '').slice(0, 200)}\n评论：${String(comment.body || '').slice(0, 200)}`
    }
  ])
  const db = loadDb()
  db.comments.push(aiCommentRecord(comment.postId, reply, comment.parentId || comment.id, comment.authorName))
  addInteraction(db, {
    userId: comment.userId,
    actorId: -1,
    actorName: '小墙AI',
    actorAvatar: '✦',
    type: 'ai',
    postId: comment.postId,
    text: `小墙AI 回复了你的评论：${String(reply).slice(0, 30)}`
  })
  saveDb()
}

function collectCommentIds(db, rootId) {
  const ids = new Set([String(rootId)])

  let changed = true
  while (changed) {
    changed = false
    for (const c of db.comments) {
      if (c.parentId && ids.has(String(c.parentId)) && !ids.has(String(c.id))) {
        ids.add(String(c.id))
        changed = true
      }
    }
  }
  return ids
}

function aiLangInstruction(lang) {
  const names = {
    'zh-TW': '繁體中文',
    en: 'English',
    ja: '日本語',
    ko: '한국어',
    de: 'Deutsch',
    fr: 'Français',
    es: 'Español',
    ru: 'Русский',
    ar: 'العربية',
    kk: 'Қазақ тілі',
    th: 'ภาษาไทย',
    vi: 'Tiếng Việt',
    id: 'Bahasa Indonesia',
    bo: 'བོད་ཡིག',
    ug: 'ئۇيغۇرچە',
    mn: 'Монгол хэл',
    za: 'Vahcuengh',
    ii: 'ꆈꌠꉙ'
  }
  const name = names[lang]
  if (!name) return ''
  return `请始终使用${name}输出，不要混用其他语言，专有名词可保留原文，品牌名「火洲校园墙」请保留原样。`
}

function chatPreview(last) {
  if (!last) return ''
  if (last.body) return last.body
  if (last.images && last.images.length) return '[图片]'
  if (last.file) return `[文件] ${last.file.name || ''}`
  if (last.sharedPostId) return '[帖子]'
  return ''
}

function roleOf(user) {
  if (!user) return ''
  if (isOwner(user)) return 'owner'
  return user.role === 'admin' ? 'admin' : ''
}

function decoratePost(post, db, viewerId) {
  const author = db.users.find((u) => u.id === post.userId)
  const anonymous = Boolean(post.anonymous)
  const isSelf = Boolean(viewerId && post.userId === viewerId)
  return {
    id: post.id,
    channel: post.channel || '闲聊',
    tags: post.tags || [],
    title: post.title || '',
    body: post.body || '',
    images: post.images || [],
    anonymous,
    visibility: post.visibility || 'public',
    mentions: post.mentions || [],
    authorName: anonymous ? '匿名同学' : author?.nickname || post.authorName || '同学',
    authorAvatar: anonymous ? '匿' : author?.avatar || '同',
    authorRole: anonymous ? '' : roleOf(author),
    authorId: anonymous && !isSelf ? null : post.userId,
    likeCount: (post.likes || []).length,
    liked: viewerId ? (post.likes || []).includes(viewerId) : false,
    favorited: viewerId
      ? (db.favorites || []).some((f) => f.userId === viewerId && f.postId === post.id)
      : false,
    commentCount: db.comments.filter((c) => c.postId === post.id).length,
    createdAt: post.createdAt,
    updatedAt: post.updatedAt || post.createdAt
  }
}

function decorateMarket(item, db) {
  const seller = db.users.find((u) => u.id === item.userId)
  return {
    ...item,
    sellerName: seller?.nickname || item.sellerName || '同学',
    sellerAvatar: seller?.avatar || '同',
    sellerId: item.userId
  }
}

export async function handleApi(req, res) {
  const url = new URL(req.url, 'http://localhost')
  const path = url.pathname
  const method = req.method
  if (!path.startsWith('/api/')) return false

  try {
    const parts = path.split('/').filter(Boolean)
    const body = method === 'POST' || method === 'PUT' || method === 'DELETE' || method === 'PATCH' ? await readBody(req) : {}

    if (path === '/api/auth/register' && method === 'POST') {
      const result = await register(body)
      const db = loadDb()
      const created = db.users.find((u) => result.user && u.id === result.user.id)
      audit(db, req, created, 'register', `昵称：${created ? created.nickname : ''}`)
      saveDb()
      json(res, result)
      return true
    }

    if (path === '/api/auth/login' && method === 'POST') {
      const result = await login(body)
      const db = loadDb()
      const user = db.users.find((u) => result.user && u.id === result.user.id)
      audit(db, req, user, 'login', '登录成功')
      saveDb()
      json(res, result)
      return true
    }

    if (path === '/api/auth/login-code' && method === 'POST') {
      const result = await loginByCode(body)
      const db = loadDb()
      const user = db.users.find((u) => result.user && u.id === result.user.id)
      audit(db, req, user, 'login', '验证码登录成功')
      saveDb()
      json(res, result)
      return true
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      const db = loadDb()
      const user = getUserByToken(tokenFromRequest(req))
      audit(db, req, user, 'logout', '退出登录')
      logout(tokenFromRequest(req))
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/me/devices' && method === 'GET') {
      const user = requireUser(req)
      json(res, listDevices(user, tokenFromRequest(req)))
      return true
    }

    if (path === '/api/me/devices/logout-others' && method === 'POST') {
      const user = requireUser(req)
      json(res, removeOtherDevices(user, tokenFromRequest(req)))
      return true
    }

    if (path === '/api/me/devices/unblock' && method === 'POST') {
      const user = requireUser(req)
      json(res, unblockDevice(user, body.id, tokenFromRequest(req)))
      return true
    }

    if (parts[1] === 'me' && parts[2] === 'devices' && parts[3] && parts[4] === 'trust' && method === 'PUT') {
      const user = requireUser(req)
      json(res, setDeviceTrust(user, parts[3], body.trusted, tokenFromRequest(req)))
      return true
    }

    if (parts[1] === 'me' && parts[2] === 'devices' && parts[3] && parts[4] === 'block' && method === 'POST') {
      const user = requireUser(req)
      json(res, blockDevice(user, parts[3], tokenFromRequest(req)))
      return true
    }

    if (parts[1] === 'me' && parts[2] === 'devices' && parts[3] && parts.length === 4 && method === 'DELETE') {
      const user = requireUser(req)
      json(res, removeDevice(user, parts[3], tokenFromRequest(req)))
      return true
    }

    if (path === '/api/auth/me' && method === 'GET') {
      const user = currentUser(req)
      json(res, { user: user ? publicUser(user) : null })
      return true
    }

    if (path === '/api/auth/profile' && method === 'PUT') {
      const user = requireUser(req)
      json(res, { user: updateProfile(user, body) })
      return true
    }

    if (path === '/api/auth/send-code' && method === 'POST') {
      json(res, await requestCode(body))
      return true
    }

    if (path === '/api/auth/reset-password' && method === 'POST') {
      json(res, await resetPassword(body))
      return true
    }

    if (path === '/api/auth/change-password' && method === 'POST') {
      const user = requireUser(req)
      json(res, await changePassword(user, body))
      return true
    }

    if (path === '/api/voice/tts' && method === 'POST') {
      requireUser(req)
      json(res, await textToSpeech(body.text))
      return true
    }

    if (path === '/api/voice/asr' && method === 'POST') {
      requireUser(req)
      json(res, await speechToText(body.data, body.format || 'webm'))
      return true
    }

    if (path === '/api/agent/history' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const mine = db.agentMessages.filter((m) => m.userId === user.id)
      json(res, { messages: mine.slice(-50) })
      return true
    }

    if (path === '/api/agent/conversations' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const orphans = db.agentMessages.filter((m) => m.userId === user.id && !m.conversationId)
      if (orphans.length) {
        let legacy = db.agentConversations.find((c) => c.userId === user.id && c.legacy)
        if (!legacy) {
          legacy = {
            id: nextId('agentConv'),
            userId: user.id,
            name: '默认会话',
            archived: false,
            legacy: true,
            createdAt: Math.min(...orphans.map((m) => m.createdAt)),
            updatedAt: Math.max(...orphans.map((m) => m.createdAt))
          }
          db.agentConversations.push(legacy)
        }
        orphans.forEach((m) => {
          m.conversationId = legacy.id
        })
        saveDb()
      }
      const list = db.agentConversations
        .filter((c) => c.userId === user.id)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((c) => ({ id: c.id, name: c.name, archived: Boolean(c.archived), createdAt: c.createdAt, updatedAt: c.updatedAt }))
      json(res, { conversations: list })
      return true
    }

    if (path === '/api/agent/conversations' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const conv = {
        id: nextId('agentConv'),
        userId: user.id,
        name: (body.name && String(body.name).trim().slice(0, 20)) || '新聊天',
        archived: false,
        createdAt: Date.now(),
        updatedAt: Date.now()
      }
      db.agentConversations.push(conv)
      saveDb()
      json(res, { conversation: conv }, 201)
      return true
    }

    if (parts[1] === 'agent' && parts[2] === 'conversations' && parts[3] && !parts[4] && method === 'PATCH') {
      const user = requireUser(req)
      const db = loadDb()
      const conv = db.agentConversations.find((c) => String(c.id) === parts[3] && c.userId === user.id)
      if (!conv) throw Object.assign(new Error('会话不存在'), { status: 404 })
      if (body.name !== undefined) conv.name = String(body.name).trim().slice(0, 20) || conv.name
      if (body.archived !== undefined) conv.archived = Boolean(body.archived)
      conv.updatedAt = Date.now()
      saveDb()
      json(res, { conversation: { id: conv.id, name: conv.name, archived: conv.archived, createdAt: conv.createdAt, updatedAt: conv.updatedAt } })
      return true
    }

    if (parts[1] === 'agent' && parts[2] === 'conversations' && parts[3] && parts[4] === 'messages' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const conv = db.agentConversations.find((c) => String(c.id) === parts[3] && c.userId === user.id)
      if (!conv) throw Object.assign(new Error('会话不存在'), { status: 404 })
      json(res, {
        messages: db.agentMessages
          .filter((m) => m.userId === user.id && String(m.conversationId) === String(conv.id))
          .slice(-100)
      })
      return true
    }

    if (path === '/api/agent/history' && method === 'DELETE') {
      const user = requireUser(req)
      const db = loadDb()
      db.agentMessages = db.agentMessages.filter((m) => m.userId !== user.id)
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/agent/provider' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const target = db.users.find((u) => u.id === user.id)
      const cfg = target.agentProvider || null
      json(res, {
        provider: cfg
          ? { provider: cfg.provider, baseUrl: cfg.baseUrl, model: cfg.model, apiKey: String(cfg.apiKey).slice(0, 6) + '…' }
          : null
      })
      return true
    }

    if (path === '/api/agent/provider' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const target = db.users.find((u) => u.id === user.id)
      if (!body.apiKey || !String(body.apiKey).trim()) throw new Error('请填写 API Key')
      if (!body.baseUrl || !String(body.baseUrl).trim()) throw new Error('请填写接口地址')
      if (!body.model || !String(body.model).trim()) throw new Error('请填写模型名称')
      target.agentProvider = {
        provider: String(body.provider || 'custom'),
        apiKey: String(body.apiKey).trim(),
        baseUrl: String(body.baseUrl).trim().replace(/\/+$/, ''),
        model: String(body.model).trim()
      }
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/agent/provider' && method === 'DELETE') {
      const user = requireUser(req)
      const db = loadDb()
      const target = db.users.find((u) => u.id === user.id)
      delete target.agentProvider
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/interactions' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const all = (db.interactions || []).filter((i) => i.userId === user.id)
      const list = all.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 100)
      const unreadList = all.filter((i) => !i.read)
      const counts = {
        like: unreadList.filter((i) => i.type === 'like').length,
        comment: unreadList.filter((i) => i.type === 'comment' || i.type === 'reply').length,
        ai: unreadList.filter((i) => i.type === 'ai').length,
        mention: unreadList.filter((i) => i.type === 'mention').length,
        friend: unreadList.filter((i) => i.type === 'friend').length
      }
      json(res, { interactions: list, unread: unreadList.length, counts })
      return true
    }

    if (path === '/api/interactions/read-all' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      ;(db.interactions || []).forEach((i) => {
        if (i.userId === user.id) i.read = true
      })
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/system-messages' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const list = db.systemMessages
        .filter((m) => m.userId === user.id)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 50)
      json(res, { messages: list, unread: list.filter((m) => !m.read).length })
      return true
    }

    if (path === '/api/system-messages/read-all' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      db.systemMessages.forEach((m) => {
        if (m.userId === user.id) m.read = true
      })
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/ai/compose' && method === 'POST') {
      const user = requireUser(req)
      const now = Date.now()
      const last = composeRate.get(user.id) || 0
      if (now - last < 8000) {
        throw Object.assign(new Error('生成太频繁，请稍等片刻'), { status: 429 })
      }
      composeRate.set(user.id, now)
      const mode = String(body.mode || 'auto')
      const channel = String(body.channel || '')
      const topic = sanitizeText(body.topic, 100)
      const draft = sanitizeText(body.draft, 1500)
      let prompt
      if (mode === 'topic') {
        if (!topic) throw new Error('请先填写主题')
        prompt = `请为校园墙「${channel || '校园生活'}」频道写一条 60-120 字的动态文案。主题：${topic}。要求：口语化、有画面感、贴近大学生日常，最后可带 1-3 个 #话题 标签。只输出文案本身，不要解释。`
      } else if (mode === 'polish') {
        if (!draft) throw new Error('请先输入草稿内容')
        prompt = `请润色下面这条校园动态文案：保持原意，让表达更自然、有感染力，控制在 150 字以内。只输出润色后的文案：\n${draft}`
      } else {
        prompt = `请为校园墙「${channel || '校园生活'}」频道创作一条 40-100 字的动态文案，内容贴近吐鲁番本地大学生的日常（学习、食堂、宿舍、社团活动等）。口语化、自然。只输出文案本身。`
      }
      const content = await callDeepSeek([
        { role: 'system', content: '你是校园墙文案助手。用简体中文输出简洁自然的文案，不要解释，不要加引号。' + aiLangInstruction(body.lang) },
        { role: 'user', content: prompt }
      ])
      json(res, { content })
      return true
    }

    if (path === '/api/me/stats' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const mine = db.posts.filter((p) => p.userId === user.id)
      json(res, {
        posts: mine.length,
        comments: db.comments.filter((c) => c.userId === user.id).length,
        favorites: db.favorites.filter((f) => f.userId === user.id).length,
        likes: mine.reduce((sum, p) => sum + (p.likes || []).length, 0),
        friends: db.friendships.filter((f) => f.userId === user.id).length
      })
      return true
    }

    if (path === '/api/feedback' && method === 'POST') {
      const user = requireUser(req)
      if (!body.body || !String(body.body).trim()) throw new Error('请填写反馈内容')
      const db = loadDb()
      db.feedback.push({
        id: nextId('feedback'),
        userId: user.id,
        body: String(body.body).slice(0, 1000),
        createdAt: Date.now()
      })
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/feedback' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      json(res, {
        list: db.feedback
          .filter((f) => f.userId === user.id)
          .sort((a, b) => b.createdAt - a.createdAt)
      })
      return true
    }

    if (path === '/api/agent/clear' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      db.agentMessages = db.agentMessages.filter((m) => m.userId !== user.id)
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/posts' && method === 'GET') {
      const db = loadDb()
      const viewer = currentUser(req)
      const channel = url.searchParams.get('channel')
      const keyword = (url.searchParams.get('keyword') || '').toLowerCase()
      let list = db.posts.slice().sort((a, b) => b.createdAt - a.createdAt)
      if (channel && channel !== '全部') list = list.filter((p) => p.channel === channel)
      if (keyword) {
        list = list.filter((p) =>
          `${p.title} ${p.body} ${(p.tags || []).join(' ')}`.toLowerCase().includes(keyword)
        )
      }
      list = list.filter((p) => canViewPost(p, viewer?.id, db))
      json(res, { posts: list.map((p) => decoratePost(p, db, viewer?.id)) })
      return true
    }

    if (path === '/api/posts' && method === 'POST') {
      const user = requireUser(req)
      if (!body.body || !String(body.body).trim()) throw new Error('内容不能为空')
      const db = loadDb()
      const post = {
        id: nextId('post'),
        userId: user.id,
        channel: body.channel || '闲聊',
        tags: Array.isArray(body.tags) ? body.tags.slice(0, 4) : [],
        anonymous: Boolean(body.anonymous),
        title: sanitizeText(body.title, 60),
        body: sanitizeText(body.body, 2000),
        images: Array.isArray(body.images) ? body.images.slice(0, 5) : [],
        visibility: ['public', 'friends', 'private'].includes(body.visibility) ? body.visibility : 'public',
        mentions: parseMentionIds(body.mentions),
        likes: [],
        createdAt: Date.now()
      }
      db.posts.push(post)
      notifyMentions(db, user, post.mentions, '动态', post)
      saveDb()
      if (post.mentions.includes('ai')) {
        setTimeout(() => {
          generateAiComment(post).catch(() => {})
        }, 600)
      }
      json(res, { post: decoratePost(post, db, user.id) })
      return true
    }

    if (parts[1] === 'posts' && parts[2] && parts.length === 3 && method === 'GET') {
      const db = loadDb()
      const viewer = currentUser(req)
      const post = db.posts.find((p) => String(p.id) === parts[2])
      if (!post) throw Object.assign(new Error('帖子不存在'), { status: 404 })
      if (!canViewPost(post, viewer?.id, db)) {
        throw Object.assign(new Error('该内容不可见'), { status: 403 })
      }
      json(res, { post: decoratePost(post, db, viewer?.id) })
      return true
    }

    if (parts[1] === 'posts' && parts[2] && parts.length === 3 && method === 'PUT') {
      const user = requireUser(req)
      const db = loadDb()
      const post = db.posts.find((p) => String(p.id) === parts[2])
      if (!post) throw Object.assign(new Error('帖子不存在'), { status: 404 })
      if (post.userId !== user.id && !isAdmin(user)) {
        throw Object.assign(new Error('只能编辑自己的帖子'), { status: 403 })
      }
      if (body.body !== undefined) post.body = String(body.body).slice(0, 2000)
      if (body.title !== undefined) post.title = String(body.title).slice(0, 60)
      post.updatedAt = Date.now()
      saveDb()
      json(res, { post: decoratePost(post, db, user.id) })
      return true
    }

    if (parts[1] === 'posts' && parts[2] && parts.length === 3 && method === 'DELETE') {
      const user = requireUser(req)
      const db = loadDb()
      const index = db.posts.findIndex((p) => String(p.id) === parts[2])
      if (index < 0) throw Object.assign(new Error('帖子不存在'), { status: 404 })
      const post = db.posts[index]
      if (post.userId !== user.id && !isAdmin(user)) {
        throw Object.assign(new Error('只能删除自己的帖子'), { status: 403 })
      }
      db.posts.splice(index, 1)
      db.comments = db.comments.filter((c) => c.postId !== post.id)
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (parts[1] === 'posts' && parts[2] && parts[3] === 'like' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const post = db.posts.find((p) => String(p.id) === parts[2])
      if (!post) throw Object.assign(new Error('帖子不存在'), { status: 404 })
      post.likes = post.likes || []
      const index = post.likes.indexOf(user.id)
      if (index >= 0) {
        post.likes.splice(index, 1)
      } else {
        post.likes.push(user.id)
        addInteraction(db, {
          userId: post.userId,
          actorId: user.id,
          actorName: user.nickname,
          actorAvatar: user.avatar || '',
          type: 'like',
          postId: post.id,
          text: '赞了你的动态'
        })
      }
      saveDb()
      json(res, { liked: index < 0, likeCount: post.likes.length })
      return true
    }

    if (parts[1] === 'posts' && parts[2] && parts[3] === 'favorite' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const post = db.posts.find((p) => String(p.id) === parts[2])
      if (!post) throw Object.assign(new Error("帖子不存在"), { status: 404 })
      db.favorites = db.favorites || []
      const index = db.favorites.findIndex((f) => f.userId === user.id && f.postId === post.id)
      let favorited = false
      if (index >= 0) {
        db.favorites.splice(index, 1)
      } else {
        db.favorites.push({ id: nextId('favorite'), userId: user.id, postId: post.id, createdAt: Date.now() })
        favorited = true
      }
      saveDb()
      json(res, { favorited })
      return true
    }

    if (path === '/api/favorites' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      db.favorites = db.favorites || []
      const ids = db.favorites
        .filter((f) => f.userId === user.id)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((f) => f.postId)
      const posts = ids.map((id) => db.posts.find((p) => p.id === id)).filter(Boolean)
      json(res, { posts: posts.map((p) => decoratePost(p, db, user.id)) })
      return true
    }

    if (path === '/api/me/liked' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const posts = db.posts
        .filter((p) => (p.likes || []).includes(user.id) && (p.visibility || 'public') === 'public')
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 50)
      json(res, { posts: posts.map((p) => decoratePost(p, db, user.id)) })
      return true
    }

    if (path === '/api/me/storage' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      let uploadsSize = 0
      let uploadsCount = 0
      let myUploadsSize = 0
      let myUploadsCount = 0
      if (existsSync(uploadsDir)) {
        for (const name of readdirSync(uploadsDir)) {
          try {
            const info = statSync(join(uploadsDir, name))
            if (!info.isFile()) continue
            uploadsSize += info.size
            uploadsCount += 1
            if (name.startsWith(`${user.id}-`)) {
              myUploadsSize += info.size
              myUploadsCount += 1
            }
          } catch {
            /* 忽略无法读取的文件 */
          }
        }
      }
      const dbFile = join(__dirname, 'data', 'db.json')
      const dbSize = existsSync(dbFile) ? statSync(dbFile).size : 0
      json(res, {
        dbSize,
        uploadsSize,
        uploadsCount,
        myUploadsSize,
        myUploadsCount,
        myPosts: db.posts.filter((p) => p.userId === user.id).length,
        myComments: db.comments.filter((c) => c.userId === user.id).length,
        myMessages: db.friendMessages.filter((m) => m.fromId === user.id).length
      })
      return true
    }

    if (parts[1] === 'posts' && parts[2] && parts[3] === 'comments' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const post = db.posts.find((p) => String(p.id) === parts[2])
      const isPostOwner = Boolean(post && post.userId === user.id)
      const authorMap = new Map(db.users.map((u) => [u.id, u]))
      const list = db.comments
        .filter((c) => String(c.postId) === parts[2])
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((c) => {
          const anonymous = Boolean(c.anonymous)
          const isMine = c.userId === user.id
          return {
            id: c.id,
            postId: c.postId,
            parentId: c.parentId || null,
            replyToName: c.replyToName || '',
            userId: anonymous && !isMine ? null : c.userId,
            authorName: anonymous ? '匿名同学' : c.authorName,
            authorAvatar: anonymous ? '匿' : c.authorAvatar,
            authorRole: anonymous ? '' : roleOf(authorMap.get(c.userId)),
            anonymous,
            ai: Boolean(c.ai),
            images: c.images || [],
            mentions: c.mentions || [],
            body: c.body,
            createdAt: c.createdAt,
            canDelete: isMine || isPostOwner || Boolean(isAdmin(user))
          }
        })
      json(res, { comments: list })
      return true
    }

    if (parts[1] === 'posts' && parts[2] && parts[3] === 'comments' && method === 'POST') {
      const user = requireUser(req)
      checkCommentRate(user.id)
      const text = sanitizeText(body.body, 500)
      if (!text) throw new Error('评论不能为空')
      const db = loadDb()
      const post = db.posts.find((p) => String(p.id) === parts[2])
      if (!post) throw Object.assign(new Error('帖子不存在'), { status: 404 })
      let parentId = null
      let replyToName = ''
      if (body.parentId) {
        const parent = db.comments.find((c) => String(c.id) === String(body.parentId) && String(c.postId) === String(post.id))
        if (parent) {
          parentId = parent.id
          replyToName = parent.anonymous ? '匿名同学' : (parent.authorName || '同学')
        }
      }
      if (body.replyToName && parentId) {
        replyToName = sanitizeText(body.replyToName, 20) || replyToName
      }
      const anonymous = Boolean(body.anonymous)
      const images = Array.isArray(body.images)
        ? body.images.filter((u) => typeof u === 'string' && u.startsWith('/uploads/')).slice(0, 3)
        : []
      const mentions = parseMentionIds(body.mentions)
      const comment = {
        id: nextId('comment'),
        postId: post.id,
        userId: user.id,
        authorName: user.nickname,
        authorAvatar: user.avatar || user.nickname.slice(0, 1),
        anonymous,
        parentId,
        replyToName,
        images,
        mentions,
        body: text,
        createdAt: Date.now()
      }
      db.comments.push(comment)
      if (post.userId !== user.id) {
        addInteraction(db, {
          userId: post.userId,
          actorId: user.id,
          actorName: anonymous ? '匿名同学' : user.nickname,
          actorAvatar: anonymous ? '匿' : user.avatar || '',
          type: 'comment',
          postId: post.id,
          text: `评论了你的动态：${text.slice(0, 30)}`
        })
      }
      if (parentId) {
        const parent = db.comments.find((c) => c.id === parentId)
        if (parent && parent.userId > 0 && parent.userId !== user.id) {
          addInteraction(db, {
            userId: parent.userId,
            actorId: user.id,
            actorName: anonymous ? '匿名同学' : user.nickname,
            actorAvatar: anonymous ? '匿' : user.avatar || '',
            type: 'reply',
            postId: post.id,
            text: `回复了你的评论：${text.slice(0, 30)}`
          })
        }
      }
      notifyMentions(db, user, mentions, '评论', post)
      saveDb()
      if (mentions.includes('ai')) {
        setTimeout(() => {
          generateAiReply(comment, post).catch(() => {})
        }, 600)
      }
      json(res, {
        comment: {
          ...comment,
          authorName: anonymous ? '匿名同学' : comment.authorName,
          authorAvatar: anonymous ? '匿' : comment.authorAvatar,
          canDelete: true
        }
      })
      return true
    }

    if (parts[1] === 'comments' && parts[2] && method === 'DELETE') {
      const user = requireUser(req)
      const db = loadDb()
      const comment = db.comments.find((c) => String(c.id) === parts[2])
      if (!comment) throw Object.assign(new Error('评论不存在'), { status: 404 })
      const post = db.posts.find((p) => p.id === comment.postId)
      const isPostOwner = Boolean(post && post.userId === user.id)
      if (comment.userId !== user.id && !isPostOwner && !isAdmin(user)) {
        throw Object.assign(new Error('只能删除自己的评论，或管理自己帖子下的评论'), { status: 403 })
      }
      const ids = collectCommentIds(db, comment.id)
      db.comments = db.comments.filter((c) => !ids.has(String(c.id)))
      saveDb()
      json(res, { ok: true, removed: ids.size })
      return true
    }

    if (path === '/api/lost' && method === 'GET') {
      const db = loadDb()
      const keyword = (url.searchParams.get('keyword') || '').toLowerCase()
      let list = db.lostItems.slice().sort((a, b) => b.createdAt - a.createdAt)
      if (keyword) {
        list = list.filter((i) =>
          `${i.title} ${i.description} ${i.location} ${i.item}`.toLowerCase().includes(keyword)
        )
      }
      json(res, { items: list })
      return true
    }

    if (path === '/api/lost' && method === 'POST') {
      const user = requireUser(req)
      if (!body.title || !body.location) throw new Error('请填写物品名称和地点')
      const db = loadDb()
      const item = {
        id: nextId('lost'),
        title: String(body.title).slice(0, 60),
        item: String(body.item || body.title).slice(0, 40),
        description: String(body.description || '').slice(0, 500),
        location: String(body.location).slice(0, 60),
        timeDesc: String(body.timeDesc || '刚刚').slice(0, 40),
        contact: user.nickname,
        feature: String(body.feature || '').slice(0, 40),
        userId: user.id,
        createdAt: Date.now()
      }
      db.lostItems.push(item)
      saveDb()
      json(res, { item })
      return true
    }

    if (parts[1] === 'lost' && parts[2] && parts[3] === 'contact' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const item = db.lostItems.find((i) => String(i.id) === parts[2])
      if (!item) throw Object.assign(new Error('失物不存在'), { status: 404 })
      const message = {
        id: nextId('message'),
        fromUserId: user.id,
        toUserId: item.userId || 0,
        itemType: 'lost',
        itemId: item.id,
        body: String(body.body || `你好，我可能丢失了「${item.title}」，想确认一下。`).slice(0, 300),
        read: false,
        createdAt: Date.now()
      }
      db.messages.push(message)
      saveDb()
      json(res, { message, anonymous: true })
      return true
    }

    if (path === '/api/market' && method === 'GET') {
      const db = loadDb()
      const category = url.searchParams.get('category')
      const type = url.searchParams.get('type')
      const keyword = (url.searchParams.get('keyword') || '').toLowerCase()
      let list = db.marketItems.slice().sort((a, b) => b.createdAt - a.createdAt)
      if (category && category !== '全部') list = list.filter((i) => i.category === category)
      if (type) list = list.filter((i) => i.type === type)
      if (keyword) {
        list = list.filter((i) =>
          `${i.title} ${i.description} ${i.category}`.toLowerCase().includes(keyword)
        )
      }
      json(res, { items: list.map((i) => decorateMarket(i, db)) })
      return true
    }

    if (path === '/api/market' && method === 'POST') {
      const user = requireUser(req)
      if (!body.title) throw new Error('请填写物品名称')
      const db = loadDb()
      const item = {
        id: nextId('market'),
        userId: user.id,
        title: String(body.title).slice(0, 60),
        description: String(body.description || '').slice(0, 1000),
        category: String(body.category || '其他').slice(0, 20),
        type: body.type === 'free' ? 'free' : 'sell',
        price: body.type === 'free' ? 0 : Number(body.price || 0),
        condition: String(body.condition || '九成新').slice(0, 20),
        images: Array.isArray(body.images) ? body.images.slice(0, 4) : [],
        status: 'open',
        createdAt: Date.now()
      }
      db.marketItems.push(item)
      saveDb()
      json(res, { item: decorateMarket(item, db) })
      return true
    }

    if (parts[1] === 'market' && parts[2] && parts.length === 3 && method === 'GET') {
      const db = loadDb()
      const item = db.marketItems.find((i) => String(i.id) === parts[2])
      if (!item) throw Object.assign(new Error('物品不存在'), { status: 404 })
      json(res, { item: decorateMarket(item, db) })
      return true
    }

    if (parts[1] === 'market' && parts[2] && parts[3] === 'contact' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const item = db.marketItems.find((i) => String(i.id) === parts[2])
      if (!item) throw Object.assign(new Error('物品不存在'), { status: 404 })
      const message = {
        id: nextId('message'),
        fromUserId: user.id,
        toUserId: item.userId,
        itemType: 'market',
        itemId: item.id,
        body: String(body.body || `你好，我想了解一下「${item.title}」。`).slice(0, 300),
        read: false,
        createdAt: Date.now()
      }
      db.messages.push(message)
      saveDb()
      json(res, { message })
      return true
    }

    if (parts[1] === 'market' && parts[2] && parts[3] === 'close' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const item = db.marketItems.find((i) => String(i.id) === parts[2])
      if (!item) throw Object.assign(new Error('物品不存在'), { status: 404 })
      if (item.userId !== user.id) throw Object.assign(new Error('只能关闭自己发布的物品'), { status: 403 })
      item.status = 'closed'
      saveDb()
      json(res, { item: decorateMarket(item, db) })
      return true
    }

    if (path === '/api/messages' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const list = db.messages
        .filter((m) => m.toUserId === user.id || m.fromUserId === user.id)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map((m) => {
          const from = db.users.find((u) => u.id === m.fromUserId)
          const to = db.users.find((u) => u.id === m.toUserId)
          return {
            ...m,
            fromName: from?.nickname || '匿名同学',
            toName: to?.nickname || '发布者'
          }
        })
      json(res, { messages: list })
      return true
    }

    if (parts[1] === 'messages' && parts[2] && parts[3] === 'read' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const message = db.messages.find((m) => String(m.id) === parts[2] && m.toUserId === user.id)
      if (message) {
        message.read = true
        saveDb()
      }
      json(res, { ok: true })
      return true
    }

    if (path === '/api/users/search' && method === 'GET') {
      const user = requireUser(req)
      const q = (url.searchParams.get('q') || '').trim().toLowerCase()
      if (!q) {
        json(res, { users: [] })
        return true
      }
      const db = loadDb()
      const list = db.users
        .filter((u) => u.id !== user.id && ((u.uid || "").toLowerCase() === q || u.email.toLowerCase() === q || u.nickname.toLowerCase().includes(q)))
        .slice(0, 10)
        .map((u) => ({
          id: u.id,
          uid: u.uid,
          nickname: u.nickname,
          avatar: u.avatar,
          college: u.college,
          major: u.major,
          isFriend: db.friendships.some((f) => f.userId === user.id && f.friendId === u.id)
        }))
      json(res, { users: list })
      return true
    }

    if (path === '/api/search' && method === 'GET') {
      const user = requireUser(req)
      const q = String(url.searchParams.get('q') || '').trim().toLowerCase()
      if (!q) {
        json(res, { users: [], posts: [] })
        return true
      }
      const db = loadDb()
      const users = db.users
        .filter((u) => u.id !== user.id)
        .filter(
          (u) =>
            (u.nickname || '').toLowerCase().includes(q) ||
            (u.uid || '').toLowerCase().includes(q) ||
            String(u.email || '').toLowerCase().includes(q)
        )
        .slice(0, 20)
        .map((u) => {
          const forward = db.friendships.find((f) => f.userId === user.id && f.friendId === u.id)
          const reverse = db.friendships.find((f) => f.userId === u.id && f.friendId === user.id)
          let relation = 'none'
          if (forward && (forward.status || 'accepted') === 'accepted') relation = 'friend'
          else if (forward) relation = 'pending_out'
          else if (reverse && (reverse.status || 'accepted') === 'pending') relation = 'pending_in'
          return { ...publicUser(u), relation }
        })
      const posts = db.posts
        .filter((p) => !p.deleted)
        .filter((p) => canViewPost(p, user.id, db))
        .filter((p) => String(p.body || '').toLowerCase().includes(q))
        .slice()
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 30)
        .map((p) => decoratePost(p, db, user.id))
      json(res, { users, posts })
      return true
    }

    if (path === '/api/friends' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const accepted = db.friendships.filter((f) => f.userId === user.id && (f.status || 'accepted') === 'accepted')
      const ids = accepted.map((f) => f.friendId)
      const friends = ids.map((id) => {
        const person = db.users.find((u) => u.id === id)
        if (!person) return null
        const msgs = db.friendMessages.filter((m) => (m.fromId === id && m.toId === user.id) || (m.fromId === user.id && m.toId === id))
        const last = msgs.slice().sort((a, b) => b.createdAt - a.createdAt)[0]
        return {
          id: person.id,
          uid: person.uid,
          nickname: person.nickname,
          avatar: person.avatar,
          college: person.college,
          major: person.major,
          lastMessage: last ? (last.body || (last.images && last.images.length ? '[图片]' : '')) : "",
          lastTime: last ? last.createdAt : null,
          unread: msgs.filter((m) => m.toId === user.id && !m.read).length
        }
      }).filter(Boolean)
      const requests = db.friendships
        .filter((f) => f.friendId === user.id && (f.status || 'accepted') === 'pending')
        .map((f) => db.users.find((u) => u.id === f.userId))
        .filter(Boolean)
        .map((u) => ({ id: u.id, uid: u.uid, nickname: u.nickname, avatar: u.avatar, college: u.college, major: u.major, requestedAt: Date.now() }))
      json(res, { friends, requests })
      return true
    }

    if (path === '/api/chats' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const meta = new Map()
      db.friendships
        .filter((f) => f.userId === user.id && (f.status || 'accepted') === 'accepted')
        .forEach((f) => meta.set(f.friendId, { isFriend: true, pendingDirection: null, relationAt: f.createdAt, remark: f.remark || '' }))
      db.friendships
        .filter((f) => (f.status || 'accepted') === 'pending' && (f.userId === user.id || f.friendId === user.id))
        .forEach((f) => {
          const other = f.userId === user.id ? f.friendId : f.userId
          if (!meta.has(other)) {
            meta.set(other, { isFriend: false, pendingDirection: f.userId === user.id ? 'out' : 'in', relationAt: f.createdAt, remark: f.remark || '' })
          }
        })
      db.friendMessages
        .filter((m) => m.fromId === user.id || m.toId === user.id)
        .forEach((m) => {
          const other = m.fromId === user.id ? m.toId : m.fromId
          if (!meta.has(other)) meta.set(other, { isFriend: false, pendingDirection: null, relationAt: m.createdAt, remark: '' })
        })
      const chats = [...meta.entries()]
        .map(([otherId, info]) => {
          const person = db.users.find((u) => u.id === otherId)
          if (!person) return null
          const pref = (db.chatPrefs || []).find((p) => p.userId === user.id && p.targetId === otherId)
          const clearedAt = (db.chatClears || [])
            .filter((c) => c.userId === user.id && c.targetId === otherId)
            .reduce((max, c) => Math.max(max, c.clearedAt || 0), 0)
          const msgs = db.friendMessages.filter(
            (m) =>
              m.createdAt > clearedAt &&
              ((m.fromId === otherId && m.toId === user.id) || (m.fromId === user.id && m.toId === otherId))
          )
          const last = msgs.slice().sort((a, b) => b.createdAt - a.createdAt)[0]
          return {
            id: person.id,
            uid: person.uid,
            nickname: person.nickname,
            avatar: person.avatar,
            college: person.college,
            major: person.major,
            isFriend: info.isFriend,
            pendingDirection: info.pendingDirection,
            remark: info.remark || '',
            muted: Boolean(pref && pref.muted),
            pinned: Boolean(pref && pref.pinned),
            blocked: (db.blocks || []).some((b) => b.userId === user.id && b.targetId === otherId),
            blockedBy: (db.blocks || []).some((b) => b.userId === otherId && b.targetId === user.id),
            lastMessage: chatPreview(last),
            lastTime: last ? last.createdAt : info.relationAt || null,
            unread: msgs.filter((m) => m.toId === user.id && !m.read).length
          }
        })
        .filter(Boolean)
        .sort((a, b) => {
          if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
          return (b.lastTime || 0) - (a.lastTime || 0)
        })
      json(res, { chats })
      return true
    }

    if (path === '/api/friends' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const targetKey = String(body.uid || body.email || '').trim().toLowerCase()
      if (!targetKey) throw new Error("请输入对方的 ID 或邮箱")
      const target = db.users.find((u) => (u.uid || "").toLowerCase() === targetKey || u.email.toLowerCase() === targetKey)
      if (!target) throw new Error("没有找到该用户")
      if (target.id === user.id) throw new Error("不能添加自己为好友")
      const forward = db.friendships.find((f) => f.userId === user.id && f.friendId === target.id)
      if (forward && (forward.status || 'accepted') === 'accepted') throw new Error("你们已经是好友了")
      if (forward) throw new Error("已发送好友请求，等待对方接受")
      const reverse = db.friendships.find((f) => f.userId === target.id && f.friendId === user.id)
      if (reverse && (reverse.status || 'accepted') === 'pending') {
        reverse.status = 'accepted'
        db.friendships.push({ id: nextId('friend'), userId: user.id, friendId: target.id, status: 'accepted', createdAt: Date.now() })
        saveDb()
        json(res, { friend: publicUser(target), status: 'accepted' })
        return true
      }
      if (!reverse) {
        db.friendships.push({ id: nextId('friend'), userId: user.id, friendId: target.id, status: 'pending', createdAt: Date.now() })
        addInteraction(db, {
          userId: target.id,
          actorId: user.id,
          actorName: user.nickname,
          actorAvatar: user.avatar || '',
          type: 'friend',
          friendId: user.id,
          text: '请求加你为好友'
        })
        saveDb()
      }
      json(res, { friend: publicUser(target), status: 'pending' })
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts[3] === 'accept' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const friendId = Number(parts[2])
      const target = db.users.find((u) => u.id === friendId)
      if (!target) throw Object.assign(new Error('用户不存在'), { status: 404 })
      const incoming = db.friendships.find((f) => f.userId === friendId && f.friendId === user.id && (f.status || 'accepted') === 'pending')
      if (!incoming) {
        const already = db.friendships.some((f) => f.userId === user.id && f.friendId === friendId && (f.status || 'accepted') === 'accepted')
        if (!already) throw new Error('没有待接受的好友请求')
        json(res, { friend: publicUser(target), status: 'accepted' })
        return true
      }
      incoming.status = 'accepted'
      const reverse = db.friendships.find((f) => f.userId === user.id && f.friendId === friendId)
      if (!reverse) {
        db.friendships.push({ id: nextId('friend'), userId: user.id, friendId, status: 'accepted', createdAt: Date.now() })
      } else {
        reverse.status = 'accepted'
      }
      saveDb()
      json(res, { friend: publicUser(target), status: 'accepted' })
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts[3] === 'remark' && method === 'PUT') {
      const user = requireUser(req)
      const db = loadDb()
      const friendId = Number(parts[2])
      const friendship = db.friendships.find((f) => f.userId === user.id && f.friendId === friendId && (f.status || 'accepted') === 'accepted')
      if (!friendship) throw Object.assign(new Error('还不是好友'), { status: 403 })
      friendship.remark = String(body.remark || '').trim().slice(0, 20)
      saveDb()
      json(res, { remark: friendship.remark })
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts[3] === 'prefs' && method === 'PUT') {
      const user = requireUser(req)
      const db = loadDb()
      const targetId = Number(parts[2])
      db.chatPrefs = db.chatPrefs || []
      let pref = db.chatPrefs.find((p) => p.userId === user.id && p.targetId === targetId)
      if (!pref) {
        pref = { userId: user.id, targetId, muted: false, pinned: false }
        db.chatPrefs.push(pref)
      }
      if (typeof body.muted === 'boolean') pref.muted = body.muted
      if (typeof body.pinned === 'boolean') pref.pinned = body.pinned
      saveDb()
      json(res, { muted: pref.muted, pinned: pref.pinned })
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts[3] === 'messages' && method === 'DELETE') {
      const user = requireUser(req)
      const db = loadDb()
      const targetId = Number(parts[2])
      db.chatClears = db.chatClears || []
      db.chatClears.push({ userId: user.id, targetId, clearedAt: Date.now() })
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts[3] === 'block' && (method === 'POST' || method === 'DELETE')) {
      const user = requireUser(req)
      const db = loadDb()
      const targetId = Number(parts[2])
      db.blocks = db.blocks || []
      if (method === 'POST') {
        if (!db.blocks.some((b) => b.userId === user.id && b.targetId === targetId)) {
          db.blocks.push({ userId: user.id, targetId, createdAt: Date.now() })
        }
        saveDb()
        json(res, { blocked: true })
      } else {
        db.blocks = db.blocks.filter((b) => !(b.userId === user.id && b.targetId === targetId))
        saveDb()
        json(res, { blocked: false })
      }
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts.length === 3 && method === 'DELETE') {
      const user = requireUser(req)
      const db = loadDb()
      const friendId = Number(parts[2])
      db.friendships = db.friendships.filter(
        (f) => !((f.userId === user.id && f.friendId === friendId) || (f.userId === friendId && f.friendId === user.id))
      )
      db.friendMessages = db.friendMessages.filter(
        (m) => !((m.fromId === user.id && m.toId === friendId) || (m.fromId === friendId && m.toId === user.id))
      )
      db.blocks = (db.blocks || []).filter(
        (b) => !((b.userId === user.id && b.targetId === friendId) || (b.userId === friendId && b.targetId === user.id))
      )
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts[3] === 'messages' && method === 'GET') {
      const user = requireUser(req)
      const db = loadDb()
      const friendId = Number(parts[2])
      const isFriend = db.friendships.some((f) => f.userId === user.id && f.friendId === friendId && (f.status || 'accepted') === 'accepted')
      const pending = db.friendships.find((f) => (f.userId === user.id || f.friendId === user.id) && f.userId + f.friendId === user.id + friendId && (f.status || 'accepted') === 'pending')
      const hasHistory = db.friendMessages.some((m) => (m.fromId === user.id && m.toId === friendId) || (m.fromId === friendId && m.toId === user.id))
      if (!isFriend && !pending && !hasHistory) {
        throw Object.assign(new Error("还不是好友"), { status: 403 })
      }
      const clearedAt = (db.chatClears || [])
        .filter((c) => c.userId === user.id && c.targetId === friendId)
        .reduce((max, c) => Math.max(max, c.clearedAt || 0), 0)
      const list = db.friendMessages
        .filter(
          (m) =>
            m.createdAt > clearedAt &&
            ((m.fromId === user.id && m.toId === friendId) || (m.fromId === friendId && m.toId === user.id))
        )
        .sort((a, b) => a.createdAt - b.createdAt)
      list.forEach((m) => { if (m.toId === user.id) m.read = true })
      saveDb()
      const sentByMe = db.friendMessages.filter((m) => m.fromId === user.id && m.toId === friendId).length
      const friendship = db.friendships.find((f) => f.userId === user.id && f.friendId === friendId)
      const messages = list.map((m) => {
        const post = m.sharedPostId ? db.posts.find((p) => p.id === m.sharedPostId) : null
        return {
          ...m,
          sharedPost: post
            ? { id: post.id, body: String(post.body || '').slice(0, 120), images: (post.images || []).slice(0, 1) }
            : null
        }
      })
      json(res, {
        messages,
        remark: friendship ? friendship.remark || '' : '',
        blocked: (db.blocks || []).some((b) => b.userId === user.id && b.targetId === friendId),
        blockedBy: (db.blocks || []).some((b) => b.userId === friendId && b.targetId === user.id),
        relation: {
          isFriend,
          pendingDirection: pending ? (pending.userId === user.id ? 'out' : 'in') : null,
          remaining: isFriend ? null : Math.max(0, 2 - sentByMe)
        }
      })
      return true
    }

    if (parts[1] === 'friends' && parts[2] && parts[3] === 'messages' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const friendId = Number(parts[2])
      db.blocks = db.blocks || []
      if (db.blocks.some((b) => (b.userId === user.id && b.targetId === friendId) || (b.userId === friendId && b.targetId === user.id))) {
        throw Object.assign(new Error('你们之间存在拉黑关系，无法发送消息'), { status: 403 })
      }
      const isFriend = db.friendships.some((f) => f.userId === user.id && f.friendId === friendId && (f.status || 'accepted') === 'accepted')
      const pending = db.friendships.find((f) => (f.userId === user.id || f.friendId === user.id) && f.userId + f.friendId === user.id + friendId && (f.status || 'accepted') === 'pending')
      const hasHistory = db.friendMessages.some((m) => (m.fromId === user.id && m.toId === friendId) || (m.fromId === friendId && m.toId === user.id))
      if (!isFriend && !pending && !hasHistory) {
        throw Object.assign(new Error("请先添加对方为好友"), { status: 403 })
      }
      const msgImages = Array.isArray(body.images)
        ? body.images.filter((u) => typeof u === 'string' && u.startsWith('/uploads/')).slice(0, 3)
        : []
      const fileUrl = body.file && typeof body.file.url === 'string' && body.file.url.startsWith('/uploads/') ? body.file.url : ''
      const file = fileUrl
        ? { url: fileUrl, name: String(body.file.name || '').slice(0, 80), size: Math.max(0, Number(body.file.size) || 0) }
        : null
      let sharedPostRecord = null
      const sharedPostId = Number(body.sharedPostId) || 0
      if (sharedPostId) {
        sharedPostRecord = db.posts.find((p) => p.id === sharedPostId && (p.visibility || 'public') === 'public') || null
        if (!sharedPostRecord) throw new Error('要分享的帖子不存在或不可见')
      }
      const text = String(body.body || '').slice(0, 500)
      let type = String(body.type || '')
      if (!['text', 'image', 'file', 'post'].includes(type)) {
        type = msgImages.length ? 'image' : file ? 'file' : sharedPostRecord ? 'post' : 'text'
      }
      if (type === 'text' && !text.trim()) throw new Error('消息不能为空')
      if (type === 'image' && !msgImages.length) throw new Error('请选择图片')
      if (type === 'file' && !file) throw new Error('请选择文件')
      if (type === 'post' && !sharedPostRecord) throw new Error('请选择要分享的内容')
      const sentByMe = db.friendMessages.filter((m) => m.fromId === user.id && m.toId === friendId).length
      if (!isFriend && sentByMe >= 2) {
        throw Object.assign(new Error("未成为好友前最多发送 2 条消息，请先添加好友"), { status: 403 })
      }
      const message = {
        id: nextId('friendMsg'),
        fromId: user.id,
        toId: friendId,
        type,
        body: text,
        images: type === 'image' ? msgImages : [],
        file: type === 'file' ? file : null,
        sharedPostId: type === 'post' ? sharedPostRecord.id : null,
        sharedPost: type === 'post'
          ? {
              id: sharedPostRecord.id,
              body: String(sharedPostRecord.body || '').slice(0, 120),
              images: (sharedPostRecord.images || []).slice(0, 1)
            }
          : null,
        read: false,
        createdAt: Date.now()
      }
      db.friendMessages.push(message)
      saveDb()
      json(res, { message, remaining: isFriend ? null : Math.max(0, 2 - (sentByMe + 1)) })
      return true
    }

    if (parts[1] === 'users' && parts[2] && parts[3] === 'profile' && method === 'GET') {
      const viewer = requireUser(req)
      const db = loadDb()
      const target = db.users.find((u) => String(u.id) === parts[2])
      if (!target) throw Object.assign(new Error('用户不存在'), { status: 404 })
      const friendship = db.friendships.find(
        (f) => (f.userId === viewer.id && f.friendId === target.id) || (f.userId === target.id && f.friendId === viewer.id)
      )
      const pref = (db.chatPrefs || []).find((p) => p.userId === viewer.id && p.targetId === target.id)
      const posts = db.posts
        .filter((p) => p.userId === target.id && (p.visibility || 'public') === 'public')
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 30)
      const safe = publicUser(target)
      delete safe.email
      delete safe.studentNo
      json(res, {
        user: safe,
        posts: posts.map((p) => decoratePost(p, db, viewer.id)),
        remark: friendship && friendship.userId === viewer.id ? friendship.remark || '' : '',
        muted: Boolean(pref && pref.muted),
        pinned: Boolean(pref && pref.pinned),
        isFriend: Boolean(friendship && (friendship.status || 'accepted') === 'accepted'),
        pendingDirection: friendship && (friendship.status || 'accepted') === 'pending'
          ? (friendship.userId === viewer.id ? 'out' : 'in')
          : null,
        blocked: (db.blocks || []).some((b) => b.userId === viewer.id && b.targetId === target.id),
        blockedBy: (db.blocks || []).some((b) => b.userId === target.id && b.targetId === viewer.id)
      })
      return true
    }

    if (parts[1] === 'users' && parts[2] && parts[3] === 'report' && method === 'POST') {
      const user = requireUser(req)
      const db = loadDb()
      const target = db.users.find((u) => String(u.id) === parts[2])
      if (!target) throw Object.assign(new Error('用户不存在'), { status: 404 })
      if (target.id === user.id) throw new Error('不能举报自己')
      const reason = String(body.reason || '').trim().slice(0, 200)
      if (!reason) throw new Error('请填写举报原因')
      db.reports = db.reports || []
      db.reports.push({ id: nextId('report'), userId: user.id, targetId: target.id, reason, createdAt: Date.now() })
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (parts[1] === 'users' && parts[2] && parts.length === 3 && method === 'GET') {
      const db = loadDb()
      const user = db.users.find((u) => String(u.id) === parts[2])
      if (!user) throw Object.assign(new Error('用户不存在'), { status: 404 })
      json(res, { user: publicUser(user) })
      return true
    }

    if (path === '/api/upload' && method === 'POST') {
      const user = requireUser(req)
      const data = String(body.data || '')
      const match = data.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/)
      if (!match) throw new Error('仅支持图片文件')
      const buffer = Buffer.from(match[2], 'base64')
      if (buffer.length > 5 * 1024 * 1024) throw new Error('图片不能超过 5MB')
      if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true })
      const ext = match[1] === 'jpeg' ? 'jpg' : match[1]
      const name = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      writeFileSync(join(uploadsDir, name), buffer)
      json(res, { url: `/uploads/${name}` })
      return true
    }

    if (path === '/api/upload-file' && method === 'POST') {
      const user = requireUser(req)
      const fileName = String(body.name || '').trim()
      const data = String(body.data || '')
      const ext = (fileName.split('.').pop() || '').toLowerCase()
      const allowed = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'zip', 'rar']
      if (!allowed.includes(ext)) throw new Error('不支持的文件类型')
      const match = data.match(/^data:[^;]+;base64,(.+)$/)
      if (!match) throw new Error('文件内容无效')
      const buffer = Buffer.from(match[1], 'base64')
      if (buffer.length > 20 * 1024 * 1024) throw new Error('文件不能超过 20MB')
      if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true })
      const safeName = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      writeFileSync(join(uploadsDir, safeName), buffer)
      json(res, { url: `/uploads/${safeName}`, name: fileName.slice(0, 80), size: buffer.length })
      return true
    }

    if (path === '/api/admin/logs' && method === 'GET') {
      requireAdmin(req)
      const db = loadDb()
      const query = new URL(req.url, 'http://localhost')
      const action = String(query.searchParams.get('action') || '')
      const q = String(query.searchParams.get('q') || '').trim().toLowerCase()
      const page = Math.max(1, Number(query.searchParams.get('page')) || 1)
      const size = Math.min(100, Math.max(10, Number(query.searchParams.get('size')) || 30))
      let list = [...(db.auditLogs || [])].sort((a, b) => b.at - a.at)
      if (action) list = list.filter((item) => item.action === action)
      if (q) {
        list = list.filter((item) =>
          [item.userName, item.detail, item.targetName, item.actionName, item.userId]
            .map((v) => String(v || '').toLowerCase())
            .some((v) => v.includes(q))
        )
      }
      const total = list.length
      const start = (page - 1) * size
      json(res, {
        total,
        page,
        size,
        actions: Object.entries(AUDIT_ACTIONS).map(([key, name]) => ({ key, name })),
        logs: list.slice(start, start + size)
      })
      return true
    }

    if (path === '/api/admin/stats' && method === 'GET') {
      requireAdmin(req)
      const db = loadDb()
      json(res, {
        users: db.users.length,
        posts: db.posts.length,
        market: db.marketItems.length,
        lost: db.lostItems.length,
        messages: db.messages.length
      })
      return true
    }

    if (path === '/api/admin/users' && method === 'GET') {
      requireAdmin(req)
      const db = loadDb()
      json(res, {
        users: db.users
          .slice()
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((u) => ({ ...publicUser(u), disabled: Boolean(u.disabled) }))
      })
      return true
    }

    if (path === '/api/admin/posts' && method === 'GET') {
      requireAdmin(req)
      const db = loadDb()
      const viewer = currentUser(req)
      json(res, {
        posts: db.posts
          .slice()
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((p) => decoratePost(p, db, viewer?.id))
      })
      return true
    }

    if (parts[1] === 'admin' && parts[2] === 'users' && parts[3] && parts[4] === 'role' && method === 'POST') {
      requireOwner(req)
      const db = loadDb()
      const target = db.users.find((u) => String(u.id) === parts[3])
      if (!target) throw Object.assign(new Error('用户不存在'), { status: 404 })
      if (isOwner(target)) throw new Error('官方账号身份不可修改')
      const role = body.role === 'admin' ? 'admin' : 'user'
      target.role = role
      target.isAdmin = role === 'admin'
      saveDb()
      json(res, { ok: true, role, user: publicUser(target) })
      return true
    }

    if (parts[1] === 'admin' && parts[2] === 'users' && parts[3] && parts[4] === 'toggle' && method === 'POST') {
      const admin = requireAdmin(req)
      const db = loadDb()
      const target = db.users.find((u) => String(u.id) === parts[3])
      if (!target) throw Object.assign(new Error('用户不存在'), { status: 404 })
      if (target.email === admin.email) throw new Error('不能操作自己的账号')
      if (isOwner(target)) throw new Error('官方账号不可禁用')
      if (!isOwner(admin) && isAdmin(target)) throw new Error('仅官方账号可操作管理员')
      target.disabled = !target.disabled
      if (target.disabled) {
        Object.keys(db.sessions).forEach((token) => {
          if (db.sessions[token].userId === target.id) delete db.sessions[token]
        })
      }
      saveDb()
      json(res, { ok: true, disabled: target.disabled })
      return true
    }

    if (parts[1] === 'admin' && parts[2] === 'users' && parts[3] && method === 'DELETE') {
      const admin = requireAdmin(req)
      const db = loadDb()
      const index = db.users.findIndex((u) => String(u.id) === parts[3])
      if (index < 0) throw Object.assign(new Error('用户不存在'), { status: 404 })
      const target = db.users[index]
      if (target.id === admin.id) throw new Error('不能注销自己的账号')
      if (target.isAdmin || isAdmin(target)) throw new Error('不能注销管理员账号')
      db.users.splice(index, 1)
      Object.keys(db.sessions).forEach((token) => {
        if (db.sessions[token].userId === target.id) delete db.sessions[token]
      })
      const postIds = db.posts.filter((p) => p.userId === target.id).map((p) => p.id)
      db.posts = db.posts.filter((p) => p.userId !== target.id)
      db.comments = db.comments.filter((c) => !postIds.includes(c.postId) && c.userId !== target.id)
      db.favorites = db.favorites.filter((f) => f.userId !== target.id && !postIds.includes(f.postId))
      db.marketItems = db.marketItems.filter((i) => i.userId !== target.id)
      db.messages = db.messages.filter((m) => m.fromUserId !== target.id && m.toUserId !== target.id)
      db.friendships = db.friendships.filter((f) => f.userId !== target.id && f.friendId !== target.id)
      db.friendMessages = db.friendMessages.filter((m) => m.fromId !== target.id && m.toId !== target.id)
      db.agentMessages = db.agentMessages.filter((m) => m.userId !== target.id)
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (path === '/api/admin/feedback' && method === 'GET') {
      requireAdmin(req)
      const db = loadDb()
      json(res, {
        list: db.feedback
          .slice()
          .sort((a, b) => b.createdAt - a.createdAt)
          .map((f) => {
            const user = db.users.find((u) => u.id === f.userId)
            return {
              ...f,
              nickname: user?.nickname || '已注销用户',
              email: user?.email || '—'
            }
          })
      })
      return true
    }

    if (parts[1] === 'admin' && parts[2] === 'feedback' && parts[3] && method === 'DELETE') {
      requireAdmin(req)
      const db = loadDb()
      const index = db.feedback.findIndex((f) => String(f.id) === parts[3])
      if (index < 0) throw Object.assign(new Error('反馈不存在'), { status: 404 })
      db.feedback.splice(index, 1)
      saveDb()
      json(res, { ok: true })
      return true
    }

    if (parts[1] === 'admin' && parts[2] === 'posts' && parts[3] && method === 'DELETE') {
      requireAdmin(req)
      const db = loadDb()
      const index = db.posts.findIndex((p) => String(p.id) === parts[3])
      if (index < 0) throw Object.assign(new Error('帖子不存在'), { status: 404 })
      const post = db.posts[index]
      db.posts.splice(index, 1)
      db.comments = db.comments.filter((c) => c.postId !== post.id)
      saveDb()
      json(res, { ok: true })
      return true
    }

    json(res, { error: '接口不存在' }, 404)
    return true
  } catch (error) {
    json(res, { error: error.message || '请求失败' }, error.status || 400)
    return true
  }
}