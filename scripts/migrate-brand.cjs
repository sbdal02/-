const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const dbFile = path.join(root, 'campus-wall-demo', 'server', 'data', 'db.json')
const backupDir = path.join(root, 'backups')
const OLD = '吐鲁番职业技术学院'
const NEW = '吐鲁番 · 校园版'
const apply = process.argv.includes('--apply')

if (!fs.existsSync(dbFile)) {
  console.log('未找到 db.json，跳过')
  process.exit(0)
}

const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'))
let changed = 0
for (const user of db.users || []) {
  if (user.school === OLD) {
    user.school = NEW
    changed += 1
  }
}

console.log(`用户 school 字段需迁移：${changed} 个`)
if (!changed) {
  console.log('无需迁移')
  process.exit(0)
}
if (!apply) {
  console.log('预演模式，加 --apply 执行实际写入')
  process.exit(0)
}

fs.mkdirSync(backupDir, { recursive: true })
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12)
const backupFile = path.join(backupDir, `db-before-migrate-${stamp}.json`)
fs.copyFileSync(dbFile, backupFile)
fs.writeFileSync(dbFile, JSON.stringify(db, null, 2))
console.log('已备份:', backupFile)
console.log('迁移完成:', dbFile)