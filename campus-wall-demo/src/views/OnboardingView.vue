<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { currentUser, saveProfile, pushToast } from '../store'

const router = useRouter()
const loading = ref(false)

const form = ref({
  nickname: currentUser.name || '',
  studentNo: currentUser.studentNo || '',
  college: currentUser.college || '',
  major: currentUser.major || '',
  grade: currentUser.grade || '2024级'
})

const colleges = ['信息工程学院', '机电工程学院', '旅游学院', '化学工程学院', '师范学院', '医护学院']
const grades = ['2023级', '2024级', '2025级', '2026级']

const features = [
  { icon: '✦', title: '小墙AI', desc: '说一句话，帮你找失物、查校园信息、规划复习' },
  { icon: '🛒', title: '二手市场', desc: '教材、数码、衣物，出售或免费赠送给同学' },
  { icon: '☾', title: '树洞安全', desc: '匿名表达，敏感内容自动保护，高风险转人工' }
]

async function submit() {
  if (!form.value.nickname.trim()) {
    pushToast('请填写昵称', 'error')
    return
  }
  if (!form.value.studentNo.trim()) {
    pushToast('请填写学号', 'error')
    return
  }
  if (!form.value.college) {
    pushToast('请选择学院', 'error')
    return
  }
  if (!form.value.major.trim()) {
    pushToast('请填写专业', 'error')
    return
  }
  loading.value = true
  try {
    await saveProfile({ ...form.value })
    pushToast('资料已保存，欢迎来到吐职院校园墙')
    router.replace('/m/home')
  } catch (error) {
    pushToast(error.message || '保存失败，请稍后重试', 'error')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="onboarding">
    <header class="head">
      <div class="mark">吐</div>
      <div>
        <p class="kicker">WELCOME TO TUZHIYUAN</p>
        <h1>完善资料，<br />让同学认识你。</h1>
      </div>
    </header>

    <section class="features">
      <div v-for="item in features" :key="item.title" class="feature">
        <span class="f-icon">{{ item.icon }}</span>
        <div>
          <strong>{{ item.title }}</strong>
          <p>{{ item.desc }}</p>
        </div>
      </div>
    </section>

    <section class="form-card">
      <p class="form-title">校内身份</p>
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
        <span>年级</span>
        <select v-model="form.grade">
          <option v-for="g in grades" :key="g" :value="g">{{ g }}</option>
        </select>
      </label>

      <button class="submit" :disabled="loading" @click="submit">
        {{ loading ? '保存中…' : '进入吐职院校园墙' }}
      </button>
      <p class="tip">资料仅用于校内身份展示，不会公开你的学号。</p>
    </section>
  </div>
</template>

<style scoped>
.onboarding {
  min-height: 100%;
  padding: 26px 20px 24px;
  background:
    radial-gradient(600px 300px at 100% -10%, #d9f6f0 0%, transparent 60%),
    var(--c-bg);
}

.head {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 20px;
}

.mark {
  width: 48px;
  height: 48px;
  border-radius: 15px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 22px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10px 22px rgba(14, 165, 164, 0.28);
}

.kicker {
  font-size: 10px;
  letter-spacing: 0.2em;
  color: var(--c-primary-deep);
  font-weight: 700;
  margin-bottom: 6px;
}

.head h1 {
  font-size: 24px;
  line-height: 1.18;
  letter-spacing: -0.03em;
}

.features {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-bottom: 16px;
}

.feature {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 15px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
}

.f-icon {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: 12px;
  background: var(--c-surface-2);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  color: var(--c-primary-deep);
}

.feature strong {
  font-size: 13.5px;
}

.feature p {
  font-size: 11px;
  color: var(--c-ink-3);
  margin-top: 2px;
  line-height: 1.5;
}

.form-card {
  padding: 18px;
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 10px 26px rgba(16, 48, 47, 0.05);
}

.form-title {
  font-size: 13px;
  font-weight: 800;
  color: var(--c-primary-deep);
  margin-bottom: 12px;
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
  width: 44px;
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

.submit {
  width: 100%;
  height: 46px;
  margin-top: 4px;
  border: none;
  border-radius: 13px;
  background: linear-gradient(135deg, var(--c-primary-deep), var(--c-accent-2));
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}

.submit:disabled {
  opacity: 0.7;
}

.tip {
  text-align: center;
  font-size: 10px;
  color: var(--c-ink-3);
  margin-top: 10px;
}
</style>