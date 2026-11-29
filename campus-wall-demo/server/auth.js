import bcrypt from 'bcryptjs'
import { randomBytes, randomInt } from 'node:crypto'
import { loadDb, saveDb, nextId, publicUser, ADMIN_EMAIL, generateUid } from './db.js'
import { sendVerifyCode, mailerReady } from './mailer.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizeEmail(email) {
  return String(email || '')
    .replace(/[＠]/g, '@')
    .replace(/[。．]/g, '.')
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\u200B-\u200D\uFEFF\u00A0\s]/g, '')
    .toLowerCase()
}

function notify(db, userId, type, title, body) {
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

function issueToken(db, userId, device = {}) {
  const token = randomBytes(24).toString('hex')
  db.sessions[token] = {
    userId,
    createdAt: Date.now(),
    deviceId: String(device.id || '').slice(0, 64),
    deviceName: String(device.name || '').slice(0, 60),
    lastSeenAt: Date.now(),
    trusted: false
  }
  pruneSessions(db, userId)
  return token
}

function pruneSessions(db, userId) {
  const entries = Object.entries(db.sessions || {}).filter(([, s]) => s.userId === userId)
  if (entries.length <= 10) return
  entries.sort((a, b) => (a[1].createdAt || 0) - (b[1].createdAt || 0))
  entries
    .slice(0, entries.length - 10)
    .filter(([, s]) => !s.trusted)
    .forEach(([token]) => {
      delete db.sessions[token]
    })
}

function assertDeviceAllowed(db, userId, device) {
  const deviceId = device && device.id
  if (!deviceId) return
  const blocked = (db.blockedDevices || []).some((b) => b.userId === userId && b.deviceId === deviceId)
  if (blocked) {
    throw Object.assign(new Error('该设备已被限制登录，请换用其他设备或联系管理员'), { status: 403 })
  }
}

export function getUserByToken(token) {
  if (!token) return null
  const db = loadDb()
  const session = db.sessions[token]
  if (!session) return null
  session.lastSeenAt = Date.now()
  return db.users.find((u) => u.id === session.userId) || null
}

export function tokenFromRequest(req) {
  const header = req.headers['authorization'] || ''
  if (header.startsWith('Bearer ')) return header.slice(7)
  return null
}

function applyAdmin(user) {
  if (user && user.email === ADMIN_EMAIL && !user.isAdmin) {
    user.isAdmin = true
  }
}

export async function register({ email, password, nickname, college, major, code, device }) {
  const mail = normalizeEmail(email)
  if (!EMAIL_RE.test(mail)) throw new Error('邮箱格式不正确')
  if (!password || password.length < 6) throw new Error('密码至少 6 位')
  const db = loadDb()
  if (db.users.some((u) => u.email === mail)) throw new Error('该邮箱已注册')
  const verifyStore = db.verifyCodes || {}
  const verifyRecord = verifyStore[codeKey(mail, 'register')]
  if (!verifyRecord || verifyRecord.code !== String(code || '')) throw new Error('邮箱验证码不正确，请先获取验证码')
  if (verifyRecord.expires < Date.now()) throw new Error('邮箱验证码已过期，请重新获取')
  delete verifyStore[codeKey(mail, 'register')]
  const passwordHash = await bcrypt.hash(password, 10)
  const user = {
    id: nextId('user'),
    uid: generateUid(db),
    email: mail,
    passwordHash,
    nickname: String(nickname || mail.split('@')[0]).slice(0, 20),
    avatar: String(nickname || '同').slice(0, 1),
    school: '吐鲁番 · 校园版',
    college: String(college || ''),
    major: String(major || ''),
    grade: '',
    className: '',
    studentNo: '',
    isAdmin: mail === ADMIN_EMAIL,
    createdAt: Date.now()
  }
  db.users.push(user)
  notify(db, user.id, 'welcome', '欢迎加入火洲校园墙', `你好，${user.nickname}！欢迎加入火洲校园墙。完善个人资料、发布第一条动态，和同学一起玩转校园吧。`)
  const token = issueToken(db, user.id, device)
  saveDb()
  return { token, user: publicUser(user) }
}

export async function login({ email, password, device }) {
  const mail = normalizeEmail(email)
  const db = loadDb()
  const user = db.users.find((u) => u.email === mail)
  if (!user) throw new Error('邮箱或密码不正确')
  const ok = await bcrypt.compare(String(password || ''), user.passwordHash)
  if (!ok) throw new Error('邮箱或密码不正确')
  if (user.disabled) throw new Error('该账号已被管理员禁用')
  applyAdmin(user)
  if (!user.uid) user.uid = generateUid(db)
  assertDeviceAllowed(db, user.id, device)
  const knownDevice = Object.values(db.sessions || {}).some((s) => s.userId === user.id && s.deviceId === (device && device.id))
  const token = issueToken(db, user.id, device)
  if (!knownDevice && Object.values(db.sessions || {}).filter((s) => s.userId === user.id).length > 1) {
    notify(db, user.id, 'security', '新设备登录提醒', `你的账号在「${(device && device.name) || '未知设备'}」登录。如果这不是你本人操作，请到「设置 - 登录设备管理」退出该设备并修改密码。`)
  }
  saveDb()
  return { token, user: publicUser(user) }
}

export async function loginByCode({ email, code, device }) {
  const mail = normalizeEmail(email)
  if (!EMAIL_RE.test(mail)) throw new Error('邮箱格式不正确')
  const db = loadDb()
  const key = codeKey(mail, 'login')
  const record = (db.verifyCodes || {})[key]
  if (!record || record.code !== String(code || '')) throw new Error('验证码不正确，请先获取验证码')
  if (record.expires < Date.now()) throw new Error('验证码已过期，请重新获取')
  const user = db.users.find((u) => u.email === mail)
  if (!user) throw new Error('该邮箱尚未注册，请先注册')
  if (user.disabled) throw new Error('该账号已被管理员禁用')
  delete db.verifyCodes[key]
  applyAdmin(user)
  if (!user.uid) user.uid = generateUid(db)
  assertDeviceAllowed(db, user.id, device)
  const knownDevice = Object.values(db.sessions || {}).some((s) => s.userId === user.id && s.deviceId === (device && device.id))
  const token = issueToken(db, user.id, device)
  if (!knownDevice && Object.values(db.sessions || {}).filter((s) => s.userId === user.id).length > 1) {
    notify(db, user.id, 'security', '新设备登录提醒', `你的账号在「${(device && device.name) || '未知设备'}」登录。如果这不是你本人操作，请到「设置 - 登录设备管理」退出该设备并修改密码。`)
  }
  saveDb()
  return { token, user: publicUser(user) }
}

export function logout(token) {
  if (!token) return
  const db = loadDb()
  delete db.sessions[token]
  saveDb()
}

function sessionsOf(db, userId) {
  return Object.entries(db.sessions || {}).filter(([, s]) => s.userId === userId)
}

function dropDeviceSessions(db, userId, deviceId, keepToken) {
  Object.entries(db.sessions || {}).forEach(([token, s]) => {
    if (s.userId !== userId) return
    if ((s.deviceId || '') !== deviceId) return
    if (token === keepToken) return
    delete db.sessions[token]
  })
}

export function listDevices(user, currentToken) {
  const db = loadDb()
  const map = new Map()
  for (const [token, s] of sessionsOf(db, user.id)) {
    const key = s.deviceId || `legacy-${token.slice(0, 8)}`
    const hit = map.get(key)
    const isCurrent = token === currentToken
    if (!hit) {
      map.set(key, {
        id: key,
        name: s.deviceName || '未知设备',
        createdAt: s.createdAt || 0,
        lastSeenAt: s.lastSeenAt || s.createdAt || 0,
        trusted: Boolean(s.trusted),
        current: isCurrent
      })
    } else {
      hit.lastSeenAt = Math.max(hit.lastSeenAt, s.lastSeenAt || 0)
      hit.trusted = hit.trusted || Boolean(s.trusted)
      hit.current = hit.current || isCurrent
    }
  }
  return {
    devices: [...map.values()].sort((a, b) => b.lastSeenAt - a.lastSeenAt),
    blocked: (db.blockedDevices || [])
      .filter((b) => b.userId === user.id)
      .map((b) => ({ id: b.deviceId, name: b.deviceName || '未知设备', at: b.createdAt })),
    limit: 10
  }
}

export function setDeviceTrust(user, deviceId, trusted, currentToken) {
  const db = loadDb()
  const id = String(deviceId || '')
  let found = false
  Object.values(db.sessions || {}).forEach((s) => {
    if (s.userId === user.id && (s.deviceId || '') === id) {
      s.trusted = Boolean(trusted)
      found = true
    }
  })
  if (!found) throw new Error('设备不存在或已下线')
  saveDb()
  return listDevices(user, currentToken)
}

export function removeDevice(user, deviceId, currentToken) {
  const db = loadDb()
  const id = String(deviceId || '')
  const current = db.sessions[currentToken]
  if (current && (current.deviceId || '') === id) throw new Error('当前设备请使用退出登录')
  dropDeviceSessions(db, user.id, id, currentToken)
  saveDb()
  return listDevices(user, currentToken)
}

export function blockDevice(user, deviceId, currentToken) {
  const db = loadDb()
  const id = String(deviceId || '')
  if (!id) throw new Error('设备不存在')
  const current = db.sessions[currentToken]
  if (current && (current.deviceId || '') === id) throw new Error('不能拉黑当前使用的设备')
  const hit = sessionsOf(db, user.id).find(([, s]) => (s.deviceId || '') === id)
  if (!hit) throw new Error('设备不存在或已下线')
  db.blockedDevices = db.blockedDevices || []
  if (!db.blockedDevices.some((b) => b.userId === user.id && b.deviceId === id)) {
    db.blockedDevices.push({
      userId: user.id,
      deviceId: id,
      deviceName: String(hit[1].deviceName || '').slice(0, 60),
      createdAt: Date.now()
    })
  }
  dropDeviceSessions(db, user.id, id, currentToken)
  saveDb()
  return listDevices(user, currentToken)
}

export function unblockDevice(user, deviceId, currentToken) {
  const db = loadDb()
  db.blockedDevices = (db.blockedDevices || []).filter(
    (b) => !(b.userId === user.id && b.deviceId === String(deviceId || ''))
  )
  saveDb()
  return listDevices(user, currentToken)
}

export function removeOtherDevices(user, currentToken) {
  const db = loadDb()
  Object.keys(db.sessions || {}).forEach((token) => {
    if (db.sessions[token].userId === user.id && token !== currentToken) delete db.sessions[token]
  })
  saveDb()
  return listDevices(user, currentToken)
}

export function updateProfile(user, payload) {
  const db = loadDb()
  const target = db.users.find((u) => u.id === user.id)
  if (!target) throw new Error('用户不存在')
  if (payload.nickname) target.nickname = String(payload.nickname).slice(0, 20)
  if (payload.studentNo !== undefined) target.studentNo = String(payload.studentNo).slice(0, 30)
  if (payload.college !== undefined) target.college = String(payload.college).slice(0, 40)
  if (payload.major !== undefined) target.major = String(payload.major).slice(0, 40)
  if (payload.grade !== undefined) target.grade = String(payload.grade).slice(0, 20)
  if (payload.className !== undefined) target.className = String(payload.className).slice(0, 30)
  if (payload.avatar) target.avatar = String(payload.avatar).slice(0, 200)
  saveDb()
  return publicUser(target)
}

function codeKey(email, purpose) {
  return `${normalizeEmail(email).replace(/[^a-z0-9@.]/g, '_')}_${purpose}`
}

export async function requestCode({ email, purpose = 'reset' }) {
  const mail = normalizeEmail(email)
  if (!EMAIL_RE.test(mail)) throw new Error('邮箱格式不正确')
  const db = loadDb()

  const code = String(randomInt(100000, 999999))
  db.verifyCodes[codeKey(mail, purpose)] = {
    code,
    expires: Date.now() + 10 * 60 * 1000
  }
  saveDb()
  const purposeLabel = purpose === 'reset' ? '找回密码' : purpose === 'register' ? '注册' : purpose === 'login' ? '登录' : '身份验证'
  const result = await sendVerifyCode(mail, code, purposeLabel)
  return {
    ok: true,
    dev: result.dev,
    code: result.dev ? code : undefined,
    mailerReady: mailerReady()
  }
}

export async function resetPassword({ email, code, password }) {
  const mail = normalizeEmail(email)
  if (!password || password.length < 6) throw new Error('新密码至少 6 位')
  const db = loadDb()
  const key = codeKey(mail, 'reset')
  const record = db.verifyCodes[key]
  if (!record || record.code !== String(code || '')) throw new Error('验证码不正确')
  if (record.expires < Date.now()) throw new Error('验证码已过期，请重新获取')
  const user = db.users.find((u) => u.email === mail)
  if (!user) throw new Error('该邮箱尚未注册')
  user.passwordHash = await bcrypt.hash(password, 10)
  delete db.verifyCodes[key]
  Object.keys(db.sessions).forEach((token) => {
    if (db.sessions[token].userId === user.id) delete db.sessions[token]
  })
  notify(db, user.id, 'security', '密码已重置', '你的账号密码已通过邮箱验证重置，所有设备已退出登录。如非本人操作，请立即联系我们。')
  saveDb()
  return { ok: true }
}

export async function changePassword(user, { oldPassword, newPassword }) {
  if (!newPassword || newPassword.length < 6) throw new Error('新密码至少 6 位')
  const db = loadDb()
  const target = db.users.find((u) => u.id === user.id)
  const ok = await bcrypt.compare(String(oldPassword || ''), target.passwordHash)
  if (!ok) throw new Error('原密码不正确')
  target.passwordHash = await bcrypt.hash(newPassword, 10)
  notify(db, target.id, 'security', '密码修改成功', '你的账号密码已修改成功。如非本人操作，请立即通过邮箱验证码找回密码。')
  saveDb()
  return { ok: true }
}