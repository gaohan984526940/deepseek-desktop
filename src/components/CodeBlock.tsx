import { useRef, useState, type ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

/**
 * Markdown 代码块容器：在 <pre> 右上角加「复制」按钮。
 * 复制内容直接取渲染后的纯文本（含高亮的代码原文）。
 */
export default function CodeBlock({ children }: Props) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const text = preRef.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 忽略剪贴板失败 */
    }
  };

  return (
    <div className="code-block">
      <button className="code-copy" onClick={copy}>
        {copied ? '✓ 已复制' : '复制'}
      </button>
      <pre ref={preRef}>{children}</pre>
    </div>
  );
}
