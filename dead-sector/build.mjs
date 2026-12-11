/* 构建：把 CSS / JS 内联成单文件 HTML（双击即玩，零依赖） */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const read = (f) => readFileSync(join(src, f), 'utf8');

const html = read('index.html');
const css = read('style.css');
const js = ['logic.js', 'a-core.js', 'b-world.js', 'c-ui.js'].map(read).join('\n\n');

const banner = `/*!
 * 死区值班 DEAD SECTOR — 单文件网页游戏
 * 构建产物，请勿直接手改；源码在 src/，由 build.mjs 生成。
 * 无外部依赖：无图片、无字体、无音频文件，全部程序化生成。
 */`;

const out = html
  .replace('/*__CSS__*/', () => css)
  .replace('/*__JS__*/', () => banner + '\n' + js);

// 1) 工程包内的规范产物  2) 工作区根目录的便捷副本（同一份内容，双击即玩）
const dist = join(root, 'dist');
if (!existsSync(dist)) mkdirSync(dist, { recursive: true });
const canonical = join(dist, '死区值班.html');
writeFileSync(canonical, out, 'utf8');
const convenience = join(root, '..', '死区值班.html');
writeFileSync(convenience, out, 'utf8');
console.log('built:', canonical);
console.log('copy :', convenience);
console.log('size :', (out.length / 1024).toFixed(1) + ' KB');
