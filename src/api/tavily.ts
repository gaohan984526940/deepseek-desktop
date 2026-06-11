const TAVILY_URL = 'https://api.tavily.com/search';

export interface SearchResult {
  title: string;
  url: string;
  content: string;
}

/**
 * 把搜索结果格式化成给 DeepSeek 的上下文字符串。
 * 纯函数，便于单元测试。
 */
export function formatResults(query: string, results: SearchResult[]): string {
  if (results.length === 0) {
    return `（联网搜索「${query}」没有找到结果，请基于已有知识回答。）`;
  }
  const items = results
    .map(
      (r, i) =>
        `[${i + 1}] ${r.title}\n来源：${r.url}\n${r.content}`
    )
    .join('\n\n');
  return [
    `以下是关于「${query}」的实时联网搜索结果，请基于这些信息回答用户问题，并在合适处标注引用来源：`,
    '',
    items,
  ].join('\n');
}

/**
 * 调 Tavily 搜索，返回前若干条结果。出错时抛出带友好信息的 Error。
 */
export async function search(
  apiKey: string,
  query: string,
  maxResults = 5,
  signal?: AbortSignal
): Promise<SearchResult[]> {
  let res: Response;
  try {
    res = await fetch(TAVILY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query,
        max_results: maxResults,
        search_depth: 'basic',
      }),
      signal,
    });
  } catch (e) {
    throw new Error(`联网搜索请求失败：${(e as Error).message}`);
  }

  if (!res.ok) {
    throw new Error(`联网搜索失败（${res.status}），请检查 Tavily Key`);
  }

  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  return results.map((r: any) => ({
    title: String(r?.title ?? ''),
    url: String(r?.url ?? ''),
    content: String(r?.content ?? ''),
  }));
}
