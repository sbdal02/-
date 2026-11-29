<script setup>
import { onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pushToast, loginWithEmail, loginWithCode, registerWithEmail } from '../store'
import { api } from '../api'


const router = useRouter()
const mode = ref('login')
const loginBy = ref('password')
const resetMode = ref(false)
const email = ref('')
const password = ref('')
const nickname = ref('')
const code = ref('')
const newPassword = ref('')
const loading = ref(false)
const devCode = ref('')
const countdown = ref(0)
const sending = ref(false)
const resetError = ref('')
let timer = null

function normalizeEmail(raw) {
  return String(raw || '')
    .replace(/[＠]/g, '@')
    .replace(/[。．]/g, '.')
    .replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\u200B-\u200D\uFEFF\u00A0\s]/g, '')
    .toLowerCase()
}

function startCountdown(seconds = 60) {
  countdown.value = seconds
  if (timer) window.clearInterval(timer)
  timer = window.setInterval(() => {
    countdown.value = countdown.value - 1
    if (countdown.value <= 0) {
      window.clearInterval(timer)
      timer = null
    }
  }, 1000)
}

onUnmounted(() => {
  if (timer) window.clearInterval(timer)
  timer = null
})

async function submit() {
  email.value = normalizeEmail(email.value)
  if (!email.value) {
    pushToast('请填写邮箱', 'error')
    return
  }
  if (mode.value === 'register') {
    if (!password.value) {
      pushToast('请填写密码', 'error')
      return
    }
    if (!code.value.trim()) {
      pushToast('请先获取并填写邮箱验证码', 'error')
      return
    }
  } else if (loginBy.value === 'code') {
    if (!code.value.trim()) {
      pushToast('请先获取并填写邮箱验证码', 'error')
      return
    }
  } else if (!password.value) {
    pushToast('请填写密码', 'error')
    return
  }
  loading.value = true
  try {
    if (mode.value === 'login') {
      if (loginBy.value === 'code') {
        await loginWithCode(email.value.trim(), code.value.trim())
      } else {
        await loginWithEmail(email.value.trim(), password.value)
      }
      pushToast('登录成功')
      router.push('/m/home')
    } else {
      await registerWithEmail({
        email: email.value.trim(),
        password: password.value,
        nickname: nickname.value.trim(),
        code: code.value.trim()
      })
      pushToast('注册成功')
      router.push('/m/onboarding')
    }
  } catch (error) {
    pushToast(error.message || '操作失败，请稍后重试', 'error')
  } finally {
    loading.value = false
  }
}

async function sendCode() {
  if (sending.value || countdown.value > 0) return
  email.value = normalizeEmail(email.value)
  if (!email.value) {
    pushToast('请先填写邮箱', 'error')
    return
  }
  sending.value = true
  try {
    const res = await api.sendCode({ email: email.value.trim(), purpose: 'reset' })
    devCode.value = res.code || ''
    startCountdown(60)
    pushToast(res.dev ? '开发模式：验证码已显示在下方' : '验证码已发送，请注意查收（含垃圾箱）')
  } catch (error) {
    pushToast(error.message || '发送失败，请稍后重试', 'error')
  } finally {
    sending.value = false
  }
}

async function sendRegisterCode() {
  if (sending.value || countdown.value > 0) return
  email.value = normalizeEmail(email.value)
  if (!email.value) {
    pushToast('请先填写邮箱', 'error')
    return
  }
  sending.value = true
  try {
    const res = await api.sendCode({ email: email.value.trim(), purpose: 'register' })
    devCode.value = res.code || ''
    startCountdown(60)
    pushToast(res.dev ? '开发模式：验证码已显示在下方' : '验证码已发送，请注意查收（含垃圾箱）')
  } catch (error) {
    pushToast(error.message || '发送失败，请稍后重试', 'error')
  } finally {
    sending.value = false
  }
}

async function sendLoginCode() {
  if (sending.value || countdown.value > 0) return
  email.value = normalizeEmail(email.value)
  if (!email.value) {
    pushToast('请先填写邮箱', 'error')
    return
  }
  sending.value = true
  try {
    const res = await api.sendCode({ email: email.value.trim(), purpose: 'login' })
    devCode.value = res.code || ''
    startCountdown(60)
    pushToast(res.dev ? '开发模式：验证码已显示在下方' : '验证码已发送，请注意查收（含垃圾箱）')
  } catch (error) {
    pushToast(error.message || '发送失败，请稍后重试', 'error')
  } finally {
    sending.value = false
  }
}

