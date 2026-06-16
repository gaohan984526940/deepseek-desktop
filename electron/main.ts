import { app, BrowserWindow, ipcMain, Menu, dialog } from 'electron';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);

// 配置文件：%APPDATA%/deepseek-desktop/config.json
const configDir = path.join(app.getPath('userData'));
const configPath = path.join(configDir, 'config.json');
const conversationsPath = path.join(configDir, 'conversations.json');

interface Config {
  apiKey: string;
  tavilyApiKey: string;
  zhipuApiKey: string;
  compactThreshold: number;
  keepRecent: number;
  presetId: string;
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
      zhipuApiKey:
        typeof parsed.zhipuApiKey === 'string' ? parsed.zhipuApiKey : '',
      compactThreshold:
        typeof parsed.compactThreshold === 'number'
          ? parsed.compactThreshold
          : DEFAULT_THRESHOLD,
      keepRecent:
        typeof parsed.keepRecent === 'number'
          ? parsed.keepRecent
          : DEFAULT_KEEP,
      presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'none',
    };
  } catch {
    return {
      apiKey: '',
      tavilyApiKey: '',
      zhipuApiKey: '',
      compactThreshold: DEFAULT_THRESHOLD,
      keepRecent: DEFAULT_KEEP,
      presetId: 'none',
    };
  }
}

function writeConfig(config: Config): void {
  fs.mkdirSync(configDir, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf-8');
}

// 去掉默认菜单栏（File / Edit / View …）
Menu.setApplicationMenu(null);

// 窗口/任务栏图标：dev 时指向项目根 build/icon.ico
const iconPath = path.join(__dirname, '../build/icon.ico');

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1000,
    height: 720,
    minWidth: 600,
    minHeight: 480,
    title: 'DeepSeek',
    icon: iconPath,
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
ipcMain.handle('config:getZhipuApiKey', () => readConfig().zhipuApiKey);
ipcMain.handle('config:setZhipuApiKey', (_event, key: string) => {
  writeConfig({ ...readConfig(), zhipuApiKey: String(key ?? '') });
  return true;
});

// IPC：调智谱 GLM-4V-Flash 识别图片（必须在主进程发，避开渲染进程 CORS 限制）
const GLM_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const GLM_IMAGE_PROMPT =
  '请详细描述这张图片的内容；如果图中包含文字，请完整地把文字内容也提取出来。';

ipcMain.handle(
  'glm:describe',
  async (_event, apiKey: string, dataUrl: string) => {
    const out = { ok: false, text: '', error: '' };
    try {
      const res = await fetch(GLM_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'glm-4v-flash',
          messages: [
            {
              role: 'user',
              content: [
                { type: 'image_url', image_url: { url: dataUrl } },
                { type: 'text', text: GLM_IMAGE_PROMPT },
              ],
            },
          ],
        }),
      });
      if (!res.ok) {
        out.error = `图片识别失败（${res.status}），请检查智谱 Key`;
        return out;
      }
      const data: any = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || text.trim() === '') {
        out.error = '图片识别返回为空';
        return out;
      }
      out.ok = true;
      out.text = text.trim();
    } catch (e) {
      out.error = `图片识别请求失败：${(e as Error).message}`;
    }
    return out;
  }
);
ipcMain.handle('config:getPresetId', () => readConfig().presetId);
ipcMain.handle('config:setPresetId', (_event, id: string) => {
  writeConfig({ ...readConfig(), presetId: String(id ?? 'none') });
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

// IPC：读取指定路径的文件内容（文本 / Word / Excel / PDF / 图片）
const MAX_FILE_BYTES = 1024 * 1024; // 文本 1MB 上限
const MAX_OUTPUT_CHARS = 200_000; // 解析后文字上限，防超大文档撑爆上下文
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 图片 5MB 上限（GLM-4V-Flash 限制）
const TEXT_EXTS = new Set([
  '.txt', '.md', '.markdown', '.json', '.js', '.ts', '.tsx', '.jsx',
  '.py', '.java', '.go', '.rs', '.c', '.cpp', '.h', '.cs', '.rb', '.php',
  '.html', '.css', '.scss', '.xml', '.yaml', '.yml', '.toml', '.ini',
  '.csv', '.log', '.sh', '.sql', '.vue', '.svelte',
]);
// 图片扩展名 → MIME 类型（拼 data URL 用）
const IMAGE_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
};

function truncate(text: string, limit: number): string {
  return Buffer.byteLength(text, 'utf-8') > limit || text.length > limit
    ? text.slice(0, limit) + '\n…（内容过大，已截断）'
    : text;
}

// .docx → 纯文字（mammoth）
async function readDocx(filePath: string): Promise<string> {
  const mammoth = require('mammoth');
  const { value } = await mammoth.extractRawText({ path: filePath });
  return value;
}

// .xlsx → 各 sheet 转 CSV 文本（xlsx）
function readXlsx(filePath: string): string {
  const XLSX = require('xlsx');
  const wb = XLSX.readFile(filePath);
  return wb.SheetNames.map((name: string) => {
    const csv = XLSX.utils.sheet_to_csv(wb.Sheets[name]);
    return `# Sheet: ${name}\n${csv}`;
  }).join('\n\n');
}

// .pdf → 纯文字（pdf-parse，直接引内部实现避开其调试入口）
async function readPdf(filePath: string): Promise<string> {
  const pdfParse = require('pdf-parse/lib/pdf-parse.js');
  const data = await pdfParse(fs.readFileSync(filePath));
  return data.text;
}

ipcMain.handle('file:read', async (_event, filePath: string) => {
  const result = {
    path: filePath,
    ok: false,
    kind: 'text' as 'text' | 'image',
    content: '',
    dataUrl: '',
    error: '',
  };
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      result.error = '不是文件';
      return result;
    }
    const ext = path.extname(filePath).toLowerCase();
    // 图片：读成 base64 data URL，交给渲染端走视觉模型识别
    if (IMAGE_MIME[ext]) {
      if (stat.size > MAX_IMAGE_BYTES) {
        result.error = '图片过大（上限 5MB）';
        return result;
      }
      const b64 = fs.readFileSync(filePath).toString('base64');
      result.kind = 'image';
      result.dataUrl = `data:${IMAGE_MIME[ext]};base64,${b64}`;
      result.ok = true;
      return result;
    }
    let content: string;
    if (ext === '.docx') {
      content = truncate(await readDocx(filePath), MAX_OUTPUT_CHARS);
    } else if (ext === '.xlsx') {
      content = truncate(readXlsx(filePath), MAX_OUTPUT_CHARS);
    } else if (ext === '.pdf') {
      content = truncate(await readPdf(filePath), MAX_OUTPUT_CHARS);
    } else if (TEXT_EXTS.has(ext)) {
      content = truncate(fs.readFileSync(filePath, 'utf-8'), MAX_FILE_BYTES);
    } else {
      result.error = '不支持的文件类型';
      return result;
    }
    result.ok = true;
    result.content = content;
  } catch (e) {
    result.error = (e as Error).message;
  }
  return result;
});

