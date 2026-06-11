export type Model = 'deepseek-v4-flash' | 'deepseek-v4-pro';

export type Role = 'user' | 'assistant';

// 主进程读文件返回结果
export interface FileReadResult {
  path: string;
  ok: boolean;
  content: string;
  error: string;
}

// 消息中读取的文件（用于界面标签展示）
export interface FileAttachment {
  path: string;
  name: string;
  ok: boolean;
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
      getConversations: () => Promise<unknown[]>;
      saveConversations: (list: unknown[]) => Promise<boolean>;
      getCompact: () => Promise<{
        compactThreshold: number;
        keepRecent: number;
      }>;
      setCompact: (
        compactThreshold: number,
        keepRecent: number
      ) => Promise<boolean>;
      readFile: (filePath: string) => Promise<FileReadResult>;
    };
  }
}
