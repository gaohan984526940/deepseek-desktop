import { describe, it, expect } from 'vitest';
import { extractPaths, basename, formatFileContext } from './attachments';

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
      { path: 'D:\\a.txt', ok: true, content: '内容A', error: '' },
    ]);
    expect(out).toContain('=== D:\\a.txt ===');
    expect(out).toContain('内容A');
  });

  it('失败文件标注错误', () => {
    const out = formatFileContext([
      { path: 'D:\\x.txt', ok: false, content: '', error: '文件不存在' },
    ]);
    expect(out).toContain('读取失败：文件不存在');
  });
});
