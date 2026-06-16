import { describe, it, expect } from 'vitest';
import { formatImageContext } from './glm';

describe('formatImageContext', () => {
  it('空数组返回空串', () => {
    expect(formatImageContext([])).toBe('');
  });

  it('成功识别含文件名与描述', () => {
    const out = formatImageContext([
      { name: '图.png', ok: true, text: '一只猫坐在桌上', error: '' },
    ]);
    expect(out).toContain('图.png');
    expect(out).toContain('一只猫坐在桌上');
  });

  it('识别失败标注错误', () => {
    const out = formatImageContext([
      { name: 'x.jpg', ok: false, text: '', error: '识别超时' },
    ]);
    expect(out).toContain('识别失败：识别超时');
  });

  it('多张图分块', () => {
    const out = formatImageContext([
      { name: 'a.png', ok: true, text: '描述A', error: '' },
      { name: 'b.png', ok: true, text: '描述B', error: '' },
    ]);
    expect(out).toContain('描述A');
    expect(out).toContain('描述B');
  });
});
