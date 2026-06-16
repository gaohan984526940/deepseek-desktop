import { contextBridge, ipcRenderer } from 'electron';

// 仅向渲染进程暴露读写 API Key 的能力，不暴露文件系统
contextBridge.exposeInMainWorld('api', {
  getApiKey: (): Promise<string> => ipcRenderer.invoke('config:getApiKey'),
  setApiKey: (apiKey: string): Promise<boolean> =>
    ipcRenderer.invoke('config:setApiKey', apiKey),
  getTavilyApiKey: (): Promise<string> =>
    ipcRenderer.invoke('config:getTavilyApiKey'),
  setTavilyApiKey: (key: string): Promise<boolean> =>
    ipcRenderer.invoke('config:setTavilyApiKey', key),
  getZhipuApiKey: (): Promise<string> =>
    ipcRenderer.invoke('config:getZhipuApiKey'),
  setZhipuApiKey: (key: string): Promise<boolean> =>
    ipcRenderer.invoke('config:setZhipuApiKey', key),
  describeImage: (
    apiKey: string,
    dataUrl: string
  ): Promise<{ ok: boolean; text: string; error: string }> =>
    ipcRenderer.invoke('glm:describe', apiKey, dataUrl),
  getConversations: (): Promise<unknown[]> =>
    ipcRenderer.invoke('conv:getAll'),
  saveConversations: (list: unknown[]): Promise<boolean> =>
    ipcRenderer.invoke('conv:saveAll', list),
  getPresetId: (): Promise<string> => ipcRenderer.invoke('config:getPresetId'),
  setPresetId: (id: string): Promise<boolean> =>
    ipcRenderer.invoke('config:setPresetId', id),
  getCompact: (): Promise<{ compactThreshold: number; keepRecent: number }> =>
    ipcRenderer.invoke('config:getCompact'),
  setCompact: (
    compactThreshold: number,
    keepRecent: number
  ): Promise<boolean> =>
    ipcRenderer.invoke('config:setCompact', compactThreshold, keepRecent),
  readFile: (
    filePath: string
  ): Promise<{
    path: string;
    ok: boolean;
    content: string;
    error: string;
  }> => ipcRenderer.invoke('file:read', filePath),
  pickFiles: (): Promise<string[]> => ipcRenderer.invoke('dialog:openFiles'),
  saveFile: (defaultName: string, content: string): Promise<boolean> =>
    ipcRenderer.invoke('dialog:saveFile', defaultName, content),
});
