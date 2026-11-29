// 把网页文件复制到 desktop/dist，给 Tauri 打包用（只复制网页需要的文件）
import { cpSync, rmSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url).pathname, dist = new URL('./dist/', import.meta.url).pathname;
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
// mini 版不用手势和加猫功能，所以不复制 MediaPipe 的模型（省下约 30 MB）
for (const f of ['index.html', 'mycats.js', 'flowers', 'lib/three.module.js']) cpSync(root + f, dist + f, { recursive: true });
console.log('网页文件已复制到 desktop/dist');
