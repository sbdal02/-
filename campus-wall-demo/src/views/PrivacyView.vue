<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { pushToast } from '../store'

const router = useRouter()
const KEY = 'qh_privacy'

const defaults = {
  addFriend: 'verify',
  profileVisible: 'school',
  messageFrom: 'verify',
  showOnline: true,
  showCollege: true,
  showGrade: false,
  allowSearchById: true,
  allowSearchByEmail: true
}

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
  } catch {
    return { ...defaults }
  }
}

const settings = reactive(load())
const saved = ref(false)

const addFriendOptions = [
  { value: 'verify', label: '需要验证' },
  { value: 'school', label: '同校可直接添加' },
  { value: 'closed', label: '不允许添加' }
]

const profileOptions = [
  { value: 'school', label: '全校可见' },
  { value: 'friend', label: '仅好友可见' },
  { value: 'self', label: '仅自己可见' }
]

const messageOptions = [
  { value: 'verify', label: '需要验证' },
  { value: 'friend', label: '仅好友可发' },
  { value: 'closed', label: '不接收私信' }
]

const toggles = [
  { key: 'showOnline', label: '显示在线状态', desc: '好友可以看到你是否在线' },
  { key: 'showCollege', label: '向好友展示学院', desc: '关闭后好友看不到你的学院' },
  { key: 'showGrade', label: '向好友展示年级', desc: '默认关闭，保护个人信息' },
  { key: 'allowSearchById', label: '允许通过 ID 找到我', desc: '关闭后别人无法用 ID 搜索你' },
  { key: 'allowSearchByEmail', label: '允许通过邮箱找到我', desc: '关闭后别人无法用邮箱搜索你' }
]

function save() {
  localStorage.setItem(KEY, JSON.stringify(settings))
  saved.value = true
  pushToast('隐私设置已保存')
  setTimeout(() => (saved.value = false), 1200)
}
</script>

<template>
  <div class="privacy">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <strong>隐私与安全</strong>
      <button class="save" :disabled="saved" @click="save">{{ saved ? '已保存' : '保存' }}</button>
    </header>


    <section class="group">
      <p class="group-title">加好友权限</p>
      <div class="row">
        <div class="row-main">
          <strong>谁可以加我为好友</strong>
          <p>通过 ID、邮箱或二维码添加时生效</p>
        </div>
        <select v-model="settings.addFriend">
          <option v-for="opt in addFriendOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
    </section>

    <section class="group">
      <p class="group-title">资料可见范围</p>
      <div class="row">
        <div class="row-main">
          <strong>谁可以看我的资料</strong>
          <p>昵称、头像、学院、年级等</p>
        </div>
        <select v-model="settings.profileVisible">
          <option v-for="opt in profileOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
      <div v-for="item in toggles.slice(1, 3)" :key="item.key" class="row">
        <div class="row-main">
          <strong>{{ item.label }}</strong>
          <p>{{ item.desc }}</p>
        </div>
        <button class="switch" :class="{ on: settings[item.key] }" @click="settings[item.key] = !settings[item.key]">
          <i></i>
        </button>
      </div>
    </section>

    <section class="group">
      <p class="group-title">消息权限</p>
      <div class="row">
        <div class="row-main">
          <strong>谁可以给我发私信</strong>
          <p>陌生人的第一条消息需要你同意</p>
        </div>
        <select v-model="settings.messageFrom">
          <option v-for="opt in messageOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
      <div class="row">
        <div class="row-main">
          <strong>显示在线状态</strong>
          <p>好友可以看到你是否在线</p>
        </div>
        <button class="switch" :class="{ on: settings.showOnline }" @click="settings.showOnline = !settings.showOnline">
          <i></i>
        </button>
      </div>
    </section>

    <section class="group">
      <p class="group-title">被找到的方式</p>
      <div v-for="item in toggles.slice(3)" :key="item.key" class="row">
        <div class="row-main">
          <strong>{{ item.label }}</strong>
          <p>{{ item.desc }}</p>
        </div>
        <button class="switch" :class="{ on: settings[item.key] }" @click="settings[item.key] = !settings[item.key]">
          <i></i>
        </button>
      </div>
    </section>

    <section class="group">
      <p class="group-title">账号安全</p>
      <div class="row static">
        <div class="row-main">
          <strong>学号</strong>
          <p>仅自己可见，不会展示给其他同学</p>
        </div>
        <span class="locked">不可修改</span>
      </div>

    </section>

    <p class="foot">隐私设置仅保存在本机，正式上线后将同步到账号。</p>
  </div>
</template>

<style scoped>
.privacy {
  min-height: 100%;
  padding: 0 16px 24px;
  background: var(--c-bg);
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 2px 10px;
}

.nav strong {
  font-size: 16px;
}

.nav-icon {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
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

.save {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}



.group {
  margin-bottom: 12px;
  border-radius: 16px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  overflow: hidden;
}

.group-title {
  padding: 12px 14px 4px;
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  letter-spacing: 0.04em;
}

.row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-top: 1px solid var(--c-line);
}

.group-title + .row {
  border-top: none;
}

.row-main {
  flex: 1;
  min-width: 0;
}

.row-main strong {
  font-size: 13px;
  font-weight: 600;
}

.row-main p {
  font-size: 10.5px;
  line-height: 1.5;
  color: var(--c-ink-3);
  margin-top: 2px;
}

.row select {
  flex: none;
  height: 30px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  font-size: 11px;
  color: var(--c-ink-2);
}

.switch {
  flex: none;
  width: 44px;
  height: 26px;
  border-radius: 999px;
  background: var(--c-line-strong);
  padding: 3px;
  transition: background 0.18s ease;
}

.switch i {
  display: block;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: var(--c-surface);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.15);
  transition: transform 0.18s var(--ease-out);
}

.switch.on {
  background: var(--c-primary);
}

.switch.on i {
  transform: translateX(18px);
}

.locked {
  font-size: 11px;
  color: var(--c-ink-3);
}

.verified {
  font-size: 11px;
  font-weight: 700;
  color: var(--c-primary-deep);
}

.foot {
  text-align: center;
  font-size: 9.5px;
  color: var(--c-ink-3);
  margin-top: 10px;
}
</style>