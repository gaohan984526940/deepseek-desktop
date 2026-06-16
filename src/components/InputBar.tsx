import { useState, type KeyboardEvent } from 'react';
import type { Model } from '../types';
import { basename } from '../api/attachments';
import { PRESETS } from '../presets';

interface Props {
  onSend: (text: string, files: string[]) => void;
  onStop: () => void;
  sending: boolean;
  model: Model;
  onModelChange: (m: Model) => void;
  thinking: boolean;
  onThinkingChange: (v: boolean) => void;
  web: boolean;
  onWebChange: (v: boolean) => void;
  presetId: string;
  onPresetChange: (id: string) => void;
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
  presetId,
  onPresetChange,
}: Props) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<string[]>([]);

  const submit = () => {
    const trimmed = text.trim();
    if ((!trimmed && files.length === 0) || sending) return;
    onSend(trimmed, files);
    setText('');
    setFiles([]);
  };

  const pickFiles = async () => {
    const picked = (await window.api?.pickFiles()) ?? [];
    if (picked.length === 0) return;
    setFiles((prev) => [...new Set([...prev, ...picked])]);
  };

  const removeFile = (p: string) => {
    setFiles((prev) => prev.filter((x) => x !== p));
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
        {files.length > 0 && (
          <div className="attach-chips">
            {files.map((p) => (
              <span className="attach-chip" key={p} title={p}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <path d="M14 2v6h6" />
                </svg>
                <span className="attach-name">{basename(p)}</span>
                <button
                  className="attach-remove"
                  title="移除"
                  onClick={() => removeFile(p)}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </span>
            ))}
          </div>
        )}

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
            <button className="pill" onClick={pickFiles} title="上传文件">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.44 11.05 12.25 20.24a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
              上传文件
            </button>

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

            <select
              className="model-mini-select"
              value={presetId}
              onChange={(e) => onPresetChange(e.target.value)}
              title="角色预设"
            >
              {PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id === 'none' ? '无角色' : p.name}
                </option>
              ))}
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
              disabled={!text.trim() && files.length === 0}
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
