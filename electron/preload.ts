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
  getConversations: (): Promise<unknown[]> =>
    ipcRenderer.invoke('conv:getAll'),
  saveConversations: (list: unknown[]): Promise<boolean> =>
    ipcRenderer.invoke('conv:saveAll', list),
});
