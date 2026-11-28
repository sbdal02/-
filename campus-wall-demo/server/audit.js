import { nextId } from './db.js'

const MAX_LOGS = 5000

export const AUDIT_ACTIONS = {
  register: '注册账号',
  login: '登录',
  logout: '退出登录',
  post_create: '发布动态',
  post_delete: '删除动态',
  comment_create: '发表评论',
  comment_delete: '删除评论',
  favorite: '收藏内容',
  report: '举报',
  friend_request: '发送好友申请',
  friend_accept: '通过好友申请',
  friend_delete: '删除好友',
  user_block: '拉黑用户',
  device_block: '拉黑设备',
  device_kick: '设备下线',
  admin_user_disable: '管理员禁用用户',
  admin_feedback: '处理反馈'
}

function clientIp(req) {
  if (!req) return ''
  const header = req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])
  const raw = String(header || (req.socket && req.socket.remoteAddress) || '')
  return raw.split(',')[0].trim().slice(0, 40)
}

export function audit(db, req, user, action, detail = '', extra = {}) {
  db.auditLogs = db.auditLogs || []
  db.auditLogs.push({
    id: nextId('audit'),
    at: Date.now(),
    action,
    actionName: AUDIT_ACTIONS[action] || action,
    userId: user ? user.id : extra.userId || 0,
    userName: user ? user.nickname : extra.userName || '',
    detail: String(detail || '').slice(0, 200),
    targetUserId: extra.targetUserId || 0,
    targetName: extra.targetName || '',
    ip: clientIp(req),
    ua: String((req && req.headers && req.headers['user-agent']) || '').slice(0, 120)
  })
  if (db.auditLogs.length > MAX_LOGS) {
    db.auditLogs.splice(0, db.auditLogs.length - MAX_LOGS)
  }
  return db.auditLogs[db.auditLogs.length - 1]
}