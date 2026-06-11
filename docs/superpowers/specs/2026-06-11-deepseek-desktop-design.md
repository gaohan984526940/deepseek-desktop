# DeepSeek 桌面客户端 — 设计文档

> 日期：2026-06-11
> 状态：已确认

## 目标

一个极简的 DeepSeek 桌面聊天客户端。只做两件事：**聊天** 和 **配置 API Key**。其余功能（历史保存、多会话、登录等）一律不做。

## 技术栈

- **Electron** — 桌面外壳
- **React + TypeScript** — UI
- **Vite** — 打包构建
- DeepSeek API — `https://api.deepseek.com/chat/completions`，OpenAI 兼容格式，前端直接 `fetch` 流式调用

## 功能范围

包含：

- 聊天（流式输出，打字机效果）
- 配置 / 修改 API Key
- 模型切换：`deepseek-v4-flash`（默认）/ `deepseek-v4-pro`
- 深度思考开关（开启后请求带 `thinking: {type: "enabled"}`，思考过程折叠显示）

明确不做：

- 聊天历史持久化（关闭应用即清空）
- 多会话 / 会话列表
- 登录 / 账号体系
- 加密存储

## 界面布局（单窗口）

```
┌─────────────────────────────────────────┐
│  [模型 ▾]   [☐ 深度思考]        [⚙ 设置] │  ← 顶部栏 TopBar
├─────────────────────────────────────────┤
│                                          │
│   用户消息（右对齐）                       │
│   AI 消息（左对齐）                        │  ← 消息区 MessageList
│     ▸ 思考过程（可折叠）                   │
│                                          │
├─────────────────────────────────────────┤
│  [输入框..................]      [发送]   │  ← 输入区 InputBar
└─────────────────────────────────────────┘
```

点击 ⚙ 设置弹出模态框 SettingsModal，填写 / 修改 API Key。

## 组件拆分

| 文件 | 职责 |
|------|------|
| `electron/main.ts` | Electron 主进程，创建窗口 |
| `electron/preload.ts` | 安全桥接：读写本地 config.json（API Key） |
| `src/App.tsx` | 顶层状态：消息列表、当前模型、思考开关、设置弹窗开关 |
| `src/components/TopBar.tsx` | 模型下拉 + 深度思考开关 + 设置按钮 |
| `src/components/MessageList.tsx` | 消息列表容器，自动滚动到底 |
| `src/components/Message.tsx` | 单条消息渲染（Markdown 正文 + 可折叠思考块） |
| `src/components/InputBar.tsx` | 输入框 + 发送按钮（Enter 发送，Shift+Enter 换行） |
| `src/components/SettingsModal.tsx` | API Key 配置弹窗 |
| `src/api/deepseek.ts` | 封装流式请求，解析 SSE，分离 reasoning_content 与 content |
| `src/types.ts` | 消息、模型等类型定义 |

## 数据流

1. 用户在 InputBar 输入并发送 → 追加一条 user 消息 + 一条空的 assistant 消息到列表
2. 调用 `api/deepseek.ts`，传入完整消息历史、模型、是否思考
3. 流式读取 SSE：
   - `delta.reasoning_content` → 累加到当前 assistant 消息的 `reasoning` 字段（思考块）
   - `delta.content` → 累加到当前 assistant 消息的 `content` 字段（正文）
   - 每收到一块就更新 state，UI 实时刷新（打字机效果）
4. `[DONE]` 或流结束 → 标记该消息完成
5. 出错 → 在该 assistant 消息位置显示友好错误提示（红字）

## API 调用契约

请求：

```
POST https://api.deepseek.com/chat/completions
Authorization: Bearer <apiKey>
Content-Type: application/json

{
  "model": "deepseek-v4-flash",        // 或 deepseek-v4-pro
  "messages": [ {role, content}, ... ],
  "stream": true,
  "thinking": { "type": "enabled" }     // 仅当深度思考开启时带上
}
```

流式响应为 SSE，每行 `data: {...}`，最后 `data: [DONE]`。逐块取 `choices[0].delta.content` 和 `choices[0].delta.reasoning_content`。

## API Key 存储

- 本地文件：`%APPDATA%/deepseek-desktop/config.json`，形如 `{ "apiKey": "sk-..." }`
- 通过 preload 暴露 `window.api.getApiKey()` / `window.api.setApiKey(key)`，使用 IPC 与主进程通信，主进程负责读写文件
- 渲染进程不直接访问文件系统（`contextIsolation: true`，`nodeIntegration: false`）
- 明文存储，单机自用场景可接受（设计明确不做加密）

## 错误处理

- 发送前检查是否已配置 API Key；未配置则提示打开设置，不发请求
- 网络错误 / 非 2xx：显示状态码与错误消息
- 流式中途出错：当前消息标记为错误，用户可重新发送
- 错误信息面向用户友好，不抛裸异常

## 测试策略

- `api/deepseek.ts` 的 SSE 解析逻辑做单元测试（喂模拟 SSE 文本块，断言正确分离 content / reasoning、处理 [DONE]、处理错误）
- 组件交互以手动验证为主（聊天发送、模型切换、思考折叠、设置保存）

## 非目标（YAGNI）

- 不做主题切换 / 多语言
- 不做消息编辑 / 删除 / 复制按钮（除非后续要求）
- 不做导出
- 不做自动更新
