# 吐职院校园墙

吐鲁番职业技术学院校内交流平台 + 校园生活智能体。

## 技术栈

- 前端：Vue 3 + Vite，全站响应式（电脑、手机同一套页面）
- 后端：Node 原生 HTTP，同端口 3001 同时托管前端与 API
- 数据库：`server/data/db.json`（真实读写）
- 智能体：DeepSeek API，Key 仅保存在后端 `server/.env`
- 邮件：QQ 邮箱 SMTP，真实发送注册与找回密码验证码
- 图片：真实相册/拍照上传，文件保存在 `server/uploads`

## 启动

```bash
npm install
npm run build
npm run server
```

浏览器打开：`http://127.0.0.1:3001`

## 环境变量（server/.env）

```ini
DEEPSEEK_API_KEY=sk-xxx
DEEPSEEK_BASE_URL=https://api.deepseek.com
PORT=3001
SMTP_HOST=smtp.qq.com
SMTP_PORT=465
SMTP_USER=xxx@qq.com
SMTP_PASS=授权码
SMTP_FROM=xxx@qq.com
```

## 功能

- 邮箱注册、登录、验证码找回密码
- 首次完善资料，之后在「我的 → 个人信息」修改（头像上传、昵称、学院、入学年份、学号、班级）
- 发帖、评论、点赞、收藏；我的发布可编辑、删除
- 二手市场：出售、赠送、发布、联系
- 失物招领与校园智能体（失物匹配、校园问答、树洞安全、图片上传）
- 消息私信、好友（唯一 ID、邮箱/ID 搜索、二维码、好友聊天）
- 隐私与安全、社区规范
- 管理后台：用户管理、内容管理；唯一管理员 `2762992512@qq.com`

## 目录

```
server/
  index.js        服务入口与静态托管
  api.js          REST 接口
  auth.js         注册登录与认证
  db.js           db.json 数据层
  mailer.js       邮件发送
  data/           db.json 与失物库
  uploads/        用户上传图片
src/
  main.js         入口
  router.js       hash 路由
  store.js        登录状态与业务方法
  api.js          前端接口封装
  components/     通用组件
  views/          学生端页面
  views/admin/    管理后台
```

## 说明

- 全部列表与统计均来自后端真实数据，空状态不填充假数据。
- 本地运行：配置 `server/.env` 后执行 `npm run build && npm run server`，访问 `http://127.0.0.1:3001`。

## 部署（Docker，单端口 3001）

服务器需已安装 Docker 与 Compose 插件，安全组放行 3001。

```bash
# 1. 上传代码（本地执行，排除依赖与测试数据）
tar -czf release.tgz --exclude=node_modules --exclude=dist --exclude=release.tgz \
  --exclude=server/data/db.json --exclude='server/uploads/*.jpg' --exclude='server/uploads/*.png' .
scp release.tgz root@服务器IP:/opt/tuzhiyuan/
ssh root@服务器IP "mkdir -p /opt/tuzhiyuan && cd /opt/tuzhiyuan && tar -xzf release.tgz"

# 2. 服务器上配置 server/.env（密钥只在服务器保留，不进镜像）
# 3. 构建并启动
cd /opt/tuzhiyuan && docker compose up -d --build

# 4. 验证
curl http://127.0.0.1:3001/api/health
```

- 数据持久化：`campus-data` 卷存 `db.json`，`campus-uploads` 卷存用户图片；删容器不丢数据。
- 首次启动为空库，用管理员邮箱 `2762992512@qq.com` 注册即自动获得管理员权限。
- 更新版本：重新上传代码后 `docker compose up -d --build`。
- 备份：`docker cp campus-wall:/app/server/data/db.json ./db-$(date +%F).json`，图片卷同理。