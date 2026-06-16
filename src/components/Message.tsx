import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import 'highlight.js/styles/github.css';
import type { ChatMessage } from '../types';
import CodeBlock from './CodeBlock';

interface Props {
  message: ChatMessage;
  sending: boolean;
  onRegenerate: (aiMsgId: string) => void;
  onEditResend: (userMsgId: string, newText: string) => void;
}

export default function Message({
  message,
  sending,
  onRegenerate,
  onEditResend,
}: Props) {
  const isUser = message.role === 'user';
  const [showReasoning, setShowReasoning] = useState(true);
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const hasReasoning = !!message.reasoning && message.reasoning.length > 0;
  const isEmpty =
    !isUser && !message.error && message.content === '' && !hasReasoning;
  // 是否正处于进行中状态（不显示操作按钮）
  const busy =
    message.reading ||
    message.compacting ||
    message.searching ||
    (!isUser && !message.done);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 忽略剪贴板失败 */
    }
  };

  const startEdit = () => {
    setDraft(message.content);
    setEditing(true);
  };
  const commitEdit = () => {
    setEditing(false);
    if (draft.trim() && draft !== message.content) {
      onEditResend(message.id, draft);
    }
  };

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
                {a.isImage ? '🖼️' : '📄'}{' '}
                {a.isImage
                  ? a.ok
                    ? '已识别'
                    : '识别失败'
                  : a.ok
                    ? '已读取'
                    : '读取失败'}{' '}
                {a.name}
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
        ) : editing ? (
          <div className="edit-box">
            <textarea
              className="edit-textarea"
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="edit-actions">
              <button className="btn-secondary" onClick={() => setEditing(false)}>
                取消
              </button>
              <button className="btn-primary" onClick={commitEdit}>
                发送
              </button>
            </div>
          </div>
        ) : isUser ? (
          <div className="message-text">{message.content}</div>
        ) : (
          <div className="message-text markdown">
            <ReactMarkdown
              rehypePlugins={[rehypeHighlight]}
              components={{ pre: CodeBlock }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}

        {/* 操作按钮：进行中或编辑态不显示 */}
        {!busy && !editing && !message.error && (
          <div className="msg-actions">
            {!isEmpty && (
              <button className="msg-action" onClick={copy} title="复制">
                {copied ? '✓ 已复制' : '复制'}
              </button>
            )}
            {isUser ? (
              <button
                className="msg-action"
                onClick={startEdit}
                title="编辑并重新发送"
                disabled={sending}
              >
                编辑
              </button>
            ) : (
              <button
                className="msg-action"
                onClick={() => onRegenerate(message.id)}
                title="重新生成"
                disabled={sending}
              >
                重新生成
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
