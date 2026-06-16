import type { ChatMessage } from '../types';

/**
 * 把一段会话渲染成 Markdown 文本。
 * 跳过空内容消息（如未开始/被中断的助手占位）。纯函数，便于单元测试。
 */
export function conversationToMarkdown(
  title: string,
  messages: ChatMessage[]
): string {
  const parts: string[] = [`# ${title}`, ''];
  for (const m of messages) {
    if (m.content.trim() === '') continue;
    const who = m.role === 'user' ? '我' : 'DeepSeek';
    parts.push(`## ${who}`, '', m.content, '');
  }
  return parts.join('\n');
}
