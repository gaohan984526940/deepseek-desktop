import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatResults, search } from './tavily';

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

describe('search', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // 取出 fetch 被调用时实际发送的 body
  function stubFetch(response: Partial<Response> & { json?: () => Promise<unknown> }) {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ results: [] }),
      ...response,
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  it('超长查询词截断到上限，避免 Tavily 400', async () => {
    const fetchMock = stubFetch({});
    const longQuery = 'a'.repeat(500);
    await search('tvly-x', longQuery);
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.query.length).toBeLessThanOrEqual(380);
  });

  it('查询词过短时跳过搜索，不发请求', async () => {
    const fetchMock = stubFetch({});
    const out = await search('tvly-x', 'a');
    expect(out).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('查询词全是空白时跳过搜索', async () => {
    const fetchMock = stubFetch({});
    const out = await search('tvly-x', '   ');
    expect(out).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('查询词去除首尾空白', async () => {
    const fetchMock = stubFetch({});
    await search('tvly-x', '  北京天气  ');
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.query).toBe('北京天气');
  });

  it('401 提示 Key 无效', async () => {
    stubFetch({ ok: false, status: 401 });
    await expect(search('tvly-bad', 'query')).rejects.toThrow('Key 无效');
  });

  it('429 提示额度问题', async () => {
    stubFetch({ ok: false, status: 429 });
    await expect(search('tvly-x', 'query')).rejects.toThrow('额度');
  });

  it('其他错误码不甩锅给 Key，并带出服务端原因', async () => {
    stubFetch({
      ok: false,
      status: 400,
      text: async () => 'Invalid field xyz',
    });
    await expect(search('tvly-x', 'query')).rejects.toThrow('Invalid field xyz');
  });

  it('正常返回时映射结果字段', async () => {
    stubFetch({
      json: async () => ({
        results: [{ title: 't', url: 'u', content: 'c' }],
      }),
    });
    const out = await search('tvly-x', 'query');
    expect(out).toEqual([{ title: 't', url: 'u', content: 'c' }]);
  });
});
