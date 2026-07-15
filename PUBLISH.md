# Figma 市场发布清单

## 目标

把 `Figma Phone Shot` 从本地开发插件整理成可以提交到 Figma Community 的正式版本，并让其他用户可以搜索、安装和使用。

## 上架前的硬条件

1. 固定公网域名  
   例如：

```text
https://figma-shot.yourdomain.com
```

2. HTTPS 可用，且上传链路稳定  
   必须至少验证这些地址：

```text
/health
/upload
/privacy
/terms
```

3. Figma 账号开启两步验证  
   Figma 发布插件前要求开启 2FA。

4. 用正式域名构建插件  
   这样生成的 `manifest.json` 会把网络权限收紧到正式域名，而不是开发阶段的 `*`。

```bash
cd /Users/bytedance/Desktop/skill/test/figma-phone-shot
PATH=/Users/bytedance/Desktop/skill/test/.tools/node-v22.11.0-darwin-x64/bin:$PATH \
npm run plugin:build:fixed -- https://figma-shot.yourdomain.com
```

## 这次项目已经补到什么程度

已经具备：

- 插件主体和手机上传页
- 固定地址构建能力
- 打开插件自动出二维码
- 批量上传
- 横向自动排列
- 隐私政策模板页：`/privacy`
- 服务条款模板页：`/terms`

## 发布前必须准备的内容

### 1. 稳定服务

- 固定公网域名
- HTTPS
- 服务监控和错误日志
- 上传失败时明确提示
- 图片短期保留并自动清理

### 2. 插件资料

- 插件名称
- 一句话简介
- 详细描述
- 插件图标
- 封面图 / 演示图
- 使用说明
- 支持邮箱或支持网址

### 3. 合规材料

因为插件会处理截图，提交审核前建议准备：

- 隐私政策页面
- 服务条款页面
- 数据安全说明
- 图片保留时长说明
- 是否记录 IP / 日志 / 错误信息

## 推荐发布流程

### 第一步：先部署正式后端

部署后执行：

```bash
PATH=/Users/bytedance/Desktop/skill/test/.tools/node-v22.11.0-darwin-x64/bin:$PATH \
npm run deploy:check -- https://figma-shot.yourdomain.com
```

然后手动验证：

1. 打开插件
2. 确认自动出二维码
3. 手机扫码上传 1 张图
4. 再上传第 2 次
5. 批量上传 3 张图
6. 确认 Figma 自动插图、不会重复插图、不会长时间卡住

### 第二步：构建正式插件

```bash
PATH=/Users/bytedance/Desktop/skill/test/.tools/node-v22.11.0-darwin-x64/bin:$PATH \
npm run plugin:build:fixed -- https://figma-shot.yourdomain.com
```

产物：

```text
dist/plugin/manifest.json
```

### 第三步：在 Figma Desktop 里发布

1. 打开任意一个 Figma 文件
2. 点击左上角 Figma 菜单
3. 进入 `Plugins -> Manage plugins`
4. 找到你的开发插件
5. 点击右侧更多操作
6. 选择 `Publish`
7. 填写以下内容：
   - 名称
   - tagline
   - 描述
   - 分类 / 标签
   - 图标
   - 预览图 / 视频
   - 支持链接
   - 隐私政策链接
   - 数据安全表单
8. 提交审核

### 第四步：通过审核后发布更新

首个版本通过审核后，后续版本仍然通过 `Publish new version` 发布。  
如果没有触发额外复审，更新会比首发轻量很多。

## 别人如何搜索到你的插件

插件被审核通过后，会出现在 Figma Community。用户通常通过下面几种方式找到它：

- 搜索插件名称
- 搜索你填写的关键词 / 标签
- 从你的 Community 作者主页进入
- 从你分享的 Community 链接直接安装

所以你要特别重视：

1. 插件名称是否直观  
2. tagline 是否直接说明价值  
3. 描述里是否包含关键词，例如：
   - screenshot
   - mobile screenshot
   - upload to figma
   - phone capture
4. 预览图是否一眼能看懂“手机扫码 -> 自动进 Figma”

## 当前最容易被卡审核的点

1. 上传慢，用户感知差
2. 上传成功但没有清晰反馈
3. 处理用户截图却没有明确的隐私政策
4. 插件依赖外部服务，但没有说清楚服务地址、支持方式和数据保留策略
5. 使用 `*` 域名网络权限而不是正式域名

## 建议你正式上架前再补的最后一批内容

1. 正式插件图标和封面图
2. 更短更明确的英文标题和 tagline
3. 支持邮箱
4. 隐私政策里的真实邮箱、公司名、保留时长
5. 服务条款里的真实主体信息
6. 真机稳定性回归测试

## 最关键的一句

想上 Figma 市场，最重要的是两件事：

1. 后端必须是稳定公网服务  
2. 用户第一次体验必须顺畅到“打开插件就会用”
