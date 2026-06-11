import type { FileReadResult } from '../types';

// 匹配 Windows 路径：盘符 + (\ 或 /) + 路径，直到空格/引号/换行
// 例：D:\notes\todo.txt   C:/work/a.md   "D:\a b\c.txt"（带引号的含空格）
const QUOTED_PATH = /["']([a-zA-Z]:[\\/][^"'\n]+?)["']/g;
const BARE_PATH = /(?<!["'])\b([a-zA-Z]:[\\/][^\s"'\n]+)/g;

/**
 * 从消息文本中提取 Windows 文件路径。
 * 优先匹配引号包裹的（可含空格），再匹配裸路径。去重。纯函数。
 */
export function extractPaths(text: string): string[] {
  const found = new Set<string>();

  for (const m of text.matchAll(QUOTED_PATH)) {
    found.add(m[1]);
  }
  for (const m of text.matchAll(BARE_PATH)) {
    found.add(m[1]);
  }

  return [...found];
}

/** 从路径取文件名（末段）。纯函数。 */
export function basename(filePath: string): string {
  const parts = filePath.split(/[\\/]/);
  return parts[parts.length - 1] || filePath;
}

/**
 * 把读到的文件内容格式化为给 DeepSeek 的上下文。
 * 读取失败的文件也标注出来。纯函数。
 */
export function formatFileContext(results: FileReadResult[]): string {
  if (results.length === 0) return '';
  const blocks = results.map((r) => {
    if (!r.ok) {
      return `=== ${r.path} ===\n（读取失败：${r.error}）`;
    }
    return `=== ${r.path} ===\n${r.content}`;
  });
  return [
    '以下是用户消息中引用的本地文件内容，请据此回答：',
    '',
    blocks.join('\n\n'),
  ].join('\n');
}
