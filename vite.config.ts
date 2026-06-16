import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import electron from 'vite-plugin-electron';
import renderer from 'vite-plugin-electron-renderer';

export default defineConfig({
  server: {
    port: 5317,
    strictPort: true, // 端口被占用时直接报错，不自动切换
  },
  plugins: [
    react(),
    electron([
      {
        // 主进程
        entry: 'electron/main.ts',
      },
      {
        // 预加载脚本
        entry: 'electron/preload.ts',
        onstart(options) {
          options.reload();
        },
      },
    ]),
    renderer(),
  ],
});
