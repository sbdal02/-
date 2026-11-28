<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const devices = ref([])
const blocked = ref([])
const limit = ref(10)
const loading = ref(true)
const acting = ref('')

const others = computed(() => devices.value.filter((d) => !d.current))

function timeText(ts) {
  if (!ts) return '未知'
  const diff = Date.now() - ts
  const min = Math.floor(diff / 60000)
  if (min < 1) return '刚刚活跃'
  if (min < 60) return `${min} 分钟前活跃`
  const hour = Math.floor(min / 60)
  if (hour < 24) return `${hour} 小时前活跃`
  return `${Math.floor(hour / 24)} 天前活跃`
}

async function load() {
  loading.value = true
  try {
    const res = await api.devices()
    devices.value = res.devices || []
    blocked.value = res.blocked || []
    limit.value = res.limit || 10
  } catch (error) {
    pushToast(error.message || '加载失败', 'error')
  } finally {
    loading.value = false
  }
}

onMounted(load)

async function toggleTrust(device) {
  if (acting.value) return
  acting.value = device.id
  try {
    const next = !device.trusted
    const res = await api.trustDevice(device.id, next)
    devices.value = res.devices || []
    blocked.value = res.blocked || []
    pushToast(next ? '已标记为信任设备' : '已取消信任')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function logoutDevice(device) {
  if (acting.value) return
  if (!window.confirm(`确定让「${device.name}」退出登录吗？`)) return
  acting.value = device.id
  try {
    const res = await api.removeDevice(device.id)
    devices.value = res.devices || []
    pushToast('该设备已退出登录')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function block(device) {
  if (acting.value) return
  if (!window.confirm(`拉黑「${device.name}」后，该设备会立即下线且无法再次登录，确定吗？`)) return
  acting.value = device.id
  try {
    const res = await api.blockDevice(device.id)
    devices.value = res.devices || []
    blocked.value = res.blocked || []
    pushToast('已拉黑该设备')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  } finally {
    acting.value = ''
  }
}

async function unblock(item) {
  try {
    const res = await api.unblockDevice(item.id)
    blocked.value = res.blocked || []
    pushToast('已解除限制')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}

async function logoutOthers() {
  if (!others.value.length) {
    pushToast('没有其他登录设备')
    return
  }
  if (!window.confirm(`确定让其他 ${others.value.length} 台设备全部退出登录吗？`)) return
  try {
    const res = await api.logoutOtherDevices()
    devices.value = res.devices || []
    pushToast('其他设备已全部下线')
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}
</script>

<template>
  <div class="devices">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">登录设备管理</span>
      <span class="nav-space"></span>
    </header>

    <p class="hint">同一账号可在多台设备登录，最多保留 {{ limit }} 台。发现陌生设备请立即让它退出登录并修改密码。</p>

    <div v-if="loading" class="empty">加载中…</div>

    <template v-else>
      <section class="card">
        <div v-for="device in devices" :key="device.id" class="dev">
          <span class="dev-icon" :class="{ current: device.current }">
            <svg v-if="device.current" viewBox="0 0 24 24"><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></svg>
            <svg v-else viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M8 21h8M12 17v4" /></svg>
          </span>
          <div class="dev-main">
            <strong>
              {{ device.name }}
              <em v-if="device.current" class="tag-current">当前设备</em>
              <em v-if="device.trusted" class="tag-trust">已信任</em>
            </strong>
            <p>{{ timeText(device.lastSeenAt) }}</p>
            <div v-if="!device.current" class="dev-actions">
              <button class="mini" :disabled="acting === device.id" @click="logoutDevice(device)">退出登录</button>
              <button class="mini danger" :disabled="acting === device.id" @click="block(device)">拉黑</button>
            </div>
          </div>
          <button
            class="switch"
            :class="{ on: device.trusted }"
            :disabled="acting === device.id"
            :aria-label="device.trusted ? '取消信任' : '标记信任'"
            @click="toggleTrust(device)"
          ><i></i></button>
        </div>
        <p v-if="!devices.length" class="empty">没有登录设备记录</p>
      </section>

      <button v-if="others.length" class="wide-btn" @click="logoutOthers">退出其他所有设备（{{ others.length }}）</button>

      <template v-if="blocked.length">
        <p class="sec-title">已限制的设备</p>
        <section class="card">
          <div v-for="item in blocked" :key="item.id" class="dev blocked">
            <span class="dev-icon danger">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M6 6l12 12" /></svg>
            </span>
            <div class="dev-main">
              <strong>{{ item.name }}</strong>
              <p>该设备登录会被拒绝</p>
            </div>
            <button class="mini" @click="unblock(item)">解除</button>
          </div>
        </section>
      </template>
    </template>

    <p class="foot">信任设备只是标记，不改变登录规则；拉黑后该设备需联系管理员解除。</p>
  </div>
</template>

<style scoped>
.devices {
  padding: 10px 0 26px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 14px 12px;
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--c-glass-strong);
  border: 1px solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
}

.nav-icon svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--c-ink);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.nav-title {
  font-size: 15px;
  font-weight: 800;
}

.nav-space {
  width: 34px;
}

.hint {
  margin: 0 18px 10px;
  font-size: 10.5px;
  line-height: 1.6;
  color: var(--c-ink-3);
}

.sec-title {
  margin: 16px 18px 8px;
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
}

.card {
  margin: 0 14px;
  border-radius: 18px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.dev {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 13px 14px;
  border-bottom: 1px solid var(--c-line);
}

.dev:last-child {
  border-bottom: none;
}

.dev-icon {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 12px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  display: flex;
  align-items: center;
  justify-content: center;
}

.dev-icon svg {
  width: 19px;
  height: 19px;
  fill: none;
  stroke: var(--c-ink-2);
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.dev-icon.current {
  background: var(--c-primary-soft);
  border-color: rgba(20, 184, 166, 0.32);
}

.dev-icon.current svg {
  stroke: var(--c-primary-deep);
}

.dev-icon.danger svg {
  stroke: #e11d48;
}

.dev-main {
  flex: 1;
  min-width: 0;
}

.dev-main strong {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 13px;
  color: var(--c-ink);
}

.dev-main p {
  margin-top: 3px;
  font-size: 10.5px;
  color: var(--c-ink-3);
}

.tag-current,
.tag-trust {
  font-style: normal;
  font-size: 9px;
  font-weight: 700;
  border-radius: 5px;
  padding: 1px 5px;
}

.tag-current {
  color: var(--c-primary-deep);
  background: var(--c-primary-soft);
}

.tag-trust {
  color: #0f766e;
  background: rgba(20, 184, 166, 0.14);
}

.dev-actions {
  display: flex;
  gap: 6px;
  margin-top: 7px;
}

.mini {
  height: 24px;
  padding: 0 9px;
  border-radius: 7px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  font-size: 10.5px;
  font-weight: 600;
  color: var(--c-ink-2);
}

.mini.danger {
  color: #e11d48;
}

.mini:disabled {
  opacity: 0.55;
}

.switch {
  flex: none;
  width: 38px;
  height: 22px;
  border-radius: 999px;
  background: var(--c-line-strong);
  position: relative;
  transition: background 0.18s ease;
}

.switch i {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
  transition: left 0.18s ease;
}

.switch.on {
  background: var(--c-primary);
}

.switch.on i {
  left: 18px;
}

.wide-btn {
  display: block;
  width: calc(100% - 28px);
  height: 46px;
  margin: 14px;
  border-radius: 14px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  color: var(--c-ink);
  font-size: 13px;
  font-weight: 700;
}

.empty {
  padding: 26px 0;
  text-align: center;
  font-size: 12px;
  color: var(--c-ink-3);
}

.foot {
  margin: 14px 18px 0;
  font-size: 10px;
  line-height: 1.6;
  color: var(--c-ink-3);
}
</style>