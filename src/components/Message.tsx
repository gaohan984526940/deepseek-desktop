import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import type { ChatMessage } from '../types';

interface Props {
  message: ChatMessage;
}

export default function Message({ message }: Props) {
  const isUser = message.role === 'user';
  const [showReasoning, setShowReasoning] = useState(true);

  const hasReasoning = !!message.reasoning && message.reasoning.length > 0;
  const isEmpty =
    !isUser && !message.error && message.content === '' && !hasReasoning;

  // 用户消息：浅灰气泡；AI 回复：无气泡平铺（仿 DeepSeek 官网）
  return (
    <div className={`message ${isUser ? 'message-user' : 'message-ai'}`}>
      <div className={isUser ? 'user-bubble' : 'ai-content'}>
        {hasReasoning && (
          <div className="reasoning">
            <button
              className="reasoning-toggle"
              onClick={() => setShowReasoning((v) => !v)}
            >
              {showReasoning ? '▾' : '▸'} 已深度思考
            </button>
            {showReasoning && (
              <div className="reasoning-body">{message.reasoning}</div>
            )}
          </div>
        )}

        {message.attachments && message.attachments.length > 0 && (
          <div className="attachments">
            {message.attachments.map((a) => (
              <span
                key={a.path}
                className={`attachment-tag ${a.ok ? '' : 'failed'}`}
                title={a.path}
              >
                📄 {a.ok ? '已读取' : '读取失败'} {a.name}
              </span>
            ))}
          </div>
        )}

        {message.reading ? (
          <div className="searching-hint">
            <span className="spinner" /> 正在读取文件…
          </div>
        ) : message.compacting ? (
          <div className="searching-hint">
            <span className="spinner" /> 正在压缩较早的对话…
          </div>
        ) : message.searching ? (
          <div className="searching-hint">
            <span className="spinner" /> 正在联网搜索…
          </div>
        ) : message.error ? (
          <div className="message-error">⚠ {message.error}</div>
        ) : isEmpty ? (
          <div className="typing">
            <span className="dot" />
            <span className="dot" />
            <span className="dot" />
          </div>
        ) : isUser ? (
          <div className="message-text">{message.content}</div>
        ) : (
          <div className="message-text markdown">
            <ReactMarkdown>{message.content}</ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}
