import { describe, it, expect } from 'vitest';
import type { ChatMessage } from './types';
import {
  deriveTitle,
  createConversation,
  updateConversationMessages,
  sortByRecent,
  upsertConversation,
  removeConversation,
  type Conversation,
} from './conversations';

function msg(role: ChatMessage['role'], content: string): ChatMessage {
  return { id: Math.random().toString(), role, content, done: true };
}

describe('deriveTitle', () => {
  it('取首条用户消息', () => {
    expect(deriveTitle([msg('user', '你好世界')])).toBe('你好世界');
  });

  it('超过 20 字截断加省略号', () => {
    const long = '一二三四五六七八九十一二三四五六七八九十二一';
    expect(deriveTitle([msg('user', long)])).toBe(long.slice(0, 20) + '…');
  });

  it('无用户消息返回默认', () => {
    expect(deriveTitle([])).toBe('新对话');
    expect(deriveTitle([msg('assistant', 'hi')])).toBe('新对话');
  });

  it('跳过 assistant 取第一条 user', () => {
    expect(
      deriveTitle([msg('assistant', 'a'), msg('user', '问题')])
    ).toBe('问题');
  });
});

describe('updateConversationMessages', () => {
  it('默认标题时按首条用户消息生成', () => {
    const c = createConversation();
    const updated = updateConversationMessages(c, [msg('user', '天气')]);
    expect(updated.title).toBe('天气');
    expect(updated.messages).toHaveLength(1);
  });

  it('已有自定义标题时不覆盖', () => {
    const c = { ...createConversation(), title: '我的标题' };
    const updated = updateConversationMessages(c, [msg('user', '别的')]);
    expect(updated.title).toBe('我的标题');
  });

  it('不可变：不修改原对象', () => {
    const c = createConversation();
    updateConversationMessages(c, [msg('user', 'x')]);
    expect(c.messages).toHaveLength(0);
  });
});

describe('sortByRecent', () => {
  it('按 updatedAt 倒序', () => {
    const list: Conversation[] = [
      { id: 'a', title: 'a', messages: [], createdAt: 0, updatedAt: 1 },
      { id: 'b', title: 'b', messages: [], createdAt: 0, updatedAt: 3 },
      { id: 'c', title: 'c', messages: [], createdAt: 0, updatedAt: 2 },
    ];
    expect(sortByRecent(list).map((c) => c.id)).toEqual(['b', 'c', 'a']);
  });
});

describe('upsertConversation', () => {
  const base: Conversation = {
    id: 'x',
    title: 'x',
    messages: [],
    createdAt: 0,
    updatedAt: 0,
  };

  it('不存在则追加', () => {
    expect(upsertConversation([], base)).toHaveLength(1);
  });

  it('存在则替换', () => {
    const updated = { ...base, title: 'new' };
    const out = upsertConversation([base], updated);
    expect(out).toHaveLength(1);
    expect(out[0].title).toBe('new');
  });
});

describe('removeConversation', () => {
  it('删除指定 id', () => {
    const list: Conversation[] = [
      { id: 'a', title: 'a', messages: [], createdAt: 0, updatedAt: 0 },
      { id: 'b', title: 'b', messages: [], createdAt: 0, updatedAt: 0 },
    ];
    expect(removeConversation(list, 'a').map((c) => c.id)).toEqual(['b']);
  });
});
