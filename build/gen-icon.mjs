// 从 build/app-icon.svg 生成应用图标 build/icon.ico（多尺寸）
// 用法：node build/gen-icon.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';
import pngToIco from 'png-to-ico';

const dir = path.dirname(fileURLToPath(import.meta.url));
const svg = readFileSync(path.join(dir, 'app-icon.svg'));

// .ico 内嵌的标准尺寸
const sizes = [16, 24, 32, 48, 64, 128, 256];

const pngs = await Promise.all(
  sizes.map((s) => sharp(svg).resize(s, s).png().toBuffer())
);

const ico = await pngToIco(pngs);
writeFileSync(path.join(dir, 'icon.ico'), ico);

// 顺带导出一张 256 PNG，给 Linux/调试用
writeFileSync(path.join(dir, 'icon.png'), pngs[pngs.length - 1]);

console.log('已生成 build/icon.ico 与 build/icon.png');
