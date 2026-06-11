import { app, BrowserWindow, ipcMain, Menu } from 'electron';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// 配置文件：%APPDATA%/deepseek-desktop/config.json
const configDir = path.join(app.getPath('userData'));
const configPath = path.join(configDir, 'config.json');
const conversationsPath = path.join(configDir, 'conversations.json');

interface Config {
  apiKey: string;
  tavilyApiKey: string;
  compactThreshold: number;
  keepRecent: number;
}

const DEFAULT_THRESHOLD = 20;
const DEFAULT_KEEP = 6;

function readConfig(): Config {
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      tavilyApiKey:
        typeof parsed.tavilyApiKey === 'string' ? parsed.tavilyApiKey : '',
      compactThreshold:
        typeof parsed.compactThreshold === 'number'
          ? parsed.compactThreshold
          : DEFAULT_THRESHOLD,
      keepRecent:
        typeof parsed.keepRecent === 'number'
          ? parsed.keepRecent
          : DEFAULT_KEEP,
    };
  } catch {
    return {
      apiKey: '',
      tavilyApiKey: '',
      compactThreshold: DEFAULT_THRESHOLD,
      keepRecent: DEFAULT_KEEP,
    };
  }
}

function writeConfig(config: Config): void {
  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

// 去掉默认菜单栏（File / Edit / View …）
Menu.setApplicationMenu(null);

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1000,
    height: 720,
    minWidth: 600,
    minHeight: 480,
    title: 'DeepSeek',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

// IPC：读写 DeepSeek / Tavily API Key（各自保存，互不覆盖）
ipcMain.handle('config:getApiKey', () => readConfig().apiKey);
ipcMain.handle('config:setApiKey', (_event, apiKey: string) => {
  writeConfig({ ...readConfig(), apiKey: String(apiKey ?? '') });
  return true;
});
ipcMain.handle('config:getTavilyApiKey', () => readConfig().tavilyApiKey);
ipcMain.handle('config:setTavilyApiKey', (_event, key: string) => {
  writeConfig({ ...readConfig(), tavilyApiKey: String(key ?? '') });
  return true;
});
ipcMain.handle('config:getCompact', () => {
  const c = readConfig();
  return { compactThreshold: c.compactThreshold, keepRecent: c.keepRecent };
});
ipcMain.handle(
  'config:setCompact',
  (_event, compactThreshold: number, keepRecent: number) => {
    writeConfig({
      ...readConfig(),
      compactThreshold: Number(compactThreshold) || DEFAULT_THRESHOLD,
      keepRecent: Number(keepRecent) || DEFAULT_KEEP,
    });
    return true;
  }
);

// IPC：读写会话列表（整存整取，渲染进程负责增删改）
ipcMain.handle('conv:getAll', () => {
  try {
    const raw = fs.readFileSync(conversationsPath, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
});
ipcMain.handle('conv:saveAll', (_event, list: unknown) => {
  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(
    conversationsPath,
    JSON.stringify(Array.isArray(list) ? list : [], null, 2),
    'utf-8'
  );
  return true;
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
