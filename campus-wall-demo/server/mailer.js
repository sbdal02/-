import nodemailer from 'nodemailer'

let transporter = null

function getTransporter() {
  if (transporter) return transporter
  const host = process.env.SMTP_HOST
  const user = process.env.SMTP_USER
  const pass = process.env.SMTP_PASS
  if (!host || !user || !pass) return null
  transporter = nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user, pass }
  })
  return transporter
}

export function mailerReady() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
}

export async function sendVerifyCode(email, code, purpose = '注册验证') {
  const tx = getTransporter()
  if (!tx) {
    console.log(`[开发模式] ${email} 的${purpose}验证码：${code}`)
    return { dev: true, code }
  }
  const from = process.env.SMTP_FROM || process.env.SMTP_USER
  await tx.sendMail({
    from,
    to: email,
    subject: `吐职院校园 · ${purpose}验证码`,
    text: `你的验证码是 ${code}，10 分钟内有效。如果不是本人操作，请忽略本邮件。`,
    html: `<div style="font-family:system-ui;padding:24px;background:#f4fafa">
      <h2 style="color:#0d6f68">吐职院校园 · ${purpose}</h2>
      <p>你的验证码是：</p>
      <p style="font-size:28px;font-weight:800;letter-spacing:6px;color:#0d6f68">${code}</p>
      <p style="color:#666;font-size:13px">10 分钟内有效。如果不是本人操作，请忽略本邮件。</p>
    </div>`
  })
  return { dev: false }
}