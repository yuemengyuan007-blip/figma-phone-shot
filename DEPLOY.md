# 部署步骤

## 目标

把 `figma-phone-shot` 部署到固定公网域名，并生成一个“打开插件直接扫码”的版本。

## 1. 部署后端服务

推荐平台：

- Render
- Railway

当前版本不推荐直接部署到 Vercel，因为 session 和图片保存在进程内存中。

### Render

1. 新建一个 Web Service
2. 连接当前项目仓库
3. Root Directory 设为 `figma-phone-shot`
4. Build Command:

```bash
npm install
```

5. Start Command:

```bash
npm start
```

6. 设置环境变量：

```bash
PUBLIC_BASE_URL=https://figma-shot.yourdomain.com
SESSION_TTL_MS=1800000
```

7. 部署完成后验证：

```text
https://figma-shot.yourdomain.com/health
https://figma-shot.yourdomain.com/upload
```

### Railway

1. 新建项目并连接仓库
2. Root Directory 设为 `figma-phone-shot`
3. 设置环境变量：

```bash
PUBLIC_BASE_URL=https://figma-shot.yourdomain.com
SESSION_TTL_MS=1800000
```

4. Railway 中配置：

```bash
Build Command: npm install
Start Command: npm start
```

5. 部署后验证同上

## 2. 生成给别人用的插件版本

在本地执行：

```bash
cd /Users/bytedance/Desktop/skill/test/figma-phone-shot
PLUGIN_DEFAULT_BASE_URL=https://figma-shot.yourdomain.com \
PATH=/Users/bytedance/Desktop/skill/test/.tools/node-v22.11.0-darwin-x64/bin:$PATH \
npm run plugin:build
```

然后导入：

```text
dist/plugin/manifest.json
```

这个版本的插件会：

- 默认使用固定服务地址
- 打开后自动生成二维码
- 普通用户不需要手动填写地址

## 3. 发布前检查

1. 打开插件，确认会自动出二维码
2. 手机扫码上传一张截图
3. Figma 中确认图片能自动插入
4. 关闭插件再重新打开，确认仍然自动出二维码
