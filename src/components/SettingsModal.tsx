import { useState } from 'react';

interface Props {
  apiKey: string;
  tavilyKey: string;
  onSave: (deepseek: string, tavily: string) => void;
  onClose: () => void;
}

export default function SettingsModal({
  apiKey,
  tavilyKey,
  onSave,
  onClose,
}: Props) {
  const [ds, setDs] = useState(apiKey);
  const [tv, setTv] = useState(tavilyKey);
  const [show, setShow] = useState(false);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>设置</h2>

        <label className="field-label">DeepSeek API Key</label>
        <div className="key-row">
          <input
            className="key-input"
            type={show ? 'text' : 'password'}
            value={ds}
            placeholder="sk-..."
            onChange={(e) => setDs(e.target.value)}
            autoFocus
          />
          <button className="toggle-show" onClick={() => setShow((v) => !v)}>
            {show ? '隐藏' : '显示'}
          </button>
        </div>
        <p className="field-hint">
          在 platform.deepseek.com 获取，用于聊天。仅保存在本机。
        </p>

        <label className="field-label" style={{ marginTop: 18 }}>
          Tavily API Key（联网搜索，选填）
        </label>
        <div className="key-row">
          <input
            className="key-input"
            type={show ? 'text' : 'password'}
            value={tv}
            placeholder="tvly-..."
            onChange={(e) => setTv(e.target.value)}
          />
        </div>
        <p className="field-hint">
          在 tavily.com 注册可获取，有免费额度。填写后才能开启「联网搜索」。
        </p>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            取消
          </button>
          <button
            className="btn-primary"
            onClick={() => onSave(ds.trim(), tv.trim())}
          >
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