async function doReset() {
  resetError.value = ''
  email.value = normalizeEmail(email.value)
  if (!email.value) {
    pushToast('请填写邮箱', 'error')
    return
  }
  if (!code.value) {
    pushToast('请填写验证码', 'error')
    return
  }
  if (!newPassword.value || newPassword.value.length < 6) {
    pushToast('新密码至少 6 位', 'error')
    return
  }
  loading.value = true
  try {
    await api.resetPassword({
      email: email.value.trim(),
      code: code.value,
      password: newPassword.value
    })
    pushToast('密码修改成功，请用新密码登录')
    code.value = ''
    newPassword.value = ''
    resetMode.value = false
    mode.value = 'login'
    router.replace('/m/login')
  } catch (error) {
    resetError.value = error.message || '重置失败，请检查验证码'
    pushToast(resetError.value, 'error')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login">

    <div class="brand">
      <div class="brand-mark">
        <span>火</span>
      </div>
      <div class="brand-text">
        <strong>火洲校园墙</strong>
        <span>吐鲁番 · 校园版</span>
      </div>
    </div>

    <div class="hero">
      <h1>有事，<br />上墙说</h1>
      <p class="sub">发帖、找失物、逛旧物，<br />都能被同学看到。</p>
    </div>

    <div class="panel">
      <template v-if="!resetMode">
        <div class="mode-tabs">
          <button :class="{ on: mode === 'login' }" @click="mode = 'login'">登录</button>
          <button :class="{ on: mode === 'register' }" @click="mode = 'register'">注册</button>
        </div>

        <label class="field">
          <span>邮箱</span>
          <input v-model="email" type="email" placeholder="请输入邮箱" autocomplete="email" />
        </label>
        <label v-if="mode === 'register'" class="field">
          <span>昵称</span>
          <input v-model="nickname" placeholder="同学怎么称呼你" maxlength="20" />
        </label>

        <div v-if="mode === 'login'" class="method-tabs">
          <button :class="{ on: loginBy === 'password' }" @click="loginBy = 'password'">密码登录</button>
          <button :class="{ on: loginBy === 'code' }" @click="loginBy = 'code'">验证码登录</button>
        </div>

        <label v-if="mode === 'register' || loginBy === 'password'" class="field">
          <span>密码</span>
          <input
            v-model="password"
            type="password"
            :placeholder="mode === 'register' ? '至少 6 位密码' : '请输入密码'"
            autocomplete="current-password"
          />
        </label>

        <div v-if="mode === 'login' && loginBy === 'code'" class="code-row">
          <label class="field code-field">
            <span>邮箱验证码</span>
            <input v-model="code" placeholder="6 位验证码" inputmode="numeric" maxlength="6" />
          </label>
          <button class="code-btn" :disabled="sending || countdown > 0" @click="sendLoginCode">
            {{ sending ? '发送中…' : countdown > 0 ? countdown + 's' : '获取验证码' }}
          </button>
        </div>
        <p v-if="mode === 'login' && loginBy === 'code' && devCode" class="dev-code">开发模式验证码：{{ devCode }}</p>

        <div v-if="mode === 'register'" class="code-row">
          <label class="field code-field">
            <span>邮箱验证码</span>
            <input v-model="code" placeholder="6 位验证码" inputmode="numeric" maxlength="6" />
          </label>
          <button class="code-btn" :disabled="sending || countdown > 0" @click="sendRegisterCode">
            {{ sending ? '发送中…' : countdown > 0 ? countdown + 's' : '获取验证码' }}
          </button>
        </div>
        <p v-if="mode === 'register' && devCode" class="dev-code">开发模式验证码：{{ devCode }}</p>

        <button class="btn btn-primary wide" :disabled="loading" @click="submit">
          {{ loading ? '处理中…' : mode === 'login' ? '登录' : '注册并登录' }}
        </button>

        <button class="link-btn" @click="resetMode = true">忘记密码？用邮箱验证码找回</button>
      </template>

      <template v-else>
        <button class="back-btn" @click="resetMode = false">← 返回登录</button>
        <p class="reset-title">找回密码</p>
        <label class="field">
          <span>邮箱</span>
          <input v-model="email" type="email" placeholder="注册时使用的邮箱" />
        </label>
        <div class="code-row">
          <label class="field code-field">
            <span>验证码</span>
            <input v-model="code" placeholder="6 位验证码" inputmode="numeric" maxlength="6" />
          </label>
          <button class="code-btn" :disabled="sending || countdown > 0" @click="sendCode">
            {{ sending ? '发送中…' : countdown > 0 ? countdown + 's' : '获取验证码' }}
          </button>
        </div>
        <p v-if="devCode" class="dev-code">开发模式验证码：{{ devCode }}</p>
        <label class="field">
          <span>新密码</span>
          <input v-model="newPassword" type="password" placeholder="至少 6 位" />
        </label>
        <p v-if="resetError" class="reset-error">{{ resetError }}</p>
        <button class="btn btn-primary wide" :disabled="loading" @click="doReset">
          {{ loading ? '重置中…' : '重置密码' }}
        </button>
      </template>

      <p class="foot">仅限吐鲁番职业技术学院在校学生使用</p>
    </div>
  </div>
</template>

<style scoped>
.login {
  position: relative;
  min-height: 100%;
  padding: 26px 22px;
  background:
    radial-gradient(120% 78% at 8% -6%, rgba(56, 189, 248, 0.32) 0%, rgba(13, 148, 136, 0) 56%),
    radial-gradient(92% 66% at 104% 14%, rgba(110, 231, 215, 0.26) 0%, rgba(13, 148, 136, 0) 62%),
    radial-gradient(130% 95% at 46% 108%, rgba(20, 184, 166, 0.36) 0%, rgba(12, 47, 45, 0) 68%),
    linear-gradient(168deg, #0a2f2c 0%, #0d3f3a 44%, #061e1c 100%);
  color: #eafaf7;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.brand {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
}

.brand-mark {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 12px;
  background: linear-gradient(145deg, #5eead4, #0d9488 56%, #38bdf8);
  box-shadow: 0 6px 16px rgba(45, 212, 191, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 19px;
  font-weight: 800;
}

.brand-text {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.brand-text strong {
  font-size: 14px;
  letter-spacing: 0.02em;
}

.brand-text span {
  font-size: 11px;
  color: rgba(234, 250, 247, 0.6);
}

.hero {
  position: relative;
  margin-top: 36px;
  margin-bottom: 24px;
}


.hero h1 {
  position: relative;
  font-size: 42px;
  line-height: 1.06;
  letter-spacing: -0.04em;
  font-weight: 800;
  background: linear-gradient(112deg, #ffffff 4%, #eafffb 32%, #8ef0e2 66%, #45c8da 96%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 10px 26px rgba(13, 148, 136, 0.32));
}

.sub {
  margin-top: 14px;
  font-size: 13px;
  line-height: 1.7;
  color: rgba(234, 250, 247, 0.66);
}

.panel {
  position: relative;
  margin-top: auto;
  padding: 18px;
  border-radius: 22px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(14px);
}

.mode-tabs {
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.18);
  margin-bottom: 14px;
}

.mode-tabs button {
  flex: 1;
  height: 36px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: rgba(234, 250, 247, 0.6);
  font-size: 13px;
  font-weight: 700;
}

.mode-tabs button.on {
  background: rgba(255, 255, 255, 0.16);
  color: #fff;
}

.method-tabs {
  display: flex;
  gap: 6px;
  margin: 2px 0 12px;
}

.method-tabs button {
  flex: 1;
  height: 30px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: transparent;
  color: rgba(234, 250, 247, 0.66);
  font-size: 12px;
  font-weight: 700;
}

.method-tabs button.on {
  background: rgba(94, 234, 212, 0.18);
  border-color: rgba(94, 234, 212, 0.6);
  color: #eafffb;
}

.field {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 48px;
  padding: 0 14px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.95);
  color: #10302f;
  margin-bottom: 10px;
}

.field span {
  font-size: 12px;
  color: #7b9996;
  flex: none;
  min-width: 42px;
  white-space: nowrap;
}

.field input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14px;
  font-weight: 600;
}

.code-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
  margin-bottom: 10px;
}

.code-field {
  flex: 1;
  min-width: 0;
  margin-bottom: 0;
}

.code-btn {
  flex: none;
  height: 48px;
  padding: 0 12px;
  border: 1px solid rgba(110, 231, 215, 0.5);
  border-radius: 13px;
  background: rgba(110, 231, 215, 0.14);
  color: #9af3e6;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

@media (max-width: 360px) {
  .field span {
    font-size: 11px;
  }

  .code-btn {
    padding: 0 9px;
    font-size: 11px;
  }
}

.code-btn:disabled {
  opacity: 0.55;
}

.dev-code {
  font-size: 11px;
  color: #fcd34d;
  margin: -2px 2px 10px;
}

.wide {
  width: 100%;
}

.btn-primary:disabled {
  opacity: 0.7;
}

.link-btn,
.back-btn {
  display: block;
  width: 100%;
  margin-top: 12px;
  border: none;
  background: transparent;
  color: rgba(234, 250, 247, 0.66);
  font-size: 11.5px;
  text-align: center;
}

.back-btn {
  text-align: left;
  margin: 0 0 10px;
  color: #9af3e6;
}

.reset-title {
  font-size: 17px;
  font-weight: 800;
  margin-bottom: 14px;
}

.foot {
  text-align: center;
  font-size: 9.5px;
  letter-spacing: 0.06em;
  color: rgba(234, 250, 247, 0.32);
  margin-top: 14px;
}
.reset-error {
  margin: -2px 2px 10px;
  font-size: 11.5px;
  line-height: 1.5;
  color: #fca5a5;
}
</style>