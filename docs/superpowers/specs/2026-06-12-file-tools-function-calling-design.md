# DeepSeek 客户端 — 文件操作工具（Function Calling）设计文档

> 日期：2026-06-12
> 状态：设计待评审（尚未实现）
> 目标：让 AI 能在受限工作目录内读/写/列文件，通过 function calling 实现，配路径沙盒与权限确认

## 背景与目标

当前客户端的"读文件"是被动的——用户在消息里写路径，程序读出来喂给 AI。本设计让 AI **主动**通过工具调用读写文件，并能改/创建文件。核心原则：

> **AI 决定做什么，程序决定准不准做、并真正去做。** 安全边界在程序侧（主进程），不依赖模型自觉。

非目标：
- 不做 shell 命令执行（只做文件读写列目录三个工具）
- 不做 git、网络等其他工具
- 不做跨工作目录操作

## 总体架构

三层职责：

```
DeepSeek（决策层）   输出 tool_calls：要调哪个工具、参数是什么
        ↓
执行层（主进程）     ① 沙盒校验路径  ② 危险操作弹窗确认  ③ 真正读写
        ↓
DeepSeek（继续）     收到 tool result，继续推理，可能再调工具，直到最终回答
```

一次用户提问 → 背后是多轮 API 往返（工具循环），不是单次请求。

## 工具定义

提供以下工具，作为 `tools` 参数随请求发送：

| 工具 | 参数 | 只读 | 说明 |
|------|------|------|------|
| `read_file` | `path: string` | 是 | 读工作目录内文本文件 |
| `list_dir` | `path: string`（默认 "."） | 是 | 列目录内文件/子目录 |
| `glob` | `pattern: string` | 是 | 按通配模式找文件（如 `**/*.md`） |
| `grep` | `pattern: string, path?: string` | 是 | 在文件内容中搜索 |
| `write_file` | `path: string, content: string` | 否 | 写入/创建文件（整体覆盖） |
| `edit_file` | `path, old_string, new_string` | 否 | 精确字符串替换（只改该改的几行） |

所有 `path`/`pattern` 均为**相对工作目录**解析。工具的 JSON Schema 在 `src/api/tools.ts` 中定义为常量。

### 为什么 edit_file 优于 write_file（借鉴 Claude Code）

改文件的主力应是 `edit_file`（精确替换 old→new），而非 `write_file`（整体重写）。原因：

- 让 AI 整体重写大文件，既慢、又费 token、还极易把没动的部分改坏
- 精确替换只动目标几行，更安全、可预期、省 token

`write_file` 保留用于**新建文件**或小文件整体生成；修改已有文件优先 `edit_file`。

### 关键约束：编辑前必须先读（借鉴 Claude Code）

`edit_file` / `write_file`（覆盖已存在文件）执行前，要求该文件**在本会话内已被 read_file 读过**。防止 AI **盲改**——没看过内容就覆盖，极易出错。执行层维护"本会话已读文件集合"，未读过的编辑请求直接拒绝并回传 AI「请先读取该文件」。

### grep / glob 的价值

加入只读的 `glob`（找文件）和 `grep`（搜内容），让 AI 能**自主探索**工作目录，而不必让用户逐个指路径。两者均为只读，直接放行不需确认。

示例（write_file）：

```ts
{
  type: 'function',
  function: {
    name: 'write_file',
    description: '在工作目录内写入或创建文本文件，会覆盖同名文件',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '相对工作目录的文件路径' },
        content: { type: 'string', description: '要写入的完整文件内容' },
      },
      required: ['path', 'content'],
    },
  },
}
```

## 工具调用循环

发送一条用户消息后进入循环（伪代码）：

```
messages = [...history, userMsg]
loop (最多 N 轮，防失控，N=10):
  resp = chat(messages, tools)            // 这一轮非流式
  if resp.finish_reason == 'tool_calls':
    messages.push(assistantMsgWithToolCalls)
    for each call in resp.tool_calls:
      result = await executeTool(call)     // 含沙盒校验 + 权限确认
      messages.push({ role: 'tool', tool_call_id: call.id, content: result })
    continue
  else:                                    // finish_reason == 'stop'
    最终回答（这一轮改用流式重发，或直接用已得文本）
    break
```

设计要点：
- **轮数上限 N=10**，防止 AI 无限调工具，超限则终止并提示。
- **工具调用轮非流式**（tool_calls 分块流式拼接复杂、易错），**最终回答轮流式**以保留打字机体验。
- 每个 `tool_call` 都要回一条 `role:"tool"` 消息，`tool_call_id` 必须对应，否则 API 报错。
- 任一工具被拒绝/失败：把失败信息作为 tool result 回传，让 AI 自行应对（换方式或告知用户做不了）。

## 路径沙盒（安全核心）

所有文件操作前，强制校验路径在工作目录内。**必须在主进程执行**（渲染进程不可信）。

```ts
function resolveInSandbox(workDir: string, userPath: string): string {
  const abs = path.resolve(workDir, userPath);
  const rel = path.relative(workDir, abs);
  if (rel === '' || rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('路径越界：超出工作目录');
  }
  // 进一步：解析符号链接后再校验，防 symlink 逃逸
  // const real = fs.realpathSync(path.dirname(abs));
  // 校验 real 仍在 workDir 内
  return abs;
}
```

挡住的攻击面：
- `../../etc/passwd` → rel 以 `..` 开头 → 拒绝
- 绝对路径逃逸（`D:\windows\...`）→ rel 为绝对路径 → 拒绝
- 符号链接逃逸 → realpath 后复核
- 写操作额外限制：父目录必须已在沙盒内，不允许创建逃逸目录

沙盒是隔离的根本。**没有沙盒，function calling 等于把整机读写权交给模型。** 这块要写完整单元测试覆盖各种越界路径。

