import { useState } from 'react';

interface Props {
  apiKey: string;
  onSave: (key: string) => void;
  onClose: () => void;
}

export default function SettingsModal({ apiKey, onSave, onClose }: Props) {
  const [value, setValue] = useState(apiKey);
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
            value={value}
            placeholder="sk-..."
            onChange={(e) => setValue(e.target.value)}
            autoFocus
          />
          <button className="toggle-show" onClick={() => setShow((v) => !v)}>
            {show ? '隐藏' : '显示'}
          </button>
        </div>
        <p className="field-hint">
          在 platform.deepseek.com 获取。仅保存在本机。
        </p>

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            取消
          </button>
          <button className="btn-primary" onClick={() => onSave(value.trim())}>
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
