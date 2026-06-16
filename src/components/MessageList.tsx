import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../types';
import Message from './Message';

interface Props {
  messages: ChatMessage[];
  compactedUpToId?: string;
  sending: boolean;
  onRegenerate: (aiMsgId: string) => void;
  onEditResend: (userMsgId: string, newText: string) => void;
}

export default function MessageList({
  messages,
  compactedUpToId,
  sending,
  onRegenerate,
  onEditResend,
}: Props) {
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
          <Message
            message={m}
            sending={sending}
            onRegenerate={onRegenerate}
            onEditResend={onEditResend}
          />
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
