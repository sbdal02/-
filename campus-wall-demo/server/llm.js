import { readFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))

function loadEnv() {
  const envPath = join(__dirname, '.env')
  if (!existsSync(envPath)) return {}
  const content = readFileSync(envPath, 'utf-8')
  const env = {}
  content.split('\n').forEach((line) => {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) return
    const idx = trimmed.indexOf('=')
    if (idx > 0) env[trimmed.slice(0, idx)] = trimmed.slice(idx + 1)
  })
  return env
}

const env = loadEnv()
const API_KEY = env.DEEPSEEK_API_KEY || ''
const BASE_URL = env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com'
const MODEL = env.DEEPSEEK_MODEL || 'deepseek-chat'

export function isValidKey(key) {
  return typeof key === 'string' && key.startsWith('sk-') && key.length > 10
}

export async function callDeepSeek(messages, responseFormat) {
  if (!isValidKey(API_KEY)) {
    throw new Error('请先在 server/.env 中填写有效的 DeepSeek API Key（以 sk- 开头），保存后重启服务')
  }
  const payload = {
    model: MODEL,
    messages,
    temperature: 0.4,
    stream: false
  }
  if (responseFormat) payload.response_format = responseFormat
  const resp = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${API_KEY}`
    },
    body: JSON.stringify(payload)
  })
  if (!resp.ok) {
    const text = await resp.text()
    throw new Error(`DeepSeek API 错误 ${resp.status}: ${text}`)
  }
  const data = await resp.json()
  const content = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
  if (!content) throw new Error('模型没有返回内容')
  return content.trim()
}