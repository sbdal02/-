const BASE = 'https://maas.qianwenaiapi.com/api/v1'

function getKey() {
  return process.env.QWEN_API_KEY || ''
}

export function voiceReady() {
  return Boolean(getKey())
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
  const url = data.output && data.output.audio && data.output.audio.url
  if (!url) throw new Error('语音合成未返回音频地址')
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