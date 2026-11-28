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

function issueToken(db, userId) {
  const token = randomBytes(24).toString('hex')
  db.sessions[token] = { userId, createdAt: Date.now() }
  return token
}

export function getUserByToken(token) {
  if (!token) return null
  const db = loadDb()
  const session = db.sessions[token]
  if (!session) return null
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

export async function register({ email, password, nickname, college, major }) {
  const mail = normalizeEmail(email)
  if (!EMAIL_RE.test(mail)) throw new Error('邮箱格式不正确')
  if (!password || password.length < 6) throw new Error('密码至少 6 位')
  const db = loadDb()
  if (db.users.some((u) => u.email === mail)) throw new Error('该邮箱已注册')
  const passwordHash = await bcrypt.hash(password, 10)
  const user = {
    id: nextId('user'),
    uid: generateUid(db),
    email: mail,
    passwordHash,
    nickname: String(nickname || mail.split('@')[0]).slice(0, 20),
    avatar: String(nickname || '同').slice(0, 1),
    school: '吐鲁番职业技术学院',
    college: String(college || ''),
    major: String(major || ''),
    grade: '',
    className: '',
    studentNo: '',
    isAdmin: mail === ADMIN_EMAIL,
    createdAt: Date.now()
  }
  db.users.push(user)
  notify(db, user.id, 'welcome', '欢迎加入吐职院校园墙', `你好，${user.nickname}！欢迎加入吐职院校园墙。完善个人资料、发布第一条动态，和同学一起玩转校园吧。`)
  const token = issueToken(db, user.id)
  saveDb()
  return { token, user: publicUser(user) }
}

export async function login({ email, password }) {
  const mail = normalizeEmail(email)
  const db = loadDb()
  const user = db.users.find((u) => u.email === mail)
  if (!user) throw new Error('邮箱或密码不正确')
  const ok = await bcrypt.compare(String(password || ''), user.passwordHash)
  if (!ok) throw new Error('邮箱或密码不正确')
  if (user.disabled) throw new Error('该账号已被管理员禁用')
  applyAdmin(user)
  if (!user.uid) user.uid = generateUid(db)
  const token = issueToken(db, user.id)
  saveDb()
  return { token, user: publicUser(user) }
}

export function logout(token) {
  if (!token) return
  const db = loadDb()
  delete db.sessions[token]
  saveDb()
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
  const result = await sendVerifyCode(mail, code, purpose === 'reset' ? '找回密码' : '注册')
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