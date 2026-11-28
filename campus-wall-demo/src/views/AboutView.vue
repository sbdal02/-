<script setup>
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import pkg from '../../package.json'

const router = useRouter()
const { t } = useI18n()
const version = pkg.version || '1.0.0'
const buildDate = '2026-11-28'
</script>

<template>
  <div class="about-page">
    <header class="nav">
      <button class="nav-icon" aria-label="back" @click="router.back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">{{ t('about.title') }}</span>
      <span class="nav-spacer"></span>
    </header>

    <section class="brand-card">
      <div class="logo">火</div>
      <h2>火洲校园墙</h2>
      <p class="ver">HUOZHOU · v{{ version }}</p>
      <p class="desc">{{ t('about.feature1') }}</p>
      <div class="ver-row">
        <span>{{ t('about.version') }}</span>
        <strong>v{{ version }}</strong>
      </div>
      <div class="ver-row">
        <span>{{ t('about.build') }}</span>
        <strong>{{ buildDate }}</strong>
      </div>
    </section>

    <p class="sec-title">{{ t('about.features') }}</p>
    <section class="info-card">
      <div class="feature">
        <span class="fi">1</span>
        <p>{{ t('about.feature1') }}</p>
      </div>
      <div class="feature">
        <span class="fi">2</span>
        <p>{{ t('about.feature2') }}</p>
      </div>
      <div class="feature">
        <span class="fi">3</span>
        <p>{{ t('about.feature3') }}</p>
      </div>
    </section>

    <p class="sec-title">{{ t('about.changelog') }}</p>
    <section class="info-card">
      <div class="log">
        <span class="ver-tag">v{{ version }}</span>
        <div>
          <p>{{ t('about.change1') }}</p>
          <p>{{ t('about.change2') }}</p>
        </div>
      </div>
      <div class="log-date">{{ buildDate }}</div>
    </section>

    <p class="sec-title">{{ t('about.serviceScope') }}</p>
    <section class="info-card">
      <div class="row">
        <span>{{ t('about.serviceScope') }}</span>
        <strong>{{ t('about.serviceScopeValue') }}</strong>
      </div>
      <div class="row">
        <span>{{ t('about.contentSafety') }}</span>
        <strong>{{ t('about.contentSafetyValue') }}</strong>
      </div>
      <div class="row">
        <span>{{ t('about.contact') }}</span>
        <strong>{{ t('about.contactValue') }}</strong>
      </div>
    </section>

    <p class="foot">{{ t('about.slogan') }}</p>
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
  padding: 26px 20px 18px;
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

.ver-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed var(--c-line);
  font-size: 11.5px;
  color: var(--c-ink-3);
}

.ver-row:first-of-type {
  margin-top: 14px;
}

.ver-row strong {
  color: var(--c-ink);
  font-weight: 700;
}

.sec-title {
  margin: 18px 2px 8px;
  font-size: 11px;
  font-weight: 700;
  color: var(--c-ink-3);
  letter-spacing: 0.04em;
}

.info-card {
  border-radius: 20px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: 0 8px 24px rgba(9, 42, 40, 0.05);
  overflow: hidden;
}

.feature {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 16px;
  border-bottom: 1px solid var(--c-line);
}

.feature:last-child {
  border-bottom: none;
}

.fi {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
  font-size: 11px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

.feature p {
  font-size: 12px;
  line-height: 1.7;
  color: var(--c-ink-2);
}

.log {
  display: flex;
  gap: 10px;
  padding: 14px 16px 8px;
}

.ver-tag {
  flex: none;
  height: 20px;
  padding: 0 7px;
  border-radius: 6px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
}

.log p {
  font-size: 12px;
  line-height: 1.8;
  color: var(--c-ink-2);
}

.log p + p {
  margin-top: 4px;
}

.log-date {
  padding: 0 16px 12px;
  font-size: 10px;
  color: var(--c-ink-3);
  text-align: right;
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