import { describe, it, expect } from 'vitest';
import { formatResults } from './tavily';

describe('formatResults', () => {
  it('无结果时返回提示', () => {
    const out = formatResults('今天天气', []);
    expect(out).toContain('没有找到结果');
    expect(out).toContain('今天天气');
  });

  it('格式化多条结果含标题/来源/内容', () => {
    const out = formatResults('北京天气', [
      { title: '天气预报', url: 'https://a.com', content: '晴 25 度' },
      { title: '气象台', url: 'https://b.com', content: '无雨' },
    ]);
    expect(out).toContain('[1] 天气预报');
    expect(out).toContain('来源：https://a.com');
    expect(out).toContain('晴 25 度');
    expect(out).toContain('[2] 气象台');
    expect(out).toContain('北京天气');
  });

  it('结果按序编号', () => {
    const out = formatResults('q', [
      { title: 't1', url: 'u1', content: 'c1' },
      { title: 't2', url: 'u2', content: 'c2' },
      { title: 't3', url: 'u3', content: 'c3' },
    ]);
    expect(out).toContain('[1] t1');
    expect(out).toContain('[2] t2');
    expect(out).toContain('[3] t3');
  });
});
