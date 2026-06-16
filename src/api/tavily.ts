const TAVILY_URL = 'https://api.tavily.com/search';

// Tavily 限制查询词长度，超过会返回 400。留点余量截到 380。
const MAX_QUERY_LEN = 380;
// Tavily 要求查询词至少 2 个字符，过短会返回 400。
const MIN_QUERY_LEN = 2;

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
  // 超长查询词 Tavily 会拒（400），截断到上限；并去掉首尾空白
  const q = query.trim().slice(0, MAX_QUERY_LEN);

  // 查询词过短 Tavily 也会拒（400）；直接跳过搜索、返回空结果，由模型用已有知识回答
  if (q.length < MIN_QUERY_LEN) {
    return [];
  }

  let res: Response;
  try {
    res = await fetch(TAVILY_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query: q,
        max_results: maxResults,
        search_depth: 'basic',
      }),
      signal,
    });
  } catch (e) {
    throw new Error(`联网搜索请求失败：${(e as Error).message}`);
  }

  if (!res.ok) {
    // 401/403 才是 Key 的问题；其余区分提示，避免误导
    if (res.status === 401 || res.status === 403) {
      throw new Error('联网搜索失败：Tavily Key 无效或已过期，请检查');
    }
    if (res.status === 429) {
      throw new Error('联网搜索失败：Tavily 额度已用尽或请求过于频繁');
    }
    // 其余错误：把 Tavily 返回的具体原因带出来，便于定位
    const detail = await res.text().catch(() => '');
    throw new Error(`联网搜索失败（${res.status}）：${detail.slice(0, 200)}`);
  }

  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  return results.map((r: any) => ({
    title: String(r?.title ?? ''),
    url: String(r?.url ?? ''),
    content: String(r?.content ?? ''),
  }));
}
