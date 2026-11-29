<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import { currentUser, saveProfile, pushToast } from '../store'
import { api } from '../api'
import { compressImage } from '../image'
import { smartBack } from '../navigation'

const router = useRouter()
const fileInput = ref(null)
const uploading = ref(false)
const saving = ref(false)
const avatarUrl = ref(currentUser.avatar || '')

const form = ref({
  nickname: currentUser.name || '',
  studentNo: currentUser.studentNo || '',
  college: currentUser.college || '',
  major: currentUser.major || '',
  grade: currentUser.grade || '',
  className: currentUser.className || ''
})

const colleges = ['信息工程学院', '机电工程学院', '旅游学院', '化学工程学院', '师范学院', '医护学院']
const years = ['2021级', '2022级', '2023级', '2024级', '2025级', '2026级']

function pickAvatar() {
  if (fileInput.value) fileInput.value.click()
}

async function onFile(event) {
  const file = event.target.files && event.target.files[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    pushToast('请选择图片文件', 'error')
    return
  }
  if (file.size > 20 * 1024 * 1024) {
    pushToast('照片太大了，请换一张', 'error')
    return
  }
  uploading.value = true
  try {
    const dataUri = await compressImage(file, { maxSize: 512, quality: 0.8 })
    const { url } = await api.upload(dataUri)
    avatarUrl.value = url
    pushToast('头像已上传')
  } catch (error) {
    pushToast(error.message || '头像上传失败', 'error')
  } finally {
    uploading.value = false
  }
  event.target.value = ''
}

async function save() {
  if (!form.value.nickname.trim()) {
    pushToast('请填写昵称', 'error')
    return
  }
  saving.value = true
  try {
    await saveProfile({ ...form.value, avatar: avatarUrl.value })
    pushToast('资料已保存')
    smartBack(router)
  } catch (error) {
    pushToast(error.message || '保存失败', 'error')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="edit">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="$back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <strong>个人信息</strong>
      <button class="save-btn" :disabled="saving" @click="save">{{ saving ? '保存中…' : '保存' }}</button>
    </header>

    <section class="avatar-card">
      <button class="avatar-wrap" @click="pickAvatar">
        <Avatar :src="avatarUrl" :name="form.nickname" :size="84" />
        <span class="camera">
          <svg viewBox="0 0 24 24"><path d="M4 8h3l1.6-2h6.8L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="14" r="3.2" /></svg>
        </span>
      </button>
      <p class="avatar-tip">{{ uploading ? '上传中…' : '点击头像上传图片' }}</p>
      <input ref="fileInput" type="file" accept="image/*" hidden @change="onFile" />
    </section>

    <section class="form-card">
      <label class="field">
        <span>昵称</span>
        <input v-model="form.nickname" placeholder="同学怎么称呼你" maxlength="20" />
      </label>
      <label class="field">
        <span>学号</span>
        <input v-model="form.studentNo" placeholder="例如 2024010101" maxlength="30" />
      </label>
      <label class="field">
        <span>学院</span>
        <select v-model="form.college">
          <option value="" disabled>请选择学院</option>
          <option v-for="c in colleges" :key="c" :value="c">{{ c }}</option>
        </select>
      </label>
      <label class="field">
        <span>专业</span>
        <input v-model="form.major" placeholder="例如 计算机网络技术" maxlength="40" />
      </label>
      <label class="field">
        <span>入学年份</span>
        <select v-model="form.grade">
          <option value="" disabled>请选择入学年份</option>
          <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
        </select>
      </label>
      <label class="field">
        <span>班级</span>
        <input v-model="form.className" placeholder="例如 24 计网 1 班" maxlength="30" />
      </label>
    </section>

    <p class="foot">我的 ID：{{ currentUser.uid || '生成中' }} · 好友可以通过 ID 找到你</p>
  </div>
</template>

<style scoped>
.edit {
  min-height: 100%;
  padding: 0 16px 24px;
  background: var(--c-bg);
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 2px 12px;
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

.save-btn {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}

.avatar-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px;
  margin-bottom: 14px;
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.avatar-wrap {
  position: relative;
}

.camera {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--c-primary);
  border: 2px solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.camera svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: #fff;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.avatar-tip {
  margin-top: 10px;
  font-size: 11px;
  color: var(--c-ink-3);
}

.form-card {
  padding: 16px;
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.field {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 13px;
  border-radius: 12px;
  background: var(--c-surface-2);
  border: 1px solid var(--c-line);
  margin-bottom: 10px;
}

.field span {
  width: 56px;
  flex: none;
  font-size: 12px;
  font-weight: 700;
  color: var(--c-ink-2);
}

.field input,
.field select {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  outline: none;
  font-size: 13.5px;
  font-family: inherit;
  color: var(--c-ink);
}

.foot {
  text-align: center;
  font-size: 10.5px;
  color: var(--c-ink-3);
  margin-top: 14px;
}
</style>