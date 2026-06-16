export type Model = 'deepseek-v4-flash' | 'deepseek-v4-pro';

export type Role = 'user' | 'assistant';

// 主进程读文件返回结果
// kind='image' 时 dataUrl 有值（base64），content 为空；其余 kind 用 content
export interface FileReadResult {
  path: string;
  ok: boolean;
  kind: 'text' | 'image';
  content: string;
  dataUrl: string;
  error: string;
}

// 消息中读取的文件（用于界面标签展示）
export interface FileAttachment {
  path: string;
  name: string;
  ok: boolean;
  isImage?: boolean; // 图片走识别，标签文案不同
}

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  reasoning?: string; // 思考过程（仅 assistant，深度思考时）
  error?: string; // 出错时的友好提示
  done?: boolean; // 流式是否结束
  searching?: boolean; // 联网搜索中
  compacting?: boolean; // 压缩历史中
  reading?: boolean; // 读取文件中
  attachments?: FileAttachment[]; // 本条消息读取的文件
}

// 发给 API 的精简消息（含联网时注入的 system 角色）
export interface ApiMessage {
  role: Role | 'system';
  content: string;
}

// preload 暴露的接口
declare global {
  interface Window {
    api: {
      getApiKey: () => Promise<string>;
      setApiKey: (apiKey: string) => Promise<boolean>;
      getTavilyApiKey: () => Promise<string>;
      setTavilyApiKey: (key: string) => Promise<boolean>;
      getZhipuApiKey: () => Promise<string>;
      setZhipuApiKey: (key: string) => Promise<boolean>;
      describeImage: (
        apiKey: string,
        dataUrl: string
      ) => Promise<{ ok: boolean; text: string; error: string }>;
      getConversations: () => Promise<unknown[]>;
      saveConversations: (list: unknown[]) => Promise<boolean>;
      getPresetId: () => Promise<string>;
      setPresetId: (id: string) => Promise<boolean>;
      getCompact: () => Promise<{
        compactThreshold: number;
        keepRecent: number;
      }>;
      setCompact: (
        compactThreshold: number,
        keepRecent: number
      ) => Promise<boolean>;
      readFile: (filePath: string) => Promise<FileReadResult>;
      pickFiles: () => Promise<string[]>;
      saveFile: (defaultName: string, content: string) => Promise<boolean>;
    };
  }
}
