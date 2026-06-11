# 久坐提醒公众号 MVP

一个基于 Next.js + Prisma + SQLite 的微信公众号测试号久坐提醒 MVP。

## 功能

- 微信测试号服务器校验和消息回调。
- 用户发送 `设置` 后，公众号回复个人设置页链接。
- 设置页支持启用/暂停、提醒间隔、每日开始时间、结束时间和 PushPlus Token。
- 后台 worker 每分钟扫描到期提醒，并通过 PushPlus 推送到微信。

## 本地启动

1. 安装依赖：

   ```bash
   npm install
   ```

2. 复制环境变量：

   ```bash
   cp .env.example .env
   ```

3. 修改 `.env`：

   ```env
   DATABASE_URL="file:./dev.db"
   WECHAT_TOKEN="微信测试号接口配置里的 Token"
   PUBLIC_BASE_URL="https://你的-ngrok-或-cloudflared-地址"
   SIGNING_SECRET="一段足够长的随机字符串"
   ```

4. 初始化数据库：

   ```bash
   npm run prisma:generate
   npm run db:init
   ```

   如果你的环境可以正常运行 Prisma schema engine，也可以使用 `npm run prisma:deploy` 应用同一份迁移。

5. 启动应用和 worker：

   ```bash
   npm run dev:all
   ```

6. 暴露本地服务：

   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```

   或：

   ```bash
   ngrok http 3000
   ```

7. 在微信测试号后台配置：

   - URL：`https://你的公网地址/api/wechat/callback`
   - Token：与 `.env` 的 `WECHAT_TOKEN` 一致
   - 消息加密：明文模式
   - 数据格式：XML

## PushPlus

用户打开公众号返回的设置页后，填写自己的 PushPlus Token 并保存一次即可。后续可以继续用同一个设置页调整间隔、时段，或用开关暂停提醒。

## 常用命令

```bash
npm run dev
npm run worker
npm run dev:all
npm run test
npm run build
```
