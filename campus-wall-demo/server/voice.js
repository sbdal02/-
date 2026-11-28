const BASE = 'https://maas.qianwenaiapi.com/api/v1'

import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const UPLOAD_DIR = join(import.meta.dirname, 'uploads')

function getKey() {
  return process.env.QWEN_API_KEY || ''
}

export function voiceReady() {
  return Boolean(getKey())
}

async function cacheAudio(remoteUrl, seed) {
  const hash = createHash('sha1').update(seed).digest('hex').slice(0, 20)
  const name = `tts-${hash}.wav`
  const file = join(UPLOAD_DIR, name)
  if (existsSync(file)) return `/uploads/${name}`
  const resp = await fetch(remoteUrl)
  if (!resp.ok) throw new Error(`音频下载失败（${resp.status}）`)
  const buffer = Buffer.from(await resp.arrayBuffer())
  if (!buffer.length) throw new Error('语音合成结果为空')
  if (!existsSync(UPLOAD_DIR)) mkdirSync(UPLOAD_DIR, { recursive: true })
  writeFileSync(file, buffer)
  return `/uploads/${name}`
}

export async function textToSpeech(text) {
  const key = getKey()
  if (!key) throw new Error('未配置 QWEN_API_KEY，请在后端 .env 中填写')
  const clean = String(text || '').replace(/[*#`>]/g, '').replace(/^\s*[-•]\s*/gm, '').slice(0, 1500)
  if (!clean.trim()) throw new Error('没有可朗读的文本')
  const resp = await fetch(`${BASE}/services/audio/tts/SpeechSynthesizer`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`
    },
    body: JSON.stringify({
      model: 'qwen-audio-3.1-tts-flash',
      input: {
        text: clean,
        voice: 'longanhuan_v3.1',
        format: 'wav',
        sample_rate: 24000
      }
    })
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) throw new Error(data.message || `语音合成失败（${resp.status}）`)
  const remoteUrl = data.output && data.output.audio && data.output.audio.url
  if (!remoteUrl) throw new Error('语音合成未返回音频地址')
  const url = await cacheAudio(remoteUrl, `longanhuan_v3.1|${clean}`)
  return { url }
}

export async function speechToText(dataUri, format = 'webm') {
  const key = getKey()
  if (!key) throw new Error('未配置 QWEN_API_KEY，请在后端 .env 中填写')
  if (!dataUri) throw new Error('没有收到音频数据')
  const resp = await fetch(`${BASE}/services/aigc/multimodal-generation/generation`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
      'X-DashScope-SSE': 'disable'
    },
    body: JSON.stringify({
      model: 'qwen-audio-3.1-asr-flash',
      input: {
        messages: [
          {
            role: 'user',
            content: [{ type: 'input_audio', input_audio: { data: dataUri } }]
          }
        ]
      },
      parameters: format === 'wav' ? { format, sample_rate: '16000' } : { format }
    })
  })
  const data = await resp.json().catch(() => ({}))
  if (!resp.ok) throw new Error(data.message || `语音识别失败（${resp.status}）`)
  return { text: (data.output && data.output.text) || '' }
}