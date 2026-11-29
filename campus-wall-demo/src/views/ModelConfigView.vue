<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { pushToast } from '../store'
import { api } from '../api'
import { findPreset, PROVIDER_PRESETS } from '../agentProviders'
import { smartBack } from '../navigation'

const route = useRoute()
const router = useRouter()

const preset = computed(() => findPreset(route.params.key))
const providerName = computed(() => (preset.value ? preset.value.name : '自定义模型'))

const apiKey = ref('')
const baseUrl = ref('')
const model = ref('')
const saving = ref(false)
const current = ref(null)
const loaded = ref(false)

const isActive = computed(() => current.value && current.value.provider === route.params.key)

onMounted(async () => {
  baseUrl.value = preset.value?.baseUrl || ''
  model.value = preset.value?.model || ''
  try {
    const res = await api.getAgentProvider()
    current.value = res.provider
    if (res.provider && res.provider.provider === route.params.key) {
      baseUrl.value = res.provider.baseUrl || baseUrl.value
      model.value = res.provider.model || model.value
    }
  } catch {
    /* 忽略 */
  } finally {
    loaded.value = true
  }
})

async function save() {
  if (!apiKey.value.trim()) {
    pushToast('请填写 API Key', 'error')
    return
  }
  if (!baseUrl.value.trim()) {
    pushToast('请填写接口地址', 'error')
    return
  }
  if (!model.value.trim()) {
    pushToast('请填写模型名称', 'error')
    return
  }
  saving.value = true
  try {
    await api.saveAgentProvider({
      provider: route.params.key,
      apiKey: apiKey.value.trim(),
      baseUrl: baseUrl.value.trim(),
      model: model.value.trim()
    })
    pushToast(`已启用 ${providerName.value}`)
    smartBack(router)
  } catch (error) {
    pushToast(error.message || '保存失败', 'error')
  } finally {
    saving.value = false
  }
}

async function reset() {
  try {
    await api.deleteAgentProvider()
    pushToast('已恢复默认模型（DeepSeek）')
    smartBack(router)
  } catch (error) {
    pushToast(error.message || '操作失败', 'error')
  }
}
</script>

<template>
  <div class="model-page">
    <header class="nav">
      <button class="nav-icon" aria-label="返回" @click="$back()">
        <svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <span class="nav-title">模型配置</span>
      <span class="nav-spacer"></span>
    </header>

    <section class="model-head">
      <div class="mh-main">
        <strong>{{ providerName }}</strong>
        <span v-if="preset && preset.tag" class="p-tag" :class="{ intl: preset.tag === '国外' }">{{ preset.tag }}</span>
        <span v-if="isActive" class="using">使用中</span>
      </div>
      <p class="mh-sub">填写该模型的 API Key 与接口地址，保存后小墙AI 将使用此模型对话。</p>
    </section>

    <section class="form-card">
      <label class="field">
        <span>API Key <em>（仅保存在服务器，不回显完整内容）</em></span>
        <input
          v-model="apiKey"
          type="password"
          :placeholder="isActive ? '已保存，重新填写可更换' : '粘贴你的 API Key'"
          autocomplete="off"
        />
      </label>
      <label class="field">
        <span>接口地址 Base URL</span>
        <input v-model="baseUrl" placeholder="https://example.com/v1" autocomplete="off" />
      </label>
      <label class="field">
        <span>模型名称</span>
        <input v-model="model" placeholder="例如 deepseek-chat / qwen-plus" autocomplete="off" />
      </label>
    </section>

    <button class="save-btn" :disabled="saving || !loaded" @click="save">
      {{ saving ? '保存中…' : '保存并启用' }}
    </button>

    <button v-if="isActive" class="reset-btn" @click="reset">恢复默认（DeepSeek）</button>

    <p class="tip">提示：该配置只影响小墙AI 的普通对话；识图、翻译仍由平台内置能力提供。</p>
  </div>
</template>

<style scoped>
.model-page {
  padding: 10px 0 24px;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 16px 12px;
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

.model-head {
  margin: 0 16px 12px;
  padding: 16px;
  border-radius: 18px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-card);
}

.mh-main {
  display: flex;
  align-items: center;
  gap: 8px;
}

.mh-main strong {
  font-size: 19px;
  letter-spacing: -0.01em;
}

.mh-sub {
  font-size: 11.5px;
  line-height: 1.7;
  color: var(--c-ink-3);
  margin-top: 7px;
}

.p-tag {
  font-size: 9px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--c-primary-soft);
  color: var(--c-primary-deep);
}

.p-tag.intl {
  background: rgba(124, 108, 240, 0.16);
  color: #8b7ff5;
}

.using {
  font-size: 9px;
  font-weight: 700;
  color: #059669;
}

.form-card {
  margin: 0 16px;
  padding: 15px;
  border-radius: 18px;
  background: var(--c-surface);
  border: 1px solid var(--c-line);
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 13px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field span {
  font-size: 12px;
  font-weight: 600;
  color: var(--c-ink-2);
}

.field em {
  font-style: normal;
  font-size: 10px;
  color: var(--c-ink-3);
}

.field input {
  height: 42px;
  padding: 0 13px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface-2);
  color: var(--c-ink);
  font-size: 13px;
  outline: none;
}

.field input:focus {
  border-color: var(--c-primary);
}

.save-btn {
  display: block;
  width: calc(100% - 32px);
  margin: 16px auto 0;
  height: 46px;
  border-radius: 14px;
  background: linear-gradient(135deg, var(--c-primary), var(--c-accent-2));
  color: #fff;
  font-size: 14px;
  font-weight: 700;
}

.save-btn:disabled {
  opacity: 0.6;
}

.reset-btn {
  display: block;
  width: calc(100% - 32px);
  margin: 10px auto 0;
  height: 42px;
  border-radius: 12px;
  border: 1px solid var(--c-line);
  background: var(--c-surface);
  color: var(--c-ink-2);
  font-size: 12.5px;
  font-weight: 600;
}

.tip {
  margin: 14px 20px 0;
  font-size: 10.5px;
  line-height: 1.7;
  color: var(--c-ink-3);
}
</style>