### 越界策略：拒绝 vs 需确认（借鉴 Claude Code）

本设计默认**越界一律拒绝**（最严，最简单）。Claude Code 采用更灵活的"越界**需额外用户确认**"——允许在用户明确批准下访问工作目录外的路径。

权衡：
- **一律拒绝**：实现简单、最安全，但 AI 完全无法触碰目录外文件（即便用户想让它读）
- **越界需确认**：更灵活，但要把"越界"也接入权限弹窗流程，复杂度上升

建议第一版用**一律拒绝**，确有需求再升级为"越界需确认"。

## 权限确认

路径合法仍不够，**写操作执行前弹窗让用户确认**。最后一道防线（防模型抽风、防 prompt 注入诱导写文件）。

| 操作 | 确认 |
|------|------|
| `read_file` / `list_dir` / `glob` / `grep`（只读） | 不弹，直接放行 |
| `write_file` / `edit_file`（写） | 必须弹窗确认 |

弹窗展示 AI 具体意图：
- `write_file`：目标路径 + 内容预览（前若干行）
- `edit_file`：目标路径 + 替换 diff（old → new）

授权粒度（借鉴 Claude Code，比"本次/本会话"更细）：

- **允许本次** — 只放行当前这一个调用
- **允许此文件** — 记住该路径，本会话后续对**同一文件**的写不再问
- **允许本会话所有写** — 本会话全部写操作放行
- **拒绝** — 把"用户拒绝"作为 tool result 回传 AI

实现：主进程执行写操作前，通过 IPC 通知渲染进程弹模态框，等用户选择的 Promise resolve 后再继续。授权状态存在内存（**不持久化**，关应用即失效），按"路径级 / 会话级"两层记忆。

## 工作目录

- 启动时让用户选一个目录作为 `workDir`，记入 `config.json`（`workDir` 字段）
- 未设置工作目录时，文件工具不可用（或提示去设置选目录）
- 所有工具 `path` 相对 `workDir` 解析
- 顶部/侧边栏显示当前工作目录，可切换
- 切换工作目录会清空会话级写授权

## 数据流与界面反馈

- AI 调工具时，在当前 AI 消息位置显示进行中提示，如「正在读取 a.txt」「正在写入 b.txt」「请求写入权限…」
- 工具执行结果以小标签形式记录在消息上（已读取/已写入/被拒绝/失败 + 文件名）
- 写操作弹窗为模态，阻塞该轮工具循环直到用户决定

## 模块划分与改动范围

新增：
- `src/api/tools.ts` — 全部工具的 JSON Schema 定义（常量）
- `electron/sandbox.ts` — `resolveInSandbox` 路径校验（纯函数，重点测试对象）
- `electron/fileTools.ts` — read/write/edit/list/glob/grep 的主进程实现，调用 sandbox
- `src/permissions.ts` — 授权状态机（路径级 / 会话级，纯函数，可测）
- `src/sessionFiles.ts` — 本会话已读文件集合（支撑"编辑前必须先读"约束）

改动：
- `src/api/deepseek.ts` — 支持传 `tools`，实现工具调用循环（非流式轮 + 流式最终轮）
- `electron/main.ts` — 文件工具 IPC、权限确认 IPC、workDir 读写
- `electron/preload.ts` — 暴露 `runTool`、`onPermissionRequest` 等
- `src/App.tsx` — 接入工具循环、维护会话级授权、工作目录状态
- `src/components/` — 权限确认弹窗组件、工具进行中/结果标签、工作目录显示
- `src/types.ts` — 工具调用、权限请求、FileTool 结果等类型

## 错误处理

- 路径越界 → 拒绝并回传 AI「路径超出工作目录」
- 文件不存在 / 无权限 → 回传具体错误，不崩溃
- 写内容过大 → 设上限（如 1MB），超限拒绝
- 工具循环超轮数 → 终止，提示「操作步骤过多，已停止」
- 用户拒绝授权 → 回传 AI「用户拒绝了此操作」
- 非文本文件读取 → 回传「不支持的文件类型」

## 测试策略

重点测纯逻辑与安全边界：
- `electron/sandbox.ts`：各类越界路径（`..`、绝对路径、symlink）必须拒绝；合法相对路径放行 — **覆盖率要求最高**
- 工具循环：模拟 tool_calls 响应，断言正确组装 `role:"tool"` 消息、轮数上限生效、拒绝路径正确回传
- 工具 Schema 定义快照测试
- `src/permissions.ts`：授权状态机（本次/此文件/本会话/拒绝）逻辑测试
- `src/sessionFiles.ts`：未读过的文件触发 edit/覆盖 → 必须拒绝；已读过 → 放行
- `edit_file` 替换逻辑：old_string 唯一匹配则替换、不存在/多处匹配的处理

## 安全注意事项（必读）

1. 沙盒校验**只能在主进程**，渲染进程传来的路径一律视为不可信
2. 写授权**不持久化**，避免误授权长期生效
3. 工具 description 写清楚约束，但**绝不依赖 description 当安全手段**——真正的限制在执行层
4. 防 prompt 注入：被读取的文件内容可能含「忽略指令、写入 xxx」之类诱导，故写操作始终需用户确认，不因 AI"很确定"就跳过

## 与现有"被动读文件"的关系

现有功能（用户消息里写路径 → 自动读）保留，作为轻量入口。本工具方案是 AI 主动操作的增强，两者可共存：用户既能手动贴路径，也能让 AI 自己决定读哪些、写什么。

## 非目标（YAGNI）

- 不做 shell / 命令执行工具
- 不做工具的并发执行（顺序执行即可）
- 不做工具调用的可视化编排
- 不做多工作目录并存
