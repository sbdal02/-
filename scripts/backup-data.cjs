const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const root = path.join(__dirname, '..')
const project = path.join(root, 'campus-wall-demo')
const outDir = path.join(root, 'backups')
const stamp = new Date()
  .toISOString()
  .replace(/[-:T]/g, '')
  .slice(0, 12)

fs.mkdirSync(outDir, { recursive: true })
const zipFile = path.join(outDir, `data-${stamp}.zip`)

const items = []
if (fs.existsSync(path.join(project, 'server', 'data'))) {
  items.push(path.join('campus-wall-demo', 'server', 'data'))
}
if (fs.existsSync(path.join(project, 'server', 'uploads'))) {
  items.push(path.join('campus-wall-demo', 'server', 'uploads'))
}
if (fs.existsSync(path.join(project, 'server', '.env'))) {
  items.push(path.join('campus-wall-demo', 'server', '.env'))
}

if (!items.length) {
  console.log('没有可备份的数据目录')
  process.exit(0)
}

try {
  execFileSync('powershell', [
    '-NoProfile',
    '-Command',
    `Compress-Archive -Path ${items.map((i) => `'${i}'`).join(',')} -DestinationPath '${zipFile}' -Force`
  ], { stdio: 'inherit' })
  console.log('数据备份完成:', zipFile, `(${(fs.statSync(zipFile).size / 1024 / 1024).toFixed(1)}MB)`)
} catch (e) {
  console.error('备份失败:', e.message)
  process.exit(1)
}