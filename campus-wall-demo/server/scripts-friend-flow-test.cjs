const BASE = 'http://localhost:3001'
const stamp = Date.now()

async function api(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, data }
}

;(async () => {
  const emailA = `flow_a_${stamp}@163.com`
  const emailB = `flow_b_${stamp}@gmail.com`
  const regA = await api('/api/auth/register', { method: 'POST', body: { email: emailA, password: '123456', nickname: 'A' } })
  const regB = await api('/api/auth/register', { method: 'POST', body: { email: emailB, password: '123456', nickname: 'B' } })
  const A = { token: regA.data.token, uid: regA.data.user.uid, id: regA.data.user.id }
  const B = { token: regB.data.token, uid: regB.data.user.uid, id: regB.data.user.id }
  console.log('1. register A/B:', regA.status, regB.status)

  const add = await api('/api/friends', { method: 'POST', token: A.token, body: { uid: B.uid } })
  console.log('2. A adds B -> status:', add.data.status, '(expect pending)')

  const m1 = await api(`/api/friends/${B.id}/messages`, { method: 'POST', token: A.token, body: { body: 'msg1' } })
  const m2 = await api(`/api/friends/${B.id}/messages`, { method: 'POST', token: A.token, body: { body: 'msg2' } })
  const m3 = await api(`/api/friends/${B.id}/messages`, { method: 'POST', token: A.token, body: { body: 'msg3' } })
  console.log('3. A msg1 remaining:', m1.data.remaining, '| msg2 remaining:', m2.data.remaining, '| msg3:', m3.status, m3.data.error || 'SENT?!')

  const chatsB = await api('/api/chats', { token: B.token })
  const withA = (chatsB.data.chats || []).find((c) => c.id === A.id)
  console.log('4. B chats sees A:', Boolean(withA), '| pendingDirection:', withA && withA.pendingDirection, '| unread:', withA && withA.unread, '| isFriend:', withA && withA.isFriend)

  const b1 = await api(`/api/friends/${A.id}/messages`, { method: 'POST', token: B.token, body: { body: 'reply1' } })
  console.log('5. B reply remaining:', b1.data.remaining, '(expect 1)')

  const relBefore = await api(`/api/friends/${A.id}/messages`, { token: B.token })
  console.log('6. B relation before accept:', JSON.stringify(relBefore.data.relation))

  const accept = await api(`/api/friends/${A.id}/accept`, { method: 'POST', token: B.token })
  console.log('7. B accepts A ->', accept.status, accept.data.status)

  const m4 = await api(`/api/friends/${B.id}/messages`, { method: 'POST', token: A.token, body: { body: 'after friend 1' } })
  const m5 = await api(`/api/friends/${B.id}/messages`, { method: 'POST', token: A.token, body: { body: 'after friend 2' } })
  const m6 = await api(`/api/friends/${B.id}/messages`, { method: 'POST', token: A.token, body: { body: 'after friend 3' } })
  console.log('8. after friend A sends 3 more:', m4.status, m5.status, m6.status, '| remaining:', m6.data.remaining, '(expect null)')

  const chatsA = await api('/api/chats', { token: A.token })
  const chatA = (chatsA.data.chats || []).find((c) => c.id === B.id)
  console.log('9. A chats sees B:', Boolean(chatA), '| isFriend:', chatA && chatA.isFriend, '| unread:', chatA && chatA.unread)

  const friendsA = await api('/api/friends', { token: A.token })
  console.log('10. A friends list:', (friendsA.data.friends || []).map((f) => f.nickname), '| requests:', (friendsA.data.requests || []).length)
})()