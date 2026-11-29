import http from 'node:http'
import { readFileSync, existsSync, statSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { dirname, join, extname } from 'node:path'
import { handleApi } from './api.js'
import { loadDb, saveDb, nextId } from './db.js'
import { getUserByToken, tokenFromRequest } from './auth.js'
import { audit } from './audit.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

function loadEnv() {
  const envPath = join(__dirname, '.env')
  if (!existsSync(envPath)) return {}
  const content = readFileSync(envPath, 'utf-8')
  const env = {}
  content.split('\n').forEach((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return
    const idx = trimmed.indexOf('=')
    if (idx > 0) env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1)
  })
  return env
}

const env = { ...loadEnv(), ...process.env }
Object.assign(process.env, env)
const DEEPSEEK_API_KEY = env.DEEPSEEK_API_KEY || ''
const DEEPSEEK_BASE_URL = env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com'
const PORT = Number(env.PORT || 3001)
const QWEN_API_KEY = env.QWEN_API_KEY || ''
const QWEN_BASE = 'https://maas.qianwenaiapi.com/api/v1'

const lostItems = JSON.parse(readFileSync(join(__dirname, 'data', 'lost-items.json'), 'utf-8'))

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

function json(res, data, status = 200) {
  cors(res)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(data))
}

async function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > 6 * 1024 * 1024) {
        reject(Object.assign(new Error('请求内容过大（上限 6MB）'), { status: 413 }))
        req.destroy()
        return
      }
      body += chunk
    })
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {})
      } catch (e) {
        reject(e)
      }
    })
    req.on('error', reject)
  })
}

function isValidKey(key) {
  return Boolean(key) && key.startsWith('sk-') && !/[^\x00-\x7F]/.test(key)
}

async function callDeepSeek(messages, responseFormat) {
  if (!isValidKey(DEEPSEEK_API_KEY)) {
    throw new Error('请先在 server/.env 中填写有效的 DeepSeek API Key（以 sk- 开头），保存后重启服务')
  }
  const payload = {
    model: 'deepseek-chat',
    messages,
    temperature: 0.3,
    stream: false
  }
  if (responseFormat) payload.response_format = responseFormat
  const resp = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${DEEPSEEK_API_KEY}`
    },
    body: JSON.stringify(payload)
  })
  if (!resp.ok) {
    const text = await resp.text()
    throw new Error(`DeepSeek API 错误 ${resp.status}: ${text}`)
  }
  const data = await resp.json()
  return data.choices[0].message.content
}

function extractJson(text) {
  const match = text.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('模型未返回 JSON')
  return JSON.parse(match[0])
}

async function callProvider(cfg, messages) {
  const resp = await fetch(`${String(cfg.baseUrl).replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${cfg.apiKey}`
    },
    body: JSON.stringify({
      model: cfg.model,
      messages,
      temperature: 0.3,
      stream: false
    })
  })
  if (!resp.ok) {
    const text = await resp.text().catch(() => '')
    throw new Error(`模型接口错误 ${resp.status}：${text.slice(0, 200)}`)
  }
  const data = await resp.json()
  return data.choices[0].message.content
}

async function describeImage(imageDataUri, question) {
  if (!QWEN_API_KEY) throw new Error('视觉识别服务未配置，请在 .env 中填写 QWEN_API_KEY')
  if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(String(imageDataUri || ''))) {
    throw new Error('图片格式不正确')
  }
  const resp = await fetch(`${QWEN_BASE}/services/aigc/multimodal-generation/generation`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${QWEN_API_KEY}`,
      'X-DashScope-SSE': 'disable'
    },
    body: JSON.stringify({
      model: 'qwen3.8-omni-flash',
      input: {
        messages: [
          {
            role: 'user',
            content: [
              { image: imageDataUri },
              {
                text: question ||
                  '请描述这张图片里有什么。如果是校园里常见的物品、失物、通知或场景，请具体说明它可能是什么；语气亲切简洁，100 字以内。'
              }
            ]
          }
        ]
      }
    })
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) throw new Error(data.message || `图片识别失败（${resp.status}）`)
  const content = data.output && data.output.choices && data.output.choices[0] && data.output.choices[0].message && data.output.choices[0].message.content
  let text = ''
  if (Array.isArray(content)) {
    text = content.map((c) => c.text || '').filter(Boolean).join('\n')
  } else if (typeof content === 'string') {
    text = content
  }
  if (!text.trim()) throw new Error('图片识别没有返回结果')
  return text.trim()
}

function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s\-_·,，。./\\()（）]/g, '')
}

