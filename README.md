<div align="center">

# 🐬 DeepSeek Desktop

**一个极简、好看的 DeepSeek 桌面聊天客户端**

基于 Electron + React + TypeScript 打造，仿 DeepSeek 官网风格，跟随系统深浅色。

<p>
  <img alt="Electron" src="https://img.shields.io/badge/Electron-31-47848F?logo=electron&logoColor=white">
  <img alt="React" src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white">
  <img alt="Tests" src="https://img.shields.io/badge/tests-85%20passed-success">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-blue">
</p>

</div>

---

## ✨ 功能特性

| | 功能 | 说明 |
|---|------|------|
| 💬 | **流式聊天** | 打字机效果，`Enter` 发送 / `Shift+Enter` 换行，发送中可中途停止 |
| 🔀 | **模型切换** | `deepseek-v4-flash`（默认）/ `deepseek-v4-pro` |
| 🧠 | **深度思考** | 开启后回答前带可折叠的「思考过程」 |
| 🌐 | **联网搜索** | 接入 Tavily，先搜索实时信息再由 DeepSeek 基于结果回答 |
| 🎭 | **角色预设** | 内置「翻译 / 润色 / 代码助手 / 总结」等 system prompt，一键切换 |
| 📄 | **文件读取** | 消息带本地文件路径时自动读取内容（txt/md、PDF、Word、Excel）作为上下文 |
| 🖼️ | **图片识别** | 上传图片经智谱 GLM-4V-Flash（免费）转写为文字后喂给 DeepSeek |
| 🎨 | **代码高亮** | 回复中的代码块语法高亮，可一键复制 |
| 📤 | **导出 Markdown** | 会话可导出为 `.md` 文件 |
| 🗂️ | **多会话** | 会话列表可切换、删除、重命名；自动保存本地，重开仍在 |
| 📦 | **上下文压缩** | 长对话超阈值时自动总结较早内容为摘要，保证不超限、不变慢 |
| 🌗 | **深浅色** | 跟随系统自动切换 |

## 🖥️ 界面

```
┌──────────┬──────────────────────────────┐
│ 新对话    │   用户消息（右，浅灰气泡）      │
│          │   AI 回复（左，无气泡平铺）     │
│ 会话列表  │     ▸ 已深度思考               │
│          ├──────────────────────────────┤
│ 设置      │  [深度思考][联网] [模型] ↑    │
└──────────┴──────────────────────────────┘
```

## 🚀 快速开始

```bash
npm install        # 安装依赖
npm run dev        # 开发模式（自动开窗口、热更新）
```

> 💡 首次使用：点左下角 **⚙ 设置** → 填入 DeepSeek API Key（在 [platform.deepseek.com](https://platform.deepseek.com) 获取）→ 保存即可聊天。

## ⚙️ 配置项（设置弹窗）

| 配置 | 说明 | 默认 / 范围 |
|------|------|------------|
| **DeepSeek API Key** | 聊天用，必填 | `sk-...`（[platform.deepseek.com](https://platform.deepseek.com) 获取） |
| **Tavily API Key** | 联网搜索用，选填 | `tvly-...`（[tavily.com](https://tavily.com) 注册，有免费额度） |
| **智谱 API Key** | 图片识别用，选填 | GLM-4V-Flash 免费（[bigmodel.cn](https://bigmodel.cn) 注册） |
| **压缩阈值** | 超过多少条消息触发压缩 | 默认 `20`，范围 `4 ~ 100` |
| **保留最近条数** | 压缩时保留多少条原文不动 | 默认 `6`，范围 `1 ~ 50`，须小于阈值 |

> 所有配置存在本机：`%APPDATA%/deepseek-desktop/config.json`

## 📦 上下文压缩机制

对话累积超过「压缩阈值」时，发送下一条前会自动：

1. 把较早的消息（保留最近 N 条）发给 V4-Flash 总结成摘要
2. 之后发给 API 的是「摘要 + 最近 N 条原文」，规模固定，长对话也不超限
3. 界面仍保留全部消息，压缩点显示「⊙ 以上对话已压缩为摘要」分隔
4. 摘要持久化，切换会话 / 重开应用都保留

## 🔨 打包

```bash
npm run build      # 打 Windows 安装包（.exe）+ 免安装版（win-unpacked）
```

> **国内网络** 若卡在下载打包工具，先设镜像：
> ```bash
> export ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
> ```
>
> ⚠️ **macOS 安装包（.dmg）必须在 Mac 上构建**（苹果限制），无法在 Windows 上生成。

产物位置：

- 📥 安装包：`dist/DeepSeek Desktop Setup x.y.z.exe`
- 🗃️ 免安装版：`dist/win-unpacked/`（双击 `DeepSeek Desktop.exe` 直接运行）

## 🧪 测试

```bash
npm test           # 运行单元测试（85 passed）
```

覆盖核心纯逻辑：SSE 流式解析、Tavily 结果格式化、会话增删改查、压缩判断与消息组装。

## 📁 项目结构

```
electron/
├── main.ts            主进程：窗口、IPC、本地存储（config / conversations）
└── preload.ts         安全桥接 window.api

src/
├── App.tsx            顶层状态与业务流程编排
├── main.tsx           渲染进程入口
├── types.ts           类型定义
├── conversations.ts   会话模型与增删改查（纯函数）
├── presets.ts         角色预设（system prompt）
├── api/
│   ├── deepseek.ts    流式聊天 + SSE 解析
│   ├── tavily.ts      联网搜索封装
│   ├── summarize.ts   上下文压缩逻辑
│   ├── glm.ts         智谱 GLM-4V-Flash 图片识别
│   ├── attachments.ts 本地文件路径提取与读取
│   └── export.ts      会话导出为 Markdown
└── components/
    ├── Sidebar.tsx        侧边栏 / 会话列表
    ├── MessageList.tsx    消息列表 / 压缩分隔
    ├── Message.tsx        单条消息渲染
    ├── CodeBlock.tsx      代码块高亮 / 复制
    ├── InputBar.tsx       输入区 / 工具按钮
    └── SettingsModal.tsx  设置弹窗
```

> 纯逻辑模块（`*.ts`）均配有同名 `*.test.ts` 单元测试。

## 🛠️ 技术栈

`Electron` · `React 18` · `TypeScript` · `Vite` · `Vitest`

## 📝 说明

- 联网搜索采用「单次先搜后答」，不使用多轮 function calling，省 token、稳定
- 仅支持 DeepSeek 官方 API（OpenAI 兼容格式，`https://api.deepseek.com`）
- API Key 本地明文存储，单机自用场景；不做加密

## 📄 License

[MIT](./LICENSE)
