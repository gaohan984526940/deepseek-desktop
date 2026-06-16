import { useState } from 'react';

interface Props {
  apiKey: string;
  tavilyKey: string;
  zhipuKey: string;
  compactThreshold: number;
  keepRecent: number;
  onSave: (
    deepseek: string,
    tavily: string,
    zhipu: string,
    threshold: number,
    keep: number
  ) => void;
  onClose: () => void;
}

const MIN_THRESHOLD = 4;
const MAX_THRESHOLD = 100;
const MAX_KEEP = 50;

export default function SettingsModal({
  apiKey,
  tavilyKey,
  zhipuKey,
  compactThreshold,
  keepRecent,
  onSave,
  onClose,
}: Props) {
  const [ds, setDs] = useState(apiKey);
  const [tv, setTv] = useState(tavilyKey);
  const [zp, setZp] = useState(zhipuKey);
  const [show, setShow] = useState(false);
  const [threshold, setThreshold] = useState(String(compactThreshold));
  const [keep, setKeep] = useState(String(keepRecent));
  const [error, setError] = useState('');

  const handleSave = () => {
    let t = parseInt(threshold, 10);
    let k = parseInt(keep, 10);
    if (!Number.isFinite(t)) t = 20;
    if (!Number.isFinite(k)) k = 6;
    // 校验：阈值 [MIN_THRESHOLD, MAX_THRESHOLD]，保留 [1, MAX_KEEP] 且小于阈值
    if (t < MIN_THRESHOLD || t > MAX_THRESHOLD) {
      setError(`压缩阈值需在 ${MIN_THRESHOLD} ~ ${MAX_THRESHOLD} 之间`);
      return;
    }
    if (k < 1 || k > MAX_KEEP) {
      setError(`保留条数需在 1 ~ ${MAX_KEEP} 之间`);
      return;
    }
    if (k >= t) {
      setError('保留条数必须小于压缩阈值');
      return;
    }
    setError('');
    onSave(ds.trim(), tv.trim(), zp.trim(), t, k);
  };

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

        <label className="field-label" style={{ marginTop: 18 }}>
          智谱 API Key（图片识别，选填）
        </label>
        <div className="key-row">
          <input
            className="key-input"
            type={show ? 'text' : 'password'}
            value={zp}
            placeholder="智谱 API Key"
            onChange={(e) => setZp(e.target.value)}
          />
        </div>
        <p className="field-hint">
          在 bigmodel.cn 注册可获取，GLM-4V-Flash 免费。填写后上传图片才能识别内容。
        </p>

        <label className="field-label" style={{ marginTop: 18 }}>
          上下文压缩
        </label>
        <div className="compact-row">
          <div className="compact-field">
            <span>超过</span>
            <input
              className="num-input"
              type="number"
              min={MIN_THRESHOLD}
              max={MAX_THRESHOLD}
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
            <span>条消息时压缩</span>
          </div>
          <div className="compact-field">
            <span>保留最近</span>
            <input
              className="num-input"
              type="number"
              min={1}
              max={MAX_KEEP}
              value={keep}
              onChange={(e) => setKeep(e.target.value)}
            />
            <span>条不压缩</span>
          </div>
        </div>
        <p className="field-hint">
          对话超过阈值时，较早的内容会自动总结为摘要，保证长对话不超限。阈值
          {MIN_THRESHOLD}~{MAX_THRESHOLD}，保留 1~{MAX_KEEP} 且需小于阈值。
        </p>
        {error && <p className="field-error">{error}</p>}

        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>
            取消
          </button>
          <button className="btn-primary" onClick={handleSave}>
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
