import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../types';
import Message from './Message';

interface Props {
  messages: ChatMessage[];
  compactedUpToId?: string;
}

export default function MessageList({ messages, compactedUpToId }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // 新消息自动滚动到底
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="message-list">
      {messages.length === 0 && (
        <div className="empty-hint">
          <h1>DeepSeek</h1>
          <p>输入消息开始对话</p>
        </div>
      )}
      {messages.map((m) => (
        <div key={m.id}>
          <Message message={m} />
          {m.id === compactedUpToId && (
            <div className="compact-divider">
              <span>⊙ 以上对话已压缩为摘要</span>
            </div>
          )}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
