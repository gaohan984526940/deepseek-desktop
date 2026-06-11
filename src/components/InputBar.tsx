import { useState, type KeyboardEvent } from 'react';
import type { Model } from '../types';

interface Props {
  onSend: (text: string) => void;
  onStop: () => void;
  sending: boolean;
  model: Model;
  onModelChange: (m: Model) => void;
  thinking: boolean;
  onThinkingChange: (v: boolean) => void;
  web: boolean;
  onWebChange: (v: boolean) => void;
}

export default function InputBar({
  onSend,
  onStop,
  sending,
  model,
  onModelChange,
  thinking,
  onThinkingChange,
  web,
  onWebChange,
}: Props) {
  const [text, setText] = useState('');

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    onSend(trimmed);
    setText('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="input-wrap">
      <div className="input-card">
        <textarea
          className="input-text"
          value={text}
          placeholder="给 DeepSeek 发送消息"
          rows={1}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
        />

        <div className="input-toolbar">
          <div className="input-tools-left">
            <button
              className={`pill ${thinking ? 'pill-active' : ''}`}
              onClick={() => onThinkingChange(!thinking)}
              title="深度思考"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.1V18h6v-1.2c0-.8.4-1.6 1-2.1A7 7 0 0 0 12 2z" />
              </svg>
              深度思考
            </button>

            <button
              className={`pill ${web ? 'pill-active' : ''}`}
              onClick={() => onWebChange(!web)}
              title="联网搜索"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
              </svg>
              联网搜索
            </button>

            <select
              className="model-mini-select"
              value={model}
              onChange={(e) => onModelChange(e.target.value as Model)}
              title="选择模型"
            >
              <option value="deepseek-v4-flash">V4-Flash</option>
              <option value="deepseek-v4-pro">V4-Pro</option>
            </select>
          </div>

          {sending ? (
            <button className="send-btn stop" onClick={onStop} title="停止">
              <svg viewBox="0 0 24 24" fill="currentColor">
                <rect x="7" y="7" width="10" height="10" rx="2" />
              </svg>
            </button>
          ) : (
            <button
              className="send-btn"
              onClick={submit}
              disabled={!text.trim()}
              title="发送"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          )}
        </div>
      </div>
      <p className="input-footnote">内容由 AI 生成，请仔细甄别</p>
    </div>
  );
}
