import type { ChatMessage } from './types';

export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  summary?: string; // 压缩后的历史摘要
  compactedUpToId?: string; // 摘要已覆盖到（含）的最后一条消息 id
}

const MAX_TITLE_LEN = 20;

export function genId(): string {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/**
 * 根据消息生成标题：取第一条用户消息前 20 字。
 * 纯函数，便于单元测试。
 */
export function deriveTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user');
  const text = firstUser?.content.trim() ?? '';
  if (!text) return '新对话';
  return text.length > MAX_TITLE_LEN
    ? text.slice(0, MAX_TITLE_LEN) + '…'
    : text;
}

/** 新建一个空会话（暂不落盘，发首条消息后才有意义） */
export function createConversation(): Conversation {
  const now = Date.now();
  return {
    id: genId(),
    title: '新对话',
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 用最新消息更新某会话（不可变）：刷新 messages、updatedAt，
 * 标题仍为默认时按首条用户消息生成。
 */
export function updateConversationMessages(
  conv: Conversation,
  messages: ChatMessage[]
): Conversation {
  const title =
    conv.title === '新对话' ? deriveTitle(messages) : conv.title;
  return { ...conv, messages, title, updatedAt: Date.now() };
}

/** 按更新时间倒序排列（最新在前），返回新数组 */
export function sortByRecent(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

/** upsert：存在则替换，不存在则追加，返回新数组 */
export function upsertConversation(
  list: Conversation[],
  conv: Conversation
): Conversation[] {
  const exists = list.some((c) => c.id === conv.id);
  return exists
    ? list.map((c) => (c.id === conv.id ? conv : c))
    : [...list, conv];
}

/** 删除指定会话，返回新数组 */
export function removeConversation(
  list: Conversation[],
  id: string
): Conversation[] {
  return list.filter((c) => c.id !== id);
}
