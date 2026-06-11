interface Props {
  onNewChat: () => void;
  onOpenSettings: () => void;
  hasMessages: boolean;
}

export default function Sidebar({
  onNewChat,
  onOpenSettings,
  hasMessages,
}: Props) {
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <svg className="brand-logo" viewBox="0 0 24 24" fill="currentColor">
          <path d="M21 6c-1.5 1.2-3 1.5-4.5 1-1-1.8-3-3-5.3-3C7.8 4 5 6.7 5 10.2c0 .6.1 1.2.3 1.8C3.4 12.6 2 14.4 2 16.6 2 19 4 21 6.5 21H17c2.8 0 5-2.2 5-5 0-1.7-.8-3.2-2.1-4.1.6-1.9.7-3.9.1-5.9z" />
        </svg>
        <span className="brand-name">deepseek</span>
      </div>

      <button className="new-chat-btn" onClick={onNewChat}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        开启新对话
      </button>

      <div className="conv-list">
        {hasMessages ? (
          <div className="conv-item active">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>当前对话</span>
          </div>
        ) : (
          <p className="conv-empty">暂无对话记录</p>
        )}
      </div>

      <button className="sidebar-settings" onClick={onOpenSettings}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
        设置
      </button>
    </aside>
  );
}
