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

// 支持读取的扩展名（不含点）：文本类 + Office/PDF
const TEXT_EXTS = [
  'txt', 'md', 'markdown', 'json', 'js', 'ts', 'tsx', 'jsx',
  'py', 'java', 'go', 'rs', 'c', 'cpp', 'h', 'cs', 'rb', 'php',
  'html', 'css', 'scss', 'xml', 'yaml', 'yml', 'toml', 'ini',
  'csv', 'log', 'sh', 'sql', 'vue', 'svelte',
];
const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'];
export const SUPPORTED_EXTS = [
  ...TEXT_EXTS,
  'docx', 'xlsx', 'pdf',
  ...IMAGE_EXTS,
];

export type FileKind =
  | 'text'
  | 'docx'
  | 'xlsx'
  | 'pdf'
  | 'image'
  | 'unsupported';

/** 按扩展名判定读取方式。纯函数，主进程/渲染端共用。 */
export function fileKind(filePath: string): FileKind {
  const ext = (filePath.split('.').pop() || '').toLowerCase();
  if (ext === filePath.toLowerCase()) return 'unsupported'; // 无扩展名
  if (ext === 'docx') return 'docx';
  if (ext === 'xlsx') return 'xlsx';
  if (ext === 'pdf') return 'pdf';
  if (IMAGE_EXTS.includes(ext)) return 'image';
  if (TEXT_EXTS.includes(ext)) return 'text';
  return 'unsupported';
}

/** 合并两组路径并去重（保持先后顺序）。纯函数。 */
export function mergePaths(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])];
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
