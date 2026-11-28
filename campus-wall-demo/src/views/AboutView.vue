<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="about-page">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">关于</span>
      <span class="nav-spacer"></span>
    </header>

    <section class="brand-card">
      <div class="logo">吐</div>
      <h2>吐职院校园墙</h2>
      <p class="ver">TUZHIYUAN · v1.0</p>
      <p class="desc">
        面向吐鲁番职业技术学院师生的校园信息服务平台：发布动态、树洞倾诉、二手交易、失物招领，
        还有小墙AI 随时帮你办事。
      </p>
    </section>

    <section class="info-card">
      <div class="row">
        <span>服务范围</span>
        <strong>仅限本校师生（邮箱注册认证）</strong>
      </div>
      <div class="row">
        <span>内容安全</span>
        <strong>违规内容可被举报，管理员实时处置</strong>
      </div>
      <div class="row">
        <span>联系我们</span>
        <strong>通过「我的 - 意见反馈」留言</strong>
      </div>
    </section>

    <p class="foot">吐职院校园墙 · 让校园生活更好玩</p>
  </div>
</template>

<style scoped>
.about-page {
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

.brand-card {
  padding: 26px 20px;
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  text-align: center;
}

.logo {
  width: 60px;
  height: 60px;
  margin: 0 auto 12px;
  border-radius: 18px;
  background: linear-gradient(145deg, var(--c-primary), #38bdf8);
  color: #fff;
  font-size: 26px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10px 22px rgba(14, 165, 164, 0.28);
}

.brand-card h2 {
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.ver {
  font-size: 10.5px;
  letter-spacing: 0.12em;
  color: var(--c-ink-3);
  margin-top: 5px;
}

.desc {
  font-size: 12.5px;
  line-height: 1.8;
  color: var(--c-ink-2);
  margin-top: 14px;
}

.info-card {
  margin-top: 12px;
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 16px;
  border-bottom: 1px solid var(--c-line);
}

.row:last-child {
  border-bottom: none;
}

.row span {
  flex: none;
  font-size: 12px;
  color: var(--c-ink-3);
}

.row strong {
  font-size: 12px;
  font-weight: 600;
  text-align: right;
  color: var(--c-ink);
}

.foot {
  text-align: center;
  font-size: 10px;
  color: var(--c-ink-3);
  margin-top: 18px;
}
</style>