# Figma Phone Shot

把手机截图直接传到当前 Figma 文件的 MVP 工程。

## 包含内容

- `plugin/`：Figma 插件源码和 manifest。
- `api/`：Express 后端，负责创建会话、接收图片、输出二维码和提供图片下载。
- `public/upload.html`：手机扫码后的截图上传页。
- `src/`：浏览器里的项目说明页，方便本地打开查看。

## 安装依赖

如果系统已经有 Node.js：

```bash
npm install
```

当前工作区也提供了本地 Node：

```bash
PATH=/Users/bytedance/Desktop/skill/test/.tools/node-v22.11.0-darwin-x64/bin:$PATH npm install
```

## 本地运行

```bash
npm run server:dev
```

服务默认运行在：

```text
http://localhost:3000
```

健康检查：

```text
http://localhost:3000/health
```

## 构建 Figma 插件

```bash
npm run plugin:build
```

构建产物在：

```text
dist/plugin/manifest.json
```

在 Figma 中导入：

1. 打开 Figma 桌面端或浏览器编辑器。
2. 进入 `Plugins` → `Development` → `Import plugin from manifest...`。
3. 选择 `dist/plugin/manifest.json`。
4. 打开插件后填写上传服务地址，点击“创建二维码”。

## 给别人使用

如果你想让别人打开插件就直接扫码，不要再手动输入地址，需要两步：

1. 先把后端部署到固定公网域名，例如：

```text
https://figma-shot.yourdomain.com
```

2. 再用固定地址重建插件：

```bash
PATH=/Users/bytedance/Desktop/skill/test/.tools/node-v22.11.0-darwin-x64/bin:$PATH \
npm run plugin:build:fixed -- https://figma-shot.yourdomain.com
```

这样生成出来的 `dist/plugin/manifest.json` 导入到 Figma 后，插件会默认使用这个固定服务地址，并在打开时自动生成二维码。

建议把“给别人用”的插件和“你自己本地调试”的插件分开管理。

## 部署建议

这版 MVP 的会话和图片暂存在 Node 进程内存里，所以**更适合部署到常驻 Node 服务**，例如：

- Render
- Railway
- Fly.io
- 你自己的云服务器

不建议把当前版本直接部署到 Vercel 这种无状态函数平台，否则会遇到以下问题：

- 创建 session 和上传图片可能打到不同实例
- 轮询和上传的数据不一定在同一份内存里
- 会出现二维码可生成，但上传后插件读不到图片的情况

### 用 Render 部署

项目里已经加了：

- [`render.yaml`](file:///Users/bytedance/Desktop/skill/test/figma-phone-shot/render.yaml)
- [`start` 脚本](file:///Users/bytedance/Desktop/skill/test/figma-phone-shot/package.json)
- [`.env.example`](file:///Users/bytedance/Desktop/skill/test/figma-phone-shot/.env.example)

你可以直接把 `figma-phone-shot` 仓库连到 Render，然后填这两个环境变量：

部署时建议配置环境变量：

```bash
PUBLIC_BASE_URL=https://figma-shot.yourdomain.com
SESSION_TTL_MS=1800000
```

部署后优先验证：

```text
https://figma-shot.yourdomain.com/health
https://figma-shot.yourdomain.com/upload
```

也可以直接运行：

```bash
PATH=/Users/bytedance/Desktop/skill/test/.tools/node-v22.11.0-darwin-x64/bin:$PATH \
npm run deploy:check -- https://figma-shot.yourdomain.com
```

如果这两个地址正常，再构建内置固定服务地址的插件版本。

### 用 Railway 部署

如果你更习惯 Railway，也可以直接使用：

- Build Command: `npm install`
- Start Command: `npm start`

同样需要设置：

```bash
PUBLIC_BASE_URL=https://figma-shot.yourdomain.com
SESSION_TTL_MS=1800000
```

### 关于 Vercel

项目里仍然保留了 [`vercel.json`](file:///Users/bytedance/Desktop/skill/test/figma-phone-shot/vercel.json)，主要是为了静态页面和接口路由结构完整。但在当前“内存 session”实现下，它不适合作为正式给他人使用的生产部署方案。

## 上架 Figma 市场

如果你希望把插件发布到 Figma 市场，直接看这份清单：

- [PUBLISH.md](file:///Users/bytedance/Desktop/skill/test/figma-phone-shot/PUBLISH.md)

核心原则只有一条：

- 先把后端部署成固定公网服务
- 再用固定域名构建市场版本插件

## 手机真机调试

手机通常访问不到电脑上的 `localhost`，需要公网隧道：

```bash
cloudflared tunnel --url http://localhost:3000
```

把 cloudflared 输出的 HTTPS 地址填到 Figma 插件的“上传服务地址”里。

## API

```text
POST /api/sessions
GET  /api/sessions/:id
POST /api/sessions/:id/images
GET  /api/sessions/:id/images/latest
GET  /api/qr?text=...
```

上传字段名为 `image`。图片会保存在服务内存里，默认 30 分钟后过期。

可通过环境变量调整：

```bash
SESSION_TTL_MS=1800000
PUBLIC_BASE_URL=https://your-domain.example
```