// IPC：弹系统文件选择框，返回选中文件的绝对路径数组（取消则空数组）
ipcMain.handle('dialog:openFiles', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: '选择文件',
    properties: ['openFile', 'multiSelections'],
    filters: [
      {
        name: '支持的文件',
        extensions: [
          'txt', 'md', 'markdown', 'json', 'js', 'ts', 'tsx', 'jsx',
          'py', 'java', 'go', 'rs', 'c', 'cpp', 'h', 'cs', 'rb', 'php',
          'html', 'css', 'scss', 'xml', 'yaml', 'yml', 'toml', 'ini',
          'csv', 'log', 'sh', 'sql', 'vue', 'svelte',
          'docx', 'xlsx', 'pdf',
          'png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp',
        ],
      },
      { name: '全部文件', extensions: ['*'] },
    ],
  });
  return canceled ? [] : filePaths;
});

// IPC：弹保存框，把文本写入用户选择的文件。返回是否成功
ipcMain.handle(
  'dialog:saveFile',
  async (_event, defaultName: string, content: string) => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '导出对话',
      defaultPath: defaultName,
      filters: [
        { name: 'Markdown', extensions: ['md'] },
        { name: '文本', extensions: ['txt'] },
      ],
    });
    if (canceled || !filePath) return false;
    try {
      fs.writeFileSync(filePath, String(content ?? ''), 'utf-8');
      return true;
    } catch {
      return false;
    }
  }
);

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
