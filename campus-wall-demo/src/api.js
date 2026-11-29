import { devicePayload, getDeviceId } from './device'

const TOKEN_KEY = 'qh_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json', 'X-Device-Id': getDeviceId() }
  const token = getToken()
  if (auth && token) headers.Authorization = `Bearer ${token}`
  const resp = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) throw new Error(data.error || '请求失败，请稍后重试')
  return data
}

export const api = {
  register: (payload) => request('/api/auth/register', { method: 'POST', body: { ...payload, device: devicePayload() }, auth: false }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: { ...payload, device: devicePayload() }, auth: false }),
  loginByCode: (payload) => request('/api/auth/login-code', { method: 'POST', body: { ...payload, device: devicePayload() }, auth: false }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  devices: () => request('/api/me/devices'),
  trustDevice: (id, trusted) => request(`/api/me/devices/${encodeURIComponent(id)}/trust`, { method: 'PUT', body: { trusted } }),
  blockDevice: (id) => request(`/api/me/devices/${encodeURIComponent(id)}/block`, { method: 'POST' }),
  removeDevice: (id) => request(`/api/me/devices/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  unblockDevice: (id) => request('/api/me/devices/unblock', { method: 'POST', body: { id } }),
  logoutOtherDevices: () => request('/api/me/devices/logout-others', { method: 'POST' }),
  me: () => request('/api/auth/me'),
  sendCode: (payload) => request('/api/auth/send-code', { method: 'POST', body: payload, auth: false }),
  resetPassword: (payload) => request('/api/auth/reset-password', { method: 'POST', body: payload, auth: false }),

  posts: (params = {}) => request(`/api/posts?${new URLSearchParams(params)}`),
  createPost: (payload) => request('/api/posts', { method: 'POST', body: payload }),
  likePost: (id) => request(`/api/posts/${id}/like`, { method: 'POST' }),
  toggleFavorite: (id) => request(`/api/posts/${id}/favorite`, { method: 'POST' }),
  favorites: () => request('/api/favorites'),
  likedPosts: () => request('/api/me/liked'),
  comments: (id) => request(`/api/posts/${id}/comments`),
  addComment: (id, body, anonymous, parentId, replyToName, images, mentions) =>
    request(`/api/posts/${id}/comments`, {
      method: 'POST',
      body: { body, anonymous, parentId, replyToName, images, mentions }
    }),
  compose: (payload) => request('/api/ai/compose', { method: 'POST', body: payload }),
  deleteComment: (id) => request(`/api/comments/${id}`, { method: 'DELETE' }),

  lost: (keyword = '') => request(`/api/lost?${new URLSearchParams({ keyword })}`),
  createLost: (payload) => request('/api/lost', { method: 'POST', body: payload }),

  market: (params = {}) => request(`/api/market?${new URLSearchParams(params)}`),
  createMarket: (payload) => request('/api/market', { method: 'POST', body: payload }),
  marketItem: (id) => request(`/api/market/${id}`),
  contactMarket: (id, body) => request(`/api/market/${id}/contact`, { method: 'POST', body: { body } }),
  closeMarket: (id) => request(`/api/market/${id}/close`, { method: 'POST' }),

  messages: () => request('/api/messages'),
  changePassword: (payload) => request('/api/auth/change-password', { method: 'POST', body: payload }),
  searchUsers: (q) => request(`/api/users/search?${new URLSearchParams({ q })}`),
  search: (q) => request(`/api/search?${new URLSearchParams({ q })}`),
  friends: () => request('/api/friends'),
  chats: () => request('/api/chats'),
  addFriend: (payload) => request('/api/friends', { method: 'POST', body: payload }),
  acceptFriend: (id) => request(`/api/friends/${id}/accept`, { method: 'POST' }),
  friendMessages: (id) => request(`/api/friends/${id}/messages`),
  sendFriendMessage: (id, payload) =>
    request(`/api/friends/${id}/messages`, {
      method: 'POST',
      body: typeof payload === 'string' ? { body: payload } : payload
    }),
  setRemark: (id, remark) => request(`/api/friends/${id}/remark`, { method: 'PUT', body: { remark } }),
  blockUser: (id) => request(`/api/friends/${id}/block`, { method: 'POST' }),
  unblockUser: (id) => request(`/api/friends/${id}/block`, { method: 'DELETE' }),
  deleteFriend: (id) => request(`/api/friends/${id}`, { method: 'DELETE' }),
  userProfile: (id) => request(`/api/users/${id}/profile`),
  reportUser: (id, reason) => request(`/api/users/${id}/report`, { method: 'POST', body: { reason } }),
  uploadFile: (payload) => request('/api/upload-file', { method: 'POST', body: payload }),
  setChatPrefs: (id, payload) => request(`/api/friends/${id}/prefs`, { method: 'PUT', body: payload }),
  clearChat: (id) => request(`/api/friends/${id}/messages`, { method: 'DELETE' }),
  storageStats: () => request('/api/me/storage'),
  adminLogs: (params = {}) => request(`/api/admin/logs?${new URLSearchParams(params)}`),
  readMessage: (id) => request(`/api/messages/${id}/read`, { method: 'POST' }),

  updateProfile: (payload) => request('/api/auth/profile', { method: 'PUT', body: payload }),
  agentHistory: () => request('/api/agent/history'),
  aiVision: (image, mode, question) => request('/api/ai/vision', { method: 'POST', body: { image, mode, question } }),
  myStats: () => request('/api/me/stats'),
  systemMessages: () => request('/api/system-messages'),
  readAllSystemMessages: () => request('/api/system-messages/read-all', { method: 'POST' }),
  interactions: () => request('/api/interactions'),
  readAllInteractions: () => request('/api/interactions/read-all', { method: 'POST' }),
  clearAgentHistory: () => request('/api/agent/history', { method: 'DELETE' }),
  agentConversations: () => request('/api/agent/conversations'),
  createConversation: (name) => request('/api/agent/conversations', { method: 'POST', body: { name } }),
  updateConversation: (id, patch) => request(`/api/agent/conversations/${id}`, { method: 'PATCH', body: patch }),
  conversationMessages: (id) => request(`/api/agent/conversations/${id}/messages`),
  getAgentProvider: () => request('/api/agent/provider'),
  saveAgentProvider: (cfg) => request('/api/agent/provider', { method: 'POST', body: cfg }),
  deleteAgentProvider: () => request('/api/agent/provider', { method: 'DELETE' }),
  sendFeedback: (body) => request('/api/feedback', { method: 'POST', body: { body } }),
  myFeedback: () => request('/api/feedback'),
  voiceTts: (text) => request('/api/voice/tts', { method: 'POST', body: { text } }),
  voiceAsr: (data, format) => request('/api/voice/asr', { method: 'POST', body: { data, format } }),
  clearAgent: () => request('/api/agent/clear', { method: 'POST' }),
  upload: (data) => request('/api/upload', { method: 'POST', body: { data } }),
  deletePost: (id) => request(`/api/posts/${id}`, { method: 'DELETE' }),
  updatePost: (id, payload) => request(`/api/posts/${id}`, { method: 'PUT', body: payload }),
  adminStats: () => request('/api/admin/stats'),
  adminFeedback: () => request('/api/admin/feedback'),
  deleteFeedback: (id) => request(`/api/admin/feedback/${id}`, { method: 'DELETE' }),
  adminUsers: () => request('/api/admin/users'),
  adminPosts: () => request('/api/admin/posts'),
  toggleUser: (id) => request(`/api/admin/users/${id}/toggle`, { method: 'POST' }),
  setUserRole: (id, role) => request(`/api/admin/users/${id}/role`, { method: 'POST', body: { role } }),
  deleteUser: (id) => request(`/api/admin/users/${id}`, { method: 'DELETE' }),
  adminDeletePost: (id) => request(`/api/admin/posts/${id}`, { method: 'DELETE' }),

  agent: (message, scenario) => request('/api/agent', { method: 'POST', body: { message, scenario } })
}