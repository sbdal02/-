<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { currentUser, pushToast } from '../store'
import { api } from '../api'

const router = useRouter()
const oldPassword = ref('')
const newPassword = ref('')
const confirmPassword = ref('')
const submitting = ref(false)

async function submit() {
  if (!oldPassword.value) {
    pushToast('请输入当前密码', 'error')
    return
  }
  if (newPassword.value.length < 6) {
    pushToast('新密码至少 6 位', 'error')
    return
  }
  if (newPassword.value !== confirmPassword.value) {
    pushToast('两次输入的新密码不一致', 'error')
    return
  }
  submitting.value = true
  try {
    await api.changePassword(oldPassword.value, newPassword.value)
    pushToast('密码已更新')
    oldPassword.value = ''
    newPassword.value = ''
    confirmPassword.value = ''
  } catch (error) {
    pushToast(error.message || '修改失败', 'error')
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="security">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">账号安全</span>
      <span class="nav-spacer"></span>
    </header>

    <section class="info-card">
      <div class="row">
        <span>登录邮箱</span>
        <strong>{{ currentUser.email }}</strong>
      </div>
      <div class="row">
        <span>用户 ID</span>
        <strong>{{ currentUser.uid || '—' }}</strong>
      </div>
    </section>

    <p class="sec-title">修改密码</p>
    <section class="form-card">
      <input v-model="oldPassword" type="password" placeholder="当前密码" autocomplete="current-password" />
      <input v-model="newPassword" type="password" placeholder="新密码（至少 6 位）" autocomplete="new-password" />
      <input v-model="confirmPassword" type="password" placeholder="再次输入新密码" autocomplete="new-password" />
      <button class="submit" :disabled="submitting" @click="submit">
        {{ submitting ? '提交中…' : '确认修改' }}
      </button>
    </section>
  </div>
</template>

<style scoped>
.security {
  padding: 14px 16px 24px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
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

.nav-spacer {
  width: 34px;
}

.info-card {
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--c-line);
}

.row:last-child {
  border-bottom: none;
}

.row span {
  font-size: 12px;
  color: var(--c-ink-3);
}

.row strong {
  font-size: 13px;
  font-weight: 600;
}

.sec-title {
  font-size: 13px;
  font-weight: 800;
  margin: 20px 2px 8px;
}

.form-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 15px;
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
}

.form-card input {
  height: 42px;
  padding: 0 13px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 13.5px;
  outline: none;
}

.form-card input:focus {
  border-color: var(--c-primary);
  background: var(--c-surface);
}

.submit {
  height: 42px;
  border-radius: 12px;
  background: #1a1a1a;
  color: #fff;
  font-size: 13px;
  font-weight: 700;
  margin-top: 4px;
}

.submit:disabled {
  opacity: 0.5;
}
</style>