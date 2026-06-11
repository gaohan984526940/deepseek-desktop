import { describe, it, expect } from 'vitest';
import type { ChatMessage } from '../types';
import {
  shouldCompact,
  messagesToCompact,
  renderTranscript,
  buildApiMessages,
  DEFAULT_COMPACT_THRESHOLD as COMPACT_THRESHOLD,
  DEFAULT_KEEP_RECENT as KEEP_RECENT,
} from './summarize';

function mk(role: ChatMessage['role'], content: string, id = content): ChatMessage {
  return { id, role, content, done: true };
}

function many(n: number): ChatMessage[] {
  return Array.from({ length: n }, (_, i) =>
    mk(i % 2 === 0 ? 'user' : 'assistant', `m${i}`, `id${i}`)
  );
}

describe('shouldCompact', () => {
  it('未超阈值不压缩', () => {
    expect(shouldCompact(many(COMPACT_THRESHOLD))).toBe(false);
  });
  it('超阈值才压缩', () => {
    expect(shouldCompact(many(COMPACT_THRESHOLD + 1))).toBe(true);
  });
  it('自定义阈值生效', () => {
    expect(shouldCompact(many(5), 4)).toBe(true);
    expect(shouldCompact(many(4), 4)).toBe(false);
  });
});

describe('messagesToCompact', () => {
  it('保留最近 KEEP_RECENT 条不压缩', () => {
    const list = many(COMPACT_THRESHOLD + 2);
    const toCompact = messagesToCompact(list);
    expect(toCompact).toHaveLength(list.length - KEEP_RECENT);
  });
  it('消息很少时不压缩任何', () => {
    expect(messagesToCompact(many(3))).toEqual([]);
  });
  it('自定义保留条数生效', () => {
    const list = many(10);
    expect(messagesToCompact(list, 3)).toHaveLength(7);
  });
});

describe('renderTranscript', () => {
  it('渲染角色与内容，跳过空内容', () => {
    const out = renderTranscript([
      mk('user', '你好'),
      mk('assistant', ''),
      mk('assistant', '在的'),
    ]);
    expect(out).toBe('用户: 你好\n助手: 在的');
  });
});

describe('buildApiMessages', () => {
  it('无摘要时返回全部非空消息', () => {
    const out = buildApiMessages(
      [mk('user', 'a'), mk('assistant', 'b')],
      undefined,
      undefined
    );
    expect(out).toEqual([
      { role: 'user', content: 'a' },
      { role: 'assistant', content: 'b' },
    ]);
  });

  it('有摘要时前置 system 摘要，并只带压缩点之后的消息', () => {
    const msgs = [
      mk('user', 'old', 'id-old'),
      mk('assistant', 'oldreply', 'id-cut'),
      mk('user', 'new', 'id-new'),
    ];
    const out = buildApiMessages(msgs, '这是摘要', 'id-cut');
    expect(out[0].role).toBe('system');
    expect(out[0].content).toContain('这是摘要');
    // 只剩 id-cut 之后的 new
    expect(out.slice(1)).toEqual([{ role: 'user', content: 'new' }]);
  });

  it('extraSystem（联网上下文）排在摘要之前', () => {
    const out = buildApiMessages(
      [mk('user', 'q')],
      '摘要内容',
      undefined,
      '搜索结果上下文'
    );
    expect(out[0].content).toBe('搜索结果上下文');
    expect(out[1].content).toContain('摘要内容');
    expect(out[2]).toEqual({ role: 'user', content: 'q' });
  });

  it('压缩点 id 不存在时退化为带全部消息', () => {
    const out = buildApiMessages([mk('user', 'a')], '摘要', 'nonexist');
    // 摘要仍前置，消息全保留
    expect(out[0].role).toBe('system');
    expect(out[1]).toEqual({ role: 'user', content: 'a' });
  });
});