function scoreItem(item, slots) {
  let score = 0
  const reasons = []
  const itemText = normalize(`${item.title} ${item.description} ${item.location} ${item.item}`)
  const place = normalize(slots.place)
  const goods = normalize(slots.item)
  const feature = normalize(slots.feature)
  const time = normalize(slots.time)

  if (place && itemText.includes(place)) {
    score += 45
    reasons.push('地点吻合')
  }
  if (goods && itemText.includes(goods)) {
    score += 35
    reasons.push('物品一致')
  }
  if (feature && itemText.includes(feature)) {
    score += 15
    reasons.push('特征匹配')
  }
  if (time && normalize(item.timeDesc).includes(time)) {
    score += 5
    reasons.push('时间接近')
  }
  return { score: Math.min(score, 98), reasons }
}

async function handleLost(message, lang = 'zh-CN') {
  const slotsText = await callDeepSeek([
    {
      role: 'system',
      content:
        '你是校园失物招领调度 Agent。请分析用户输入，只返回 JSON，不要输出其他内容。先判断意图 role：用户在找自己丢失的物品时返回 "lost"；用户捡到了别人的物品、想归还失主时返回 "found"；与失物招领无关时返回 "other"。当 role 为 lost 或 found 时，额外抽取字段：place(地点，如信息工程学院实训楼/图书馆/红石榴餐饮广场/体艺馆), item(物品，如校园卡/耳机/钥匙), feature(特征，如颜色/尾号/品牌，没有则空字符串), time(时间，如今天下午/昨天，没有则空字符串)。示例：{"role":"lost","place":"实训楼","item":"校园卡","feature":"","time":"昨天"}；{"role":"found","place":"食堂","item":"钥匙","feature":"一串三把","time":"今天中午"}；{"role":"other"}。' + langInstruction(lang)
    },
    { role: 'user', content: message }
  ])
  const slots = extractJson(slotsText)
  if (slots.role === 'other' || (!slots.role && slots.intent === 'other')) {
    return {
      reply: '我主要负责失物招领这块～你可以告诉我：是丢了东西，还是捡到了东西？大概在哪里、什么东西、什么时候。',
      steps: [{ agent: '调度 Agent', text: '未识别到失物招领相关内容，已引导用户补充' }],
      result: null
    }
  }

  if (slots.role === 'found') {
    const thing = slots.item ? `「${slots.item}」` : '物品'
    const whereText = slots.place ? `在${slots.place}` : '在哪里'
    return {
      reply: `你捡到${thing}啦，谢谢你愿意归还～不过要麻烦你先做一步：把物品信息发布到「失物招领」频道，写清是什么、${whereText}捡到的、什么时候捡到、怎么联系你。这样丢东西的同学才能在失物频道看到并直接联系你。小墙AI 没法直接替你联系失主，也没法帮你保管物品，所以发布招领动态是最快的办法～`,
      steps: [
        { agent: '调度 Agent', text: `识别为「捡到物品」：物品=${slots.item || '未说明'}，地点=${slots.place || '未说明'}，时间=${slots.time || '未说明'}` },
        { agent: '引导 Agent', text: '捡到物品需先发布招领动态，失主才能在失物频道看到并联系你' }
      ],
      result: {
        title: '建议先发布一条招领动态',
        items: [],
        action: '去发布招领动态',
        actionKey: 'publishLost',
        note: '发布时写清物品、地点、时间与联系方式；失主看到会主动联系你，小墙AI 不代管物品。'
      }
    }
  }

  const candidates = lostItems
    .map((item) => ({ ...item, ...scoreItem(item, slots) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)

  const summaryText = await callDeepSeek([
    {
      role: 'system',
      content:
        '你是校园失物招领行动 Agent。请用温暖、自然、像同学帮忙一样的口吻回复，不要生硬罗列列表。根据用户描述与候选招领信息：有候选时，告诉用户可能匹配的招领并建议进一步联系；没有候选时，先安抚，再建议把寻物信息发布到「失物招领」频道。不要编造候选中不存在的物品。' + langInstruction(lang)
    },
    {
      role: 'user',
      content: `用户描述：${message}\n抽取信息：${JSON.stringify(slots)}\n候选招领：${JSON.stringify(candidates.map((c) => ({ title: c.title, location: c.location, timeDesc: c.timeDesc, score: c.score })))}`
    }
  ])

  return {
    reply: summaryText,
    steps: [
      { agent: '调度 Agent', text: `识别为「失物寻找」：地点=${slots.place || '未说明'}，物品=${slots.item || '未说明'}，时间=${slots.time || '未说明'}` },
      { agent: '检索 Agent', text: `检索失物库 ${lostItems.length} 条，命中 ${candidates.length} 条候选` },
      { agent: '匹配 Agent', text: candidates.length ? `按地点 / 物品 / 特征加权，最高置信度 ${candidates[0].score}%` : '未找到足够相似的招领信息' }
    ],
    result: candidates.length
      ? {
          title: candidates.length ? `找到 ${candidates.length} 条候选招领` : '暂未找到匹配',
          items: candidates.map((c) => ({
            name: c.title,
            meta: `${c.location} · ${c.timeDesc} · ${c.contact}`,
            score: `${c.score}%`
          })),
          action: '匿名联系拾到人',
          note: '已生成认领话术。对方确认前，双方都看不到真实身份。'
        }
      : {
          title: '暂未找到高匹配招领',
          items: [],
          action: '发布寻物启事',
          note: '可以一键发布到失物频道，有同学捡到会第一时间通知你。'
        }
  }
}

const LANG_NAMES = {
  'zh-CN': '简体中文',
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

function langInstruction(lang) {
  const name = LANG_NAMES[lang]
  if (!name || lang === 'zh-CN') return ''
  return `\n\n语言要求：请始终使用${name}回答或生成内容，不要混用其他语言，人名、地名等专有名词可保留原文；品牌名「火洲校园墙」请保留原样不要意译。`
}

async function handleGeneral(message, caller = callDeepSeek, lang = 'zh-CN') {
  const reply = await caller([
    {
      role: 'system',
content:
        `你是火洲校园智能体，服务于「火洲校园墙」校园社区的同学。你可以回答校园生活问题、学习问题、情绪支持问题。回答要简洁、温暖、实用。

平台说明：
- 本平台是学生自发的校园信息交流社区，与任何学校官方无关，也未获得校方授权。
- 平台不掌握学校的地址、电话、学院设置、招生政策等官方信息，不要编造具体地址、电话号码、学院名称或政策条款。

如果涉及具体校内政策或官方信息，请说明“建议以学校官网和校方通知为准”，不要编造。` + langInstruction(lang)
    },
    { role: 'user', content: message }
  ])
  return {
    reply,
    steps: [{ agent: '调度 Agent', text: '已理解你的问题，正在生成回答' }],
    result: null
  }
}

function saveAgentTurn(user, conversationId, userText, assistantText) {
  const db = loadDb()
  db.agentMessages.push({ id: nextId('agent'), userId: user.id, role: 'user', text: userText, conversationId: conversationId || null, createdAt: Date.now() })
  db.agentMessages.push({ id: nextId('agent'), userId: user.id, role: 'assistant', text: assistantText, conversationId: conversationId || null, createdAt: Date.now() })
  if (conversationId) {
    const conv = db.agentConversations.find((c) => String(c.id) === String(conversationId) && c.userId === user.id)
    if (conv) {
      if (conv.name === '新聊天') {
        conv.name = userText.startsWith('[')
          ? '图片咨询'
          : userText.slice(0, 12) + (userText.length > 12 ? '…' : '')
      }
      conv.updatedAt = Date.now()
    }
  }
  saveDb()
}

const uploadsDir = join(__dirname, 'uploads')
const distDir = join(__dirname, '..', 'dist')
const AUDIT_RULES = [
  { method: 'POST', re: /^\/api\/posts$/, action: 'post_create' },
  { method: 'DELETE', re: /^\/api\/posts\/\d+$/, action: 'post_delete' },
  { method: 'POST', re: /^\/api\/posts\/\d+\/comments$/, action: 'comment_create' },
  { method: 'DELETE', re: /^\/api\/comments\/\d+$/, action: 'comment_delete' },
  { method: 'POST', re: /^\/api\/posts\/\d+\/favorite$/, action: 'favorite' },
  { method: 'POST', re: /^\/api\/posts\/\d+\/report$/, action: 'report' },
  { method: 'POST', re: /^\/api\/users\/\d+\/report$/, action: 'report' },
  { method: 'POST', re: /^\/api\/friends$/, action: 'friend_request' },
  { method: 'POST', re: /^\/api\/friends\/\d+\/accept$/, action: 'friend_accept' },
  { method: 'DELETE', re: /^\/api\/friends\/\d+$/, action: 'friend_delete' },
  { method: 'POST', re: /^\/api\/friends\/\d+\/block$/, action: 'user_block' },
  { method: 'POST', re: /^\/api\/friends\/\d+\/messages$/, action: 'message_send' },
  { method: 'PUT', re: /^\/api\/friends\/\d+\/remark$/, action: 'friend_remark' },
  { method: 'DELETE', re: /^\/api\/friends\/\d+\/messages$/, action: 'chat_clear' },
  { method: 'POST', re: /^\/api\/me\/devices\/[^/]+\/block$/, action: 'device_block' },
  { method: 'DELETE', re: /^\/api\/me\/devices\/[^/]+$/, action: 'device_kick' },
  { method: 'POST', re: /^\/api\/me\/devices\/logout-others$/, action: 'device_kick' },
  { method: 'PUT', re: /^\/api\/admin\/users\/\d+$/, action: 'admin_user_disable' },
  { method: 'POST', re: /^\/api\/admin\/feedback\/\d+$/, action: 'admin_feedback' },
  { method: 'POST', re: /^\/api\/upload$/, action: 'upload_image' },
  { method: 'POST', re: /^\/api\/upload-file$/, action: 'upload_file' }
]

function recordAudit(req, res) {
  if (!req.url || !req.url.startsWith('/api/')) return
  const method = req.method || 'GET'
  if (method === 'GET') return
  if (res.statusCode >= 400) return
  const path = req.url.split('?')[0]
  const rule = AUDIT_RULES.find((item) => item.method === method && item.re.test(path))
  if (!rule) return
  try {
    const db = loadDb()
    const user = getUserByToken(tokenFromRequest(req))
    const idMatch = path.match(/\/(?:posts|users|friends|feedback)\/(\d+)/)
    const targetId = idMatch ? Number(idMatch[1]) : 0
    const target = targetId ? db.users.find((u) => u.id === targetId) : null
    let detail = ''
    if (rule.action === 'post_create' && user) {
      const last = (db.posts || [])
        .filter((p) => p.userId === user.id)
        .sort((a, b) => b.createdAt - a.createdAt)[0]
      if (last) detail = String(last.body || '').slice(0, 80)
    } else if (rule.action === 'comment_create' && user) {
      const last = (db.comments || [])
        .filter((c) => c.userId === user.id)
        .sort((a, b) => b.createdAt - a.createdAt)[0]
      if (last) detail = String(last.body || '').slice(0, 80)
    } else if (['favorite', 'report', 'post_delete'].includes(rule.action) && targetId) {
      const post = (db.posts || []).find((p) => p.id === targetId)
      if (post) detail = String(post.body || '').slice(0, 60)
    } else if (rule.action === 'friend_request' || rule.action === 'friend_accept' || rule.action === 'friend_delete' || rule.action === 'user_block') {
      detail = target ? `对象：${target.nickname}` : `对象ID：${targetId}`
    } else if (rule.action === 'device_block' || rule.action === 'device_kick') {
      detail = path
    }
    audit(db, req, user, rule.action, detail, {
      targetUserId: target ? target.id : targetId,
      targetName: target ? target.nickname : ''
    })
    saveDb()
  } catch {
    /* 日志失败不影响主流程 */
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.webm': 'audio/webm',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
}

const TEXT_EXT = new Set(['.html', '.js', '.css', '.json', '.svg'])
const gzipCache = new Map()

function serveStatic(req, res) {
  if (req.method !== 'GET' || !existsSync(distDir)) {
    json(res, { error: 'Not Found' }, 404)
    return
  }
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
  let safePath = urlPath === '/' ? '/index.html' : urlPath
  let baseDir = distDir
  if (safePath.startsWith('/uploads/')) {
    baseDir = uploadsDir
    safePath = safePath.slice('/uploads'.length)
  }
  let filePath = join(baseDir, safePath)
  if (!filePath.startsWith(baseDir)) {
    json(res, { error: 'Forbidden' }, 403)
    return
  }
  if (!existsSync(filePath)) {
    filePath = join(distDir, 'index.html')
  }
  try {
    const stat = statSync(filePath)
    const ext = extname(filePath).toLowerCase()
    const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`
    const isUpload = baseDir === uploadsDir
    const isHashed = filePath.startsWith(join(distDir, 'assets'))
    res.setHeader('ETag', etag)
    res.setHeader('Last-Modified', stat.mtime.toUTCString())
    res.setHeader(
      'Cache-Control',
      isUpload
        ? 'public, max-age=2592000'
        : isHashed
          ? 'public, max-age=31536000, immutable'
          : 'no-cache'
    )
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, { ETag: etag })
      res.end()
      return
    }
    let content = readFileSync(filePath)
    let encoding = null
    if (
      TEXT_EXT.has(ext) &&
      content.length > 1024 &&
      /\bgzip\b/i.test(req.headers['accept-encoding'] || '')
    ) {
      const cacheKey = `${filePath}:${stat.mtimeMs}`
      let gz = gzipCache.get(cacheKey)
      if (!gz) {
        gz = gzipSync(content, { level: 6 })
        if (gzipCache.size > 60) gzipCache.clear()
        gzipCache.set(cacheKey, gz)
      }
      content = gz
      encoding = 'gzip'
    }
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': content.length,
      Vary: 'Accept-Encoding'
    }
    if (encoding) headers['Content-Encoding'] = encoding
    res.writeHead(200, headers)
    res.end(content)
  } catch {
    json(res, { error: 'Not Found' }, 404)
  }
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'SAMEORIGIN')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self' data:"
  )
  if (req.method === 'OPTIONS') {
    cors(res)
    res.writeHead(204)
    res.end()
    return
  }

  if (req.url === '/api/health' && req.method === 'GET') {
    json(res, { ok: true, hasKey: Boolean(DEEPSEEK_API_KEY), keyValid: isValidKey(DEEPSEEK_API_KEY) })
    return
  }

  if (req.url === '/api/ai/vision' && req.method === 'POST') {
    try {
      const { image, mode, question, lang } = await readBody(req)
      if (!image) {
        json(res, { error: '请提供图片' }, 400)
        return
      }
      let prompt
      if (mode === 'translate') {
        prompt = '识别图片中的所有文字，并逐行翻译：如果原文是中文，翻译成英文；如果是其他语言，翻译成简体中文。请按原文排版同时输出原文和译文。'
      } else if (mode === 'ask') {
        prompt = question && String(question).trim()
          ? String(question).trim()
          : '请描述这张图片的内容。'
      } else {
        prompt = '识别图片中的主要物品或场景：说明它是什么、可能的用途和特征。如果是校园常见物品（失物、证件、书籍、文具等）请具体点明。语气亲切简洁，150 字以内。'
      }
      const reply = await describeImage(image, prompt + langInstruction(lang))
      json(res, { reply })
    } catch (error) {
      console.error(error)
      json(res, { error: error.message || '识别失败，请稍后重试' }, 500)
    }
    return
  }

  if (req.url === '/api/agent' && req.method === 'POST') {
    try {
      const { message, scenario, image, conversationId, lang } = await readBody(req)
      if ((!message || !String(message).trim()) && !image) {
        json(res, { error: '请输入内容' }, 400)
        return
      }
      if (image) {
        const reply = await describeImage(image, (message && String(message).trim() ? String(message).trim() : '请描述这张图片的内容。') + langInstruction(lang))
        const data = { reply, steps: [{ agent: '视觉 Agent', text: '已识别并理解图片内容' }], result: null }
        const user = getUserByToken(tokenFromRequest(req))
        if (user) {
          saveAgentTurn(user, conversationId, message && String(message).trim() ? `[图片] ${String(message).trim()}` : '[发送了一张图片]', reply)
        }
        json(res, data)
        return
      }
      const isLost = scenario === 'lost' || /丢| lost |失物|招领|捡到|寻找/i.test(message)
      const user = getUserByToken(tokenFromRequest(req))
      let data
      if (isLost) {
        data = await handleLost(message.trim(), lang)
      } else if (user && user.agentProvider) {
        data = await handleGeneral(message.trim(), (msgs) => callProvider(user.agentProvider, msgs), lang)
      } else {
        data = await handleGeneral(message.trim(), callDeepSeek, lang)
      }
      if (user) {
        saveAgentTurn(user, conversationId, message.trim(), data.reply)
      }
      json(res, data)
    } catch (error) {
      console.error(error)
      json(res, { error: error.message || '智能体暂时不可用，请稍后重试' }, 500)
    }
    return
  }

  if (req.url.startsWith('/api/')) {
    const handled = await handleApi(req, res)
    if (handled) {
      recordAudit(req, res)
      return
    }
  }

  if (req.method === 'GET') {
    serveStatic(req, res)
    return
  }

  json(res, { error: 'Not Found' }, 404)
})

server.listen(PORT, '0.0.0.0', () => {
  console.log(`火洲校园墙服务已启动：http://localhost:${PORT}`)
  console.log(`前端页面：${existsSync(distDir) ? '已托管 dist' : '未找到 dist，请先 npm run build'}`)
  console.log(`DeepSeek API Key：${isValidKey(DEEPSEEK_API_KEY) ? '已配置' : '未配置，请在 server/.env 中填写'}`)
})