// 把网页文件复制到 desktop/dist，给 Tauri 打包用（只复制网页需要的文件）
import { cpSync, rmSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
// 用 fileURLToPath 得到真实路径（Windows 上 URL 的 pathname 会多一个斜杠，复制会失败）
const root = fileURLToPath(new URL('../', import.meta.url)), dist = fileURLToPath(new URL('./dist/', import.meta.url));
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
// mini 版不用手势和加猫功能，所以不复制 MediaPipe 的模型（省下约 30 MB）
for (const f of ['index.html', 'mycats.js', 'qcat.js', 'analyze.js', 'fireworks.js', 'flowers', 'lib/three.module.js']) cpSync(join(root, f), join(dist, f), { recursive: true });
console.log('网页文件已复制到 desktop/dist');
