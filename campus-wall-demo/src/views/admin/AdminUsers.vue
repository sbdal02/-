<script setup>
import { computed, onMounted, ref } from 'vue'
import { currentUser, pushToast } from '../../store'
import { api } from '../../api'

const keyword = ref('')
const filter = ref('all')
const users = ref([])
const loading = ref(false)
const acting = ref(false)

const filters = [
  { key: 'all', label: '全部' },
  { key: 'normal', label: '正常' },
  { key: 'disabled', label: '已禁用' }
]

const list = computed(() => {
  let items = users.value
  if (filter.value === 'normal') items = items.filter((u) => !u.disabled)
  if (filter.value === 'disabled') items = items.filter((u) => u.disabled)
  const k = keyword.value.trim().toLowerCase()
  if (k) {
    items = items.filter((u) =>
      `${u.nickname} ${u.college} ${u.major} ${u.email} ${u.uid}`.toLowerCase().includes(k)
    )
  }
  return items
})

async function load() {
  loading.value = true
  try {
    const res = await api.adminUsers()
    users.value = res.users || []
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

const viewerIsOwner = computed(() => currentUser.role === 'owner')

async function setRole(user, role) {
  const label = role === 'admin' ? '管理员' : '普通学生'
  if (!window.confirm(`确定将「${user.nickname}」设为${label}吗？`)) return
  acting.value = true
  try {
    const res = await api.setUserRole(user.id, role)
    user.role = res.role
    user.isAdmin = res.role === 'admin'
    pushToast(role === 'admin' ? '已设为管理员' : '已取消管理员身份')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    acting.value = false
  }
}

async function toggle(user) {
  const action = user.disabled ? '恢复正常使用' : '禁用'
  if (!window.confirm(`确定要${action}用户「${user.nickname}」吗？${user.disabled ? '' : '禁用后该用户将立即退出登录，无法再使用校园墙。'}`)) return
  acting.value = true
  try {
    const res = await api.toggleUser(user.id)
    user.disabled = res.disabled
    pushToast(res.disabled ? '已禁用该用户' : '已恢复正常')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    acting.value = false
  }
}

async function remove(user) {
  if (!window.confirm(`确定要注销用户「${user.nickname}」（${user.email}）吗？\n\n注销后该账号将被彻底删除，包括其发布的动态、旧物商品、私信与好友关系，无法恢复。`)) return
  acting.value = true
  try {
    await api.deleteUser(user.id)
    users.value = users.value.filter((u) => u.id !== user.id)
    pushToast('账号已注销')
  } catch (error) {
    pushToast(error.message || '注销失败', 'error')
  } finally {
    acting.value = false
  }
}
</script>

<template>
  <div class="users-page">
    <div class="page-head">
      <div>
        <h1>用户管理</h1>
        <p>全站注册用户，可禁用异常账号，也可彻底注销账号</p>
      </div>
      <div class="head-note">
        <span>仅管理员可见</span>
        <p>共 {{ users.length }} 位用户</p>
      </div>
    </div>

    <div class="toolbar">
      <div class="filters">
        <button
          v-for="f in filters"
          :key="f.key"
          class="filter"
          :class="{ on: filter === f.key }"
          @click="filter = f.key"
        >
          {{ f.label }}
        </button>
      </div>
      <input v-model="keyword" class="search" placeholder="搜索昵称、邮箱、学院或专业" />
    </div>

    <div class="table-card">
      <table>
        <thead>
          <tr>
            <th>用户</th>
            <th>邮箱</th>
            <th>学院 / 专业</th>
            <th>状态</th>
            <th>身份</th>
            <th class="right">操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="user in list" :key="user.id">
            <td data-label="用户">
              <div class="user-cell">
                <span class="u-avatar">{{ (user.nickname || '同').slice(0, 1) }}</span>
                <div class="u-name">
                  <strong>{{ user.nickname }}</strong>
                  <span>ID：{{ user.uid || '—' }}</span>
                </div>
              </div>
            </td>
            <td class="email" data-label="邮箱">{{ user.email }}</td>
            <td data-label="学院 / 专业">{{ user.college || '未填写' }} · {{ user.major || '未填写' }}</td>
            <td data-label="状态">
              <span class="status" :class="user.disabled ? 'banned' : 'normal'">
                {{ user.disabled ? '已禁用' : '正常' }}
              </span>
            </td>
            <td data-label="身份">
              <span
                class="role-badge"
                :class="user.role === 'owner' ? 'role-official' : user.role === 'admin' ? 'role-admin' : 'role-student'"
              >
                {{ user.role === 'owner' ? '官方' : user.role === 'admin' ? '管理员' : '学生' }}
              </span>
            </td>
            <td class="right" data-label="操作">
              <template v-if="user.role !== 'owner'">
                <button v-if="viewerIsOwner && user.role !== 'admin'" class="link" :disabled="acting" @click="setRole(user, 'admin')">设为管理员</button>
                <button v-if="viewerIsOwner && user.role === 'admin'" class="link danger" :disabled="acting" @click="setRole(user, 'user')">取消管理员</button>
                <template v-if="user.role !== 'admin'">
                  <button class="link" :class="{ danger: !user.disabled }" :disabled="acting" @click="toggle(user)">
                    {{ user.disabled ? '恢复正常' : '禁用' }}
                  </button>
                  <button class="link danger" :disabled="acting" @click="remove(user)">注销账号</button>
                </template>
                <span v-else-if="!viewerIsOwner" class="no-op">仅官方可操作</span>
              </template>
              <span v-else class="no-op">官方账号不可操作</span>
            </td>
          </tr>
          <tr v-if="!list.length">
            <td colspan="6" class="empty">{{ loading ? '加载中…' : '没有匹配的用户' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.page-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 18px;
}

.page-head h1 {
  font-size: 26px;
  letter-spacing: -0.03em;
}

.page-head p {
  font-size: 13px;
  color: var(--c-ink-2);
  margin-top: 6px;
}

.head-note {
  text-align: right;
}

.head-note span {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-primary-deep);
  background: var(--c-primary-soft);
  padding: 4px 9px;
  border-radius: 6px;
}

.head-note p {
  font-size: 11.5px;
  color: var(--c-ink-3);
  margin-top: 8px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.filters {
  display: flex;
  gap: 8px;
}

.filter {
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  font-size: 13px;
  color: var(--c-ink-2);
}

.filter.on {
  background: var(--c-ink);
  border-color: var(--c-ink);
  color: #fff;
  font-weight: 700;
}

.search {
  height: 38px;
  width: 260px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  font-size: 13px;
  outline: none;
}

.search:focus {
  border-color: var(--c-primary);
}

.table-card {
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  border-radius: 16px;
  overflow: hidden;
}

table {
  width: 100%;
  border-collapse: collapse;
}

th {
  text-align: left;
  font-size: 12px;
  font-weight: 700;
  color: var(--c-ink-2);
  letter-spacing: 0.04em;
  padding: 14px 16px;
  background: var(--c-surface-2);
  border-bottom: 1px solid var(--c-line);
  white-space: nowrap;
}

td {
  padding: 14px 16px;
  font-size: 13.5px;
  color: var(--c-ink);
  border-bottom: 1px solid var(--c-line);
  vertical-align: middle;
}

tbody tr:last-child td {
  border-bottom: none;
}

tbody tr:hover {
  background: var(--c-surface-2);
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.u-avatar {
  width: 36px;
  height: 36px;
  flex: none;
  border-radius: 11px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 14px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.u-name {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.u-name strong {
  font-size: 14px;
}

.u-name span {
  font-size: 11px;
  color: var(--c-ink-3);
}

.email {
  font-variant-numeric: tabular-nums;
  color: var(--c-ink-2);
}

.status {
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 6px;
}

.status.normal {
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.status.banned {
  background: var(--c-danger-soft);
  color: var(--c-danger);
}

.right {
  text-align: right;
  white-space: nowrap;
}

.link {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--c-primary-deep);
  padding: 6px 8px;
  border-radius: 6px;
}

.link:hover {
  background: var(--c-primary-soft);
}

.link.danger {
  color: var(--c-danger);
}

.link.danger:hover {
  background: var(--c-danger-soft);
}

.link:disabled {
  opacity: 0.5;
}

.no-op {
  font-size: 12px;
  color: var(--c-ink-3);
}

.empty {
  text-align: center;
  padding: 36px 0;
  font-size: 13px;
  color: var(--c-ink-3);
}

@media (max-width: 900px) {
  .page-head {
    flex-wrap: wrap;
    gap: 10px;
  }

  .page-head h1 {
    font-size: 22px;
  }

  .toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .search {
    width: 100%;
  }

  .table-card {
    overflow: visible;
    background: transparent;
    border: none;
    border-radius: 0;
  }

  table,
  tbody {
    display: block;
    width: 100%;
  }

  thead {
    display: none;
  }

  tbody tr {
    display: block;
    background: var(--c-surface);
    border: 1px solid var(--c-line);
    border-radius: 14px;
    margin-bottom: 10px;
    padding: 4px 0;
  }

  td {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 9px 14px;
    border-bottom: 1px dashed var(--c-line);
    text-align: right;
  }

  td:last-child {
    border-bottom: none;
  }

  td::before {
    content: attr(data-label);
    flex: none;
    color: var(--c-ink-3);
    font-size: 11px;
    font-weight: 600;
  }

  td .user-cell {
    justify-content: flex-end;
  }

  td.empty {
    display: block;
    text-align: center;
    border: none;
  }

  td.empty::before {
    content: none;
  }
}
</style>