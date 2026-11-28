export const PROVIDER_PRESETS = [
  { key: 'deepseek', name: 'DeepSeek', tag: '国内', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
  { key: 'qwen', name: '千问（通义）', tag: '国内', baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { key: 'kimi', name: 'Kimi（月之暗面）', tag: '国内', baseUrl: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  { key: 'glm', name: 'GLM（智谱）', tag: '国内', baseUrl: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  { key: 'doubao', name: '豆包', tag: '国内', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: 'doubao-pro-32k' },
  { key: 'openai', name: 'ChatGPT', tag: '国外', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { key: 'gemini', name: 'Gemini', tag: '国外', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
  { key: 'custom', name: '自定义', tag: '', baseUrl: '', model: '' }
]

export function findPreset(key) {
  return PROVIDER_PRESETS.find((p) => p.key === key) || null
}

export function providerLabel(cfg) {
  if (!cfg) return 'DeepSeek'
  const p = findPreset(cfg.provider)
  return p ? p.name : '自定义模型'
}