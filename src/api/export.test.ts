import { describe, it, expect } from 'vitest';
import type { ChatMessage } from '../types';
import { conversationToMarkdown } from './export';

function msg(role: ChatMessage['role'], content: string): ChatMessage {
  return { id: Math.random().toString(), role, content, done: true };
}

describe('conversationToMarkdown', () => {
  it('含标题', () => {
    const out = conversationToMarkdown('我的对话', [msg('user', '你好')]);
    expect(out).toContain('# 我的对话');
  });

  it('用户与助手分别标注', () => {
    const out = conversationToMarkdown('t', [
      msg('user', '问题A'),
      msg('assistant', '回答B'),
    ]);
    expect(out).toContain('问题A');
    expect(out).toContain('回答B');
    expect(out).toContain('## 我');
    expect(out).toContain('## DeepSeek');
  });

  it('跳过空内容消息', () => {
    const out = conversationToMarkdown('t', [
      msg('user', '有内容'),
      msg('assistant', ''),
    ]);
    expect(out).toContain('有内容');
    // 空的助手消息不产生孤立的标题块
    const dsCount = (out.match(/## DeepSeek/g) || []).length;
    expect(dsCount).toBe(0);
  });
});
