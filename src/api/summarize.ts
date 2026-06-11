import type { ChatMessage, ApiMessage } from '../types';

const API_URL = 'https://api.deepseek.com/chat/completions';

// 触发压缩的消息条数阈值（默认）
export const DEFAULT_COMPACT_THRESHOLD = 20;
// 压缩时保留不动的最近消息条数（默认）
export const DEFAULT_KEEP_RECENT = 6;

/** 消息数超过阈值时该压缩。纯函数。 */
export function shouldCompact(
  messages: ChatMessage[],
  threshold: number = DEFAULT_COMPACT_THRESHOLD
): boolean {
  return messages.length > threshold;
}

/**
 * 把待压缩的旧消息拼成纯文本，供总结使用。
 * 取除最近 keepRecent 条之外的、已完成的消息。纯函数。
 */
export function messagesToCompact(
  messages: ChatMessage[],
  keepRecent: number = DEFAULT_KEEP_RECENT
): ChatMessage[] {
  if (messages.length <= keepRecent) return [];
  return messages.slice(0, messages.length - keepRecent);
}

/** 把消息列表渲染成「角色: 内容」文本。纯函数。 */
export function renderTranscript(messages: ChatMessage[]): string {
  return messages
    .filter((m) => m.content.trim() !== '')
    .map((m) => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`)
    .join('\n');
}

/**
 * 组装最终发给 API 的消息：
 * 有摘要则前置一条 system 摘要，再接最近的原始消息（不含已被摘要覆盖的）。
 * 纯函数。
 */
export function buildApiMessages(
  messages: ChatMessage[],
  summary: string | undefined,
  compactedUpToId: string | undefined,
  extraSystem?: string
): ApiMessage[] {
  let recent = messages;
  if (compactedUpToId) {
    const idx = messages.findIndex((m) => m.id === compactedUpToId);
    if (idx >= 0) recent = messages.slice(idx + 1);
  }

  const out: ApiMessage[] = [];
  if (extraSystem) {
    out.push({ role: 'system', content: extraSystem });
  }
  if (summary) {
    out.push({
      role: 'system',
      content: `以下是此前对话的摘要，请据此保持上下文连贯：\n${summary}`,
    });
  }
  for (const m of recent) {
    if (m.content.trim() === '') continue;
    out.push({ role: m.role, content: m.content });
  }
  return out;
}

/**
 * 调 DeepSeek（固定 V4-Flash）把旧对话总结成简洁摘要。
 * 已有旧摘要时一并喂入，做增量合并。出错抛出友好 Error。
 */
export async function summarize(
  apiKey: string,
  transcript: string,
  prevSummary: string | undefined,
  signal?: AbortSignal
): Promise<string> {
  const prompt = [
    prevSummary ? `已有摘要：\n${prevSummary}\n` : '',
    '请把下面的对话内容压缩成简洁的中文摘要，保留关键事实、结论、用户偏好和未完成的任务，省略寒暄。直接输出摘要正文：',
    '',
    transcript,
  ].join('\n');

  let res: Response;
  try {
    res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-v4-flash',
        messages: [{ role: 'user', content: prompt }],
        stream: false,
      }),
      signal,
    });
  } catch (e) {
    throw new Error(`压缩对话失败：${(e as Error).message}`);
  }

  if (!res.ok) {
    throw new Error(`压缩对话失败（${res.status}）`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('压缩对话返回为空');
  }
  return text.trim();
}
