import { useState, type KeyboardEvent } from 'react';

interface Props {
  onSend: (text: string) => void;
  onStop: () => void;
  sending: boolean;
}

export default function InputBar({ onSend, onStop, sending }: Props) {
  const [text, setText] = useState('');

  const submit = () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    onSend(trimmed);
    setText('');
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter 发送，Shift+Enter 换行
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="input-bar">
      <textarea
        className="input-text"
        value={text}
        placeholder="输入消息，Enter 发送，Shift+Enter 换行"
        rows={1}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {sending ? (
        <button className="send-btn stop" onClick={onStop}>
          停止
        </button>
      ) : (
        <button
          className="send-btn"
          onClick={submit}
          disabled={!text.trim()}
        >
          发送
        </button>
      )}
    </div>
  );
}
