// 智谱 GLM-4V-Flash：免费多模态模型，用于把图片转成文字描述（含图内文字）
// 实际网络请求在主进程发起（避开渲染进程 CORS），这里只调 IPC。

// 单张图的识别结果（用于拼上下文与界面标签）
export interface ImageResult {
  name: string;
  ok: boolean;
  text: string;
  error: string;
}

/**
 * 把图片识别结果拼成给 DeepSeek 的上下文字符串。
 * 失败的图也标注出来。纯函数，便于单元测试。
 */
export function formatImageContext(results: ImageResult[]): string {
  if (results.length === 0) return '';
  const blocks = results.map((r) => {
    if (!r.ok) {
      return `=== 图片：${r.name} ===\n（识别失败：${r.error}）`;
    }
    return `=== 图片：${r.name} ===\n${r.text}`;
  });
  return [
    '以下是用户上传图片的识别内容（由视觉模型转写），请据此回答：',
    '',
    blocks.join('\n\n'),
  ].join('\n');
}

/**
 * 调 GLM-4V-Flash 识别一张图片，返回文字描述。
 * dataUrl 为 data:image/...;base64,xxx 格式。
 * 经主进程 IPC 发起请求（避开 CORS）。出错抛出带友好信息的 Error。
 */
export async function describeImage(
  apiKey: string,
  dataUrl: string
): Promise<string> {
  const res = await window.api.describeImage(apiKey, dataUrl);
  if (!res.ok) {
    throw new Error(res.error || '图片识别失败');
  }
  return res.text;
}
