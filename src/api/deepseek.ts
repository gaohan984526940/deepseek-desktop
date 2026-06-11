import type { ApiMessage, Model } from '../types';

const API_URL = 'https://api.deepseek.com/chat/completions';

export interface StreamChunk {
  content?: string;
  reasoning?: string;
}

export interface ChatRequest {
  apiKey: string;
  model: Model;
  messages: ApiMessage[];
  thinking: boolean;
  systemPrompt?: string; // 联网时注入的搜索上下文
  signal?: AbortSignal;
}

/**
 * 解析单行 SSE 数据，返回增量内容。
 * 输入为去掉 "data: " 前缀后的 JSON 字符串。
 * 纯函数，便于单元测试。
 */
export function parseSseData(jsonStr: string): StreamChunk | null {
  const trimmed = jsonStr.trim();
  if (trimmed === '' || trimmed === '[DONE]') return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return null;
  }

  const delta = (parsed as any)?.choices?.[0]?.delta;
  if (!delta || typeof delta !== 'object') return null;

  const chunk: StreamChunk = {};
  if (typeof delta.content === 'string' && delta.content !== '') {
    chunk.content = delta.content;
  }
  if (
    typeof delta.reasoning_content === 'string' &&
    delta.reasoning_content !== ''
  ) {
    chunk.reasoning = delta.reasoning_content;
  }

  return chunk.content !== undefined || chunk.reasoning !== undefined
    ? chunk
    : null;
}

/**
 * 从一段缓冲文本中逐行提取 SSE data 块。
 * 返回解析出的增量与剩余未处理的缓冲（不含完整行的尾部）。
 * 纯函数，便于单元测试。
 */
export function extractChunks(buffer: string): {
  chunks: StreamChunk[];
  rest: string;
} {
  const lines = buffer.split('\n');
  const rest = lines.pop() ?? ''; // 最后一段可能不完整，留到下次
  const chunks: StreamChunk[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) continue;
    const data = trimmed.slice('data:'.length);
    const chunk = parseSseData(data);
    if (chunk) chunks.push(chunk);
  }

  return { chunks, rest };
}

/**
 * 发起流式聊天请求。每收到一块增量就调用 onChunk。
 * 出错时抛出带友好信息的 Error。
 */
export async function streamChat(
  req: ChatRequest,
  onChunk: (chunk: StreamChunk) => void
): Promise<void> {
  // 联网时把搜索上下文作为 system 消息前置
  const messages: ApiMessage[] = req.systemPrompt
    ? [{ role: 'system', content: req.systemPrompt }, ...req.messages]
    : req.messages;

  const body: Record<string, unknown> = {
    model: req.model,
    messages,
    stream: true,
  };
  if (req.thinking) {
    body.thinking = { type: 'enabled' };
  }

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${req.apiKey}`,
      },
      body: JSON.stringify(body),
      signal: req.signal,
    });
  } catch (e) {
    throw new Error(`网络请求失败：${(e as Error).message}`);
  }

  if (!res.ok) {
    let detail = '';
    try {
      const errJson = await res.json();
      detail = errJson?.error?.message ?? '';
    } catch {
      /* ignore */
    }
    throw new Error(
      `请求失败（${res.status}）${detail ? '：' + detail : ''}`
    );
  }

  if (!res.body) {
    throw new Error('响应为空');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const { chunks, rest } = extractChunks(buffer);
    buffer = rest;
    for (const chunk of chunks) onChunk(chunk);
  }

  // 处理结束时残留缓冲
  if (buffer.trim()) {
    const { chunks } = extractChunks(buffer + '\n');
    for (const chunk of chunks) onChunk(chunk);
  }
}
