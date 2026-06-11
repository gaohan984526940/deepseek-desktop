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
    !isUser &&
    !message.error &&
    message.content === '' &&
    !hasReasoning;

  return (
    <div className={`message ${isUser ? 'message-user' : 'message-ai'}`}>
      <div className="message-bubble">
        {hasReasoning && (
          <div className="reasoning">
            <button
              className="reasoning-toggle"
              onClick={() => setShowReasoning((v) => !v)}
            >
              {showReasoning ? '▾' : '▸'} 思考过程
            </button>
            {showReasoning && (
              <div className="reasoning-body">{message.reasoning}</div>
            )}
          </div>
        )}

        {message.error ? (
          <div className="message-error">⚠ {message.error}</div>
        ) : isEmpty ? (
          <div className="typing">思考中…</div>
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
