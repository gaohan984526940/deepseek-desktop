import type { Model } from '../types';

interface Props {
  model: Model;
  onModelChange: (m: Model) => void;
  thinking: boolean;
  onThinkingChange: (v: boolean) => void;
  onOpenSettings: () => void;
  disabled: boolean;
}

export default function TopBar({
  model,
  onModelChange,
  thinking,
  onThinkingChange,
  onOpenSettings,
  disabled,
}: Props) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <select
          className="model-select"
          value={model}
          disabled={disabled}
          onChange={(e) => onModelChange(e.target.value as Model)}
        >
          <option value="deepseek-v4-flash">V4-Flash</option>
          <option value="deepseek-v4-pro">V4-Pro</option>
        </select>

        <label className="thinking-toggle">
          <input
            type="checkbox"
            checked={thinking}
            disabled={disabled}
            onChange={(e) => onThinkingChange(e.target.checked)}
          />
          <span className="toggle-track" />
          <span>深度思考</span>
        </label>
      </div>

      <button className="icon-btn" onClick={onOpenSettings} title="设置">
        ⚙ 设置
      </button>
    </header>
  );
}
