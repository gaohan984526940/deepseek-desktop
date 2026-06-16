import { describe, it, expect } from 'vitest';
import {
  extractPaths,
  basename,
  formatFileContext,
  fileKind,
  mergePaths,
  SUPPORTED_EXTS,
} from './attachments';

describe('extractPaths', () => {
  it('提取裸 Windows 反斜杠路径', () => {
    expect(extractPaths('帮我看 D:\\notes\\todo.txt 的内容')).toEqual([
      'D:\\notes\\todo.txt',
    ]);
  });

  it('提取正斜杠路径', () => {
    expect(extractPaths('总结 C:/work/a.md')).toEqual(['C:/work/a.md']);
  });

  it('提取引号包裹的含空格路径', () => {
    expect(extractPaths('读 "D:\\my docs\\a b.txt" 吧')).toEqual([
      'D:\\my docs\\a b.txt',
    ]);
  });

  it('多个路径去重', () => {
    const out = extractPaths('D:\\a.txt 和 D:\\b.txt 还有 D:\\a.txt');
    expect(out.sort()).toEqual(['D:\\a.txt', 'D:\\b.txt']);
  });

  it('无路径返回空', () => {
    expect(extractPaths('你好世界')).toEqual([]);
  });
});

describe('basename', () => {
  it('反斜杠取末段', () => {
    expect(basename('D:\\notes\\todo.txt')).toBe('todo.txt');
  });
  it('正斜杠取末段', () => {
    expect(basename('C:/work/a.md')).toBe('a.md');
  });
});

describe('formatFileContext', () => {
  it('空数组返回空串', () => {
    expect(formatFileContext([])).toBe('');
  });

  it('成功文件含路径与内容', () => {
    const out = formatFileContext([
      {
        path: 'D:\\a.txt',
        ok: true,
        kind: 'text',
        content: '内容A',
        dataUrl: '',
        error: '',
      },
    ]);
    expect(out).toContain('=== D:\\a.txt ===');
    expect(out).toContain('内容A');
  });

  it('失败文件标注错误', () => {
    const out = formatFileContext([
      {
        path: 'D:\\x.txt',
        ok: false,
        kind: 'text',
        content: '',
        dataUrl: '',
        error: '文件不存在',
      },
    ]);
    expect(out).toContain('读取失败：文件不存在');
  });
});

describe('fileKind', () => {
  it('文本扩展名归为 text', () => {
    expect(fileKind('D:\\a.txt')).toBe('text');
    expect(fileKind('C:/x/readme.MD')).toBe('text');
    expect(fileKind('a.ts')).toBe('text');
  });
  it('docx 归为 docx', () => {
    expect(fileKind('D:\\报告.docx')).toBe('docx');
    expect(fileKind('a.DOCX')).toBe('docx');
  });
  it('xlsx 归为 xlsx', () => {
    expect(fileKind('D:\\表.xlsx')).toBe('xlsx');
  });
  it('pdf 归为 pdf', () => {
    expect(fileKind('D:\\说明.pdf')).toBe('pdf');
  });
  it('图片归为 image', () => {
    expect(fileKind('D:\\a.png')).toBe('image');
    expect(fileKind('D:\\b.JPG')).toBe('image');
    expect(fileKind('D:\\c.jpeg')).toBe('image');
    expect(fileKind('D:\\d.webp')).toBe('image');
    expect(fileKind('D:\\e.gif')).toBe('image');
    expect(fileKind('D:\\f.bmp')).toBe('image');
  });
  it('其他归为 unsupported', () => {
    expect(fileKind('D:\\a.doc')).toBe('unsupported');
    expect(fileKind('D:\\a.exe')).toBe('unsupported');
    expect(fileKind('D:\\noext')).toBe('unsupported');
  });
});

describe('SUPPORTED_EXTS', () => {
  it('包含文本与 office/pdf 扩展名', () => {
    expect(SUPPORTED_EXTS).toContain('txt');
    expect(SUPPORTED_EXTS).toContain('docx');
    expect(SUPPORTED_EXTS).toContain('xlsx');
    expect(SUPPORTED_EXTS).toContain('pdf');
    expect(SUPPORTED_EXTS).toContain('png');
    expect(SUPPORTED_EXTS).toContain('jpg');
  });
});

describe('mergePaths', () => {
  it('合并两组并去重', () => {
    const out = mergePaths(['D:\\a.txt'], ['D:\\b.txt', 'D:\\a.txt']);
    expect(out.sort()).toEqual(['D:\\a.txt', 'D:\\b.txt']);
  });
  it('任一为空时返回另一组', () => {
    expect(mergePaths([], ['D:\\a.txt'])).toEqual(['D:\\a.txt']);
    expect(mergePaths(['D:\\a.txt'], [])).toEqual(['D:\\a.txt']);
  });
  it('两组都空返回空', () => {
    expect(mergePaths([], [])).toEqual([]);
  });
});
