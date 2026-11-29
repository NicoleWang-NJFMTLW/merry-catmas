// 🐱 加入你的猫：在网页里选照片 → 在你自己的浏览器里处理 → 生成照片花和花瓣猫脸
// 照片不会上传：处理用的是你设备的算力，结果只存在这个浏览器里（IndexedDB），随时可以清除。

import { BREEDS, EYES, makeSpec, drawCat } from './qcat.js?v=5';
import { analyzeCat } from './analyze.js?v=5';

// ================= 使用统计：只发数字（打开次数、生成次数、猫和照片的数量），不发名字和照片 =================
const STATS = 'https://merry-catmas-stats.cf-scholaros-overflow.workers.dev/hit';
export function track(e, extra = {}) {
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return;        // 本机测试不计数
  try { fetch(STATS, { method: 'POST', mode: 'cors', keepalive: true, headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ e, ...extra }) }).catch(() => {}); } catch (err) {}
}

// ================= 存储（浏览器自带的本地数据库 IndexedDB）=================
const DB = 'merry-catmas', STORE = 'cats';
function db() {
  return new Promise((ok, fail) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => fail(r.error);
  });
}
async function dbDo(mode, fn) {
  const d = await db();
  return new Promise((ok, fail) => {
    const tx = d.transaction(STORE, mode), st = tx.objectStore(STORE);
    const req = fn(st);
    tx.oncomplete = () => ok(req && req.result);
    tx.onerror = () => fail(tx.error);
  });
}
const saveAll = (cats) => dbDo('readwrite', (st) => st.put(cats, 'all'));
const readAll = () => dbDo('readonly', (st) => st.get('all'));
export const clearMyCats = () => dbDo('readwrite', (st) => st.delete('all'));
async function removeMyCat(k) { const all = (await readAll()) || []; all.splice(k, 1); await saveAll(all); }

// 读出已经保存的猫，变成网页能直接用的格式
export async function loadMyCats() {
  let saved;
  try { saved = await readAll(); } catch (e) { return []; }
  if (!saved || !saved.length) return [];
  return saved.map((c) => ({
    name: c.name, local: true, facePhoto: c.facePhoto, faceData: c.face, q: c.q,
    photos: c.photos.map((p) => ({ t: URL.createObjectURL(p.t), l: URL.createObjectURL(p.l) })),
  }));
}

// ================= 后台处理线程 =================
let worker = null, ready = null, seq = 0;
const waiting = new Map();
function startWorker() {
  if (ready) return ready;
  worker = new Worker('./photo-worker.js?v=5');
  worker.onmessage = (e) => { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); e.data.error ? w.fail(new Error(e.data.error)) : w.ok(e.data); } };
  ready = call({ type: 'init' });
  return ready;
}
function call(msg, transfer = []) {
  const id = ++seq;
  return new Promise((ok, fail) => { waiting.set(id, { ok, fail }); worker.postMessage({ ...msg, id }, transfer); });
}
const detectCat = async (bmp) => (await call({ type: 'detect', bitmap: bmp }, [bmp])).box;
const segmentCat = async (bmp) => call({ type: 'segment', bitmap: bmp }, [bmp]);

// ================= 图片工具 =================
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const toBlob = (c, q = 0.85) => new Promise((ok) => c.toBlob(ok, 'image/jpeg', q));   // 重新编码：照片里的拍摄地点等隐藏信息会被去掉
async function decode(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) { throw new Error(`${file.name} 打不开（如果是 iPhone 的 HEIC 格式，请先转成 JPG）`); }
}
function crop(img, x, y, side, size) {
  const c = canvas(size, size), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.fillStyle = '#f6e3e6'; g.fillRect(0, 0, size, size);
  g.drawImage(img, x, y, side, side, 0, 0, size, size);
  return c;
}
// 以猫为中心、偏上一点裁成正方形（找不到猫就取中间偏上）
function catSquare(img, box) {
  const W = img.width, H = img.height;
  let side = Math.min(W, H), cx = W / 2, cy = H * 0.45;
  if (box) {
    const [bx, by, bw, bh] = box;
    side = Math.min(W, H, Math.max(bw, bh) * 1.1);
    cx = bx + bw / 2; cy = by + Math.min(bh, bw) * 0.45;
  }
  return [Math.min(Math.max(cx - side / 2, 0), W - side), Math.min(Math.max(cy - side / 2, 0), H - side), side];
}

// ================= 花瓣猫脸：抠出猫头 → 取色 → 算出起伏 =================
async function makeFace(img, box) {
  const W = img.width, H = img.height;
  // 1. 先裁出猫头附近：猫的方框的上部
  let side, x0, y0;
  if (box) {
    const [bx, by, bw, bh] = box;
    side = Math.min(W, H, Math.min(bw * 1.08, bh * 1.15));
    x0 = bx + bw / 2 - side / 2; y0 = by - side * 0.06;
  } else { side = Math.min(W, H) * 0.8; x0 = (W - side) / 2; y0 = H * 0.45 - side / 2; }
  x0 = Math.min(Math.max(x0, 0), W - side); y0 = Math.min(Math.max(y0, 0), H - side);
  const S = 512, cimg = crop(img, x0, y0, side, S);
  // 2. 抠出猫的像素
  const seg = await segmentCat(await createImageBitmap(cimg));
  let mask = seg.mask, mw = seg.w, mh = seg.h;
  let count = 0; for (let i = 0; i < mask.length; i++) count += mask[i];
  if (count < mask.length * 0.06) {           // 抠不出来：用一个通用的猫头形状
    mask = new Uint8Array(S * S); mw = mh = S;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = i / S * 2 - 1, y = 1 - j / S * 2;
      const head = (x / 0.8) ** 2 + ((y + 0.15) / 0.7) ** 2 < 1;
      const ear = (sx) => { const u = sx * x; return y > 0.25 && y < 0.95 && u > 0.25 && u < 0.8 && (y - 0.25) < 2.8 * Math.min(u - 0.25, 0.8 - u); };
      mask[j * S + i] = head || ear(1) || ear(-1) ? 1 : 0;
    }
  }
  // 3. 降到 120×120 的格子
  const G = 120;
  const small = canvas(G, G).getContext('2d');
  small.imageSmoothingQuality = 'high';
  small.drawImage(cimg, 0, 0, G, G);
  const px = small.getImageData(0, 0, G, G).data;
  const m = new Uint8Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    let s = 0, n = 0;
    const ya = Math.floor(j * mh / G), yb = Math.floor((j + 1) * mh / G), xa = Math.floor(i * mw / G), xb = Math.floor((i + 1) * mw / G);
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) { s += mask[y * mw + x]; n++; }
    m[j * G + i] = s > n * 0.5 ? 1 : 0;
  }
  // 4. 只留最大的一块
  keepLargest(m, G);
  // 5. 切掉下巴以下的身体：头宽 ≈ 上部几行里的宽度，头高大约是头宽
  let top = G, bottom = -1;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (m[j * G + i]) { top = Math.min(top, j); bottom = Math.max(bottom, j); }
  if (bottom < 0) return null;
  const widths = [];
  for (let j = top + Math.round((bottom - top) * 0.25); j <= top + Math.round((bottom - top) * 0.5); j++) {
    let a = G, b = -1; for (let i = 0; i < G; i++) if (m[j * G + i]) { a = Math.min(a, i); b = Math.max(b, i); }
    if (b >= a) widths.push(b - a + 1);
  }
  widths.sort((p, q) => p - q);
  const headW = widths.length ? widths[Math.floor(widths.length * 0.7)] : G;
  const chin = Math.min(G, top + Math.round(headW * 1.0));
  for (let j = chin; j < G; j++) for (let i = 0; i < G; i++) m[j * G + i] = 0;
  keepLargest(m, G);
  // 6. 厚度：离轮廓越远越厚（中间鼓、边缘薄）
  const dt = distance(m, G);
  let dmax = 1e-6; for (const v of dt) dmax = Math.max(dmax, v);
  const z = dt.map((v) => Math.sqrt(v / dmax));
  // 7. 表面朝向、细节程度
  const at = (a, i, j) => a[Math.min(G - 1, Math.max(0, j)) * G + Math.min(G - 1, Math.max(0, i))];
  const lum = new Float32Array(G * G);
  for (let k = 0; k < G * G; k++) lum[k] = px[k * 4] * 0.299 + px[k * 4 + 1] * 0.587 + px[k * 4 + 2] * 0.114;
  let x1 = G, x2 = -1, y1 = G, y2 = -1;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) if (m[j * G + i]) { x1 = Math.min(x1, i); x2 = Math.max(x2, i); y1 = Math.min(y1, j); y2 = Math.max(y2, j); }
  const cx = (x1 + x2 + 1) / 2, cy = (y1 + y2 + 1) / 2, half = Math.max(x2 + 1 - x1, y2 + 1 - y1) / 2;
  const X = (i) => +((i + 0.5 - cx) / half).toFixed(3), Y = (j) => +(-(j + 0.5 - cy) / half).toFixed(3);
  const points = [], rim = [];
  const k12 = G / 10;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const k = j * G + i;
    if (!m[k]) continue;
    const gx = (at(z, i + 1, j) - at(z, i - 1, j)) / 2 * k12, gy = (at(z, i, j + 1) - at(z, i, j - 1)) / 2 * k12;
    const nl = Math.hypot(gx, gy, 1);
    const lap = Math.abs(at(lum, i + 1, j) + at(lum, i - 1, j) + at(lum, i, j + 1) + at(lum, i, j - 1) - 4 * lum[k]);
    points.push([X(i), Y(j), +z[k].toFixed(3), px[k * 4], px[k * 4 + 1], px[k * 4 + 2], +(-gx / nl).toFixed(2), +(gy / nl).toFixed(2), +Math.min(1, lap / 25).toFixed(2)]);
    if (!at(m, i + 1, j) || !at(m, i - 1, j) || !at(m, i, j + 1) || !at(m, i, j - 1)) rim.push([X(i), Y(j), +z[k].toFixed(3)]);
  }
  // 轮廓点按角度排好，隔几个取一个
  rim.sort((a, b) => Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
  return { grid: G, points, rim: rim.filter((_, k) => k % 3 === 0) };
}
function keepLargest(m, G) {
  const lab = new Int32Array(G * G); let best = 0, bestN = 0, cur = 0;
  for (let s = 0; s < G * G; s++) {
    if (!m[s] || lab[s]) continue;
    cur++; let n = 0; const st = [s]; lab[s] = cur;
    while (st.length) {
      const k = st.pop(); n++;
      const i = k % G, j = (k / G) | 0;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj, q = b * G + a;
        if (a >= 0 && a < G && b >= 0 && b < G && m[q] && !lab[q]) { lab[q] = cur; st.push(q); }
      }
    }
    if (n > bestN) { bestN = n; best = cur; }
  }
  for (let k = 0; k < G * G; k++) m[k] = lab[k] === best && best ? 1 : 0;
}
function distance(m, G) {           // 每个格子到轮廓外面的距离（两遍扫描的近似算法）
  const d = new Float32Array(G * G).map((_, k) => (m[k] ? 1e9 : 0));
  const R = Math.SQRT2;
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const k = j * G + i; if (!d[k]) continue;
    const up = j ? d[k - G] : 0, left = i ? d[k - 1] : 0, ul = i && j ? d[k - G - 1] : 0, ur = j && i < G - 1 ? d[k - G + 1] : 0;
    d[k] = Math.min(d[k], up + 1, left + 1, ul + R, ur + R);
  }
  for (let j = G - 1; j >= 0; j--) for (let i = G - 1; i >= 0; i--) {
    const k = j * G + i; if (!d[k]) continue;
    const dn = j < G - 1 ? d[k + G] : 0, rt = i < G - 1 ? d[k + 1] : 0, dr = j < G - 1 && i < G - 1 ? d[k + G + 1] : 0, dl = j < G - 1 && i ? d[k + G - 1] : 0;
    d[k] = Math.min(d[k], dn + 1, rt + 1, dr + R, dl + R);
  }
  return d;
}

// ================= 面板 =================
const MAX_PER_CAT = 20, MAX_TOTAL = 140;
const css = `
#mc { position: fixed; inset: 0; z-index: 20; display: none; align-items: center; justify-content: center; background: rgba(20, 14, 36, 0.55); backdrop-filter: blur(8px); }
#mc.open { display: flex; }
#mc .box { width: min(720px, 92vw); max-height: 86vh; overflow: auto; background: #fffafc; border-radius: 22px; padding: 26px 28px 22px; color: #6d4a5c; box-shadow: 0 30px 80px rgba(0,0,0,.35); font-family: "PingFang SC", "Songti SC", sans-serif; }
#mc h2 { margin: 0 0 4px; font-weight: 500; font-size: 22px; }
#mc .tip { font-size: 13px; color: #a3889a; margin: 0 0 16px; line-height: 1.6; }
#mc .cat { border: 1.5px dashed #e7c6d5; border-radius: 16px; padding: 12px 14px; margin-bottom: 12px; }
#mc .cat.over { background: #fdf0f5; border-color: #d98fb0; }
#mc .row { display: flex; gap: 10px; align-items: center; }
#mc input[type=text] { flex: 1; border: 1px solid #ecd3de; border-radius: 10px; padding: 8px 12px; font: inherit; color: #6d4a5c; background: #fff; }
#mc button { border: none; border-radius: 999px; padding: 8px 16px; font: inherit; font-size: 13px; cursor: pointer; background: #f6e3ec; color: #8d5f74; }
#mc button.main { background: linear-gradient(90deg, #e59bbb, #b79be6); color: #fff; padding: 10px 24px; font-size: 15px; }
#mc button:disabled { opacity: .5; cursor: default; }
#mc .thumbs { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; min-height: 22px; }
#mc .thumbs div { position: relative; width: 58px; height: 58px; border-radius: 10px; background: #f6e3e6 center/cover; cursor: pointer; border: 2px solid transparent; }
#mc .thumbs div.face { border-color: #e08aae; }
#mc .thumbs div.face::after { content: '正脸'; position: absolute; left: 2px; bottom: 2px; font-size: 10px; background: #e08aae; color: #fff; border-radius: 6px; padding: 0 4px; }
#mc .thumbs div b { position: absolute; right: -5px; top: -5px; width: 18px; height: 18px; border-radius: 50%; background: #c58aa5; color: #fff; font-size: 12px; line-height: 18px; text-align: center; font-weight: 400; }
#mc .hint { font-size: 12px; color: #b79aab; margin-top: 6px; }
#mc .foot { display: flex; justify-content: space-between; align-items: center; margin-top: 14px; gap: 10px; flex-wrap: wrap; }
#mc .status { font-size: 13px; color: #a07090; min-height: 18px; }
#mc .qrow { display: flex; gap: 12px; margin-top: 10px; align-items: flex-start; }
#mc .qprev { flex: 0 0 92px; height: 100px; background: linear-gradient(180deg, #2a2346, #4a3558); border-radius: 12px; display: flex; align-items: flex-end; justify-content: center; }
#mc .qprev svg { width: 84px; height: 92px; }
#mc .qopts { flex: 1; min-width: 0; }
#mc .qcol { flex: 0 0 92px; }
#mc .qnote { margin-top: 4px; text-align: center; font-size: 11px; color: #b08aa0; }
#mc .mine { margin-bottom: 12px; }
#mc .mine span:hover { background: #fde; }
#mc .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 6px; }
#mc .chips span { font-size: 12px; padding: 3px 9px; border-radius: 999px; background: #f6e9ef; color: #8d5f74; cursor: pointer; border: 1px solid transparent; }
#mc .chips span.on { background: #fff; border-color: #e08aae; color: #c0507f; }
#mc .chips i { font-style: normal; display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 4px; vertical-align: -1px; }
#mc .lbl { font-size: 11px; color: #b79aab; margin: 2px 0 3px; }
`;

export function setupPanel({ myCats = [] }) {
  const hasCats = myCats.length > 0;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const el = document.createElement('div');
  el.id = 'mc';
  el.innerHTML = `
    <div class="box">
      <h2>🐱 加入你的猫</h2>
      <p class="tip">选一个品种，树下就会多一只 Q 版的它；照片会变成飘在空中、挂在树上的照片花，「正脸」照还会拼成花瓣猫脸（比 ✌️ 或按数字键看）。每只猫最多 ${MAX_PER_CAT} 张照片。<br>
      照片只在你的浏览器里处理，<b>不会上传</b>到任何地方；结果只保存在这个浏览器里，随时可以清除。</p>
      ${hasCats ? `<div class="mine"><div class="lbl">已经在树下的猫（新生成的会加在后面，最多 9 只）</div><div class="chips">${myCats.map((c, k) => `<span data-k="${k}">${c.name.replace(/[<>&"]/g, '')} ✕</span>`).join('')}</div></div>` : ''}
      <div class="cats"></div>
      <button class="add">＋ 再加一只猫</button>
      <div class="foot">
        <span class="status"></span>
        <span class="row">
          ${hasCats ? '<button class="clear">清除我的猫</button>' : ''}
          <button class="close">取消</button>
          <button class="main go">生成 ✨</button>
        </span>
      </div>
    </div>`;
  document.body.appendChild(el);
  const list = el.querySelector('.cats'), status = el.querySelector('.status');
  const entries = [];

  function addCat() {
    const ent = { files: [], face: 0, breed: 'photo', eyes: null, long: null, kitten: false, auto: null, analyzing: false, token: 0 };
    const card = document.createElement('div');
    card.className = 'cat';
    card.innerHTML = `
      <div class="row"><input type="text" placeholder="猫的名字" maxlength="12"><button class="pick">选择照片</button><button class="del">删除</button></div>
      <input type="file" accept="image/*" multiple hidden>
      <div class="qrow">
        <div class="qcol"><div class="qprev"></div><div class="qnote"></div></div>
        <div class="qopts">
          <div class="lbl">品种</div><div class="chips breeds"></div>
          <div class="lbl">眼睛</div><div class="chips eyes"></div>
          <div class="chips more"><span data-k="long">长毛</span><span data-k="kitten">小奶猫</span></div>
        </div>
      </div>
      <div class="thumbs"></div>
      <div class="hint">也可以把照片直接拖到这个框里</div>`;
    const qnote = card.querySelector('.qnote'), qprev = card.querySelector('.qprev'), brEl = card.querySelector('.breeds'), eyEl = card.querySelector('.eyes'), moreEl = card.querySelector('.more');
    const EYE_OPTS = [...Object.entries(EYES).map(([k, v]) => [k, [k, k], v]), ['异色', ['蓝', '黄'], 'linear-gradient(90deg,#6fa6e0 50%,#e2c23a 50%)']];
    const curSpec = () => {
      const b = BREEDS.find((x) => x.id === ent.breed);
      return makeSpec(ent.breed, { eyes: ent.eyes || (ent.breed === 'photo' && ent.auto ? null : b.eyes), long: ent.long ?? !!b.long, kitten: ent.kitten, auto: ent.auto });
    };
    const renderQ = () => {
      const sp = curSpec();
      qprev.innerHTML = drawCat(sp, 'pv' + Math.random().toString(36).slice(2, 7));
      qnote.textContent = ent.breed === 'photo' ? (ent.analyzing ? '识别中…' : ent.auto ? '识别为：' + ent.auto.label : '选照片后自动识别') : BREEDS.find((x) => x.id === ent.breed).name;
      brEl.innerHTML = BREEDS.map((b) => `<span data-id="${b.id}" class="${b.id === ent.breed ? 'on' : ''}">${b.name}</span>`).join('');
      const curEyes = sp.eyes.join();
      eyEl.innerHTML = EYE_OPTS.map(([k, pair, col]) => `<span data-e="${pair.join()}" class="${pair.join() === curEyes ? 'on' : ''}"><i style="background:${col}"></i>${k}</span>`).join('');
      moreEl.querySelector('[data-k=long]').className = sp.long ? 'on' : '';
      moreEl.querySelector('[data-k=kitten]').className = ent.kitten ? 'on' : '';
    };
    brEl.onclick = (e) => { const id = e.target.dataset && e.target.dataset.id; if (id) { ent.breed = id; ent.eyes = null; ent.long = null; renderQ(); } };
    eyEl.onclick = (e) => { const t = e.target.closest('span'); if (t) { ent.eyes = t.dataset.e.split(','); renderQ(); } };
    moreEl.onclick = (e) => {
      const k = e.target.dataset && e.target.dataset.k;
      if (k === 'long') ent.long = !curSpec().long;
      if (k === 'kitten') ent.kitten = !ent.kitten;
      renderQ();
    };
    // 正脸照变了：从照片取毛色（"按照片配色"用）
    const updatePhotoColors = async () => {
      const f = ent.files[ent.face];
      if (!f) return;
      // 用正脸照 + 最多 3 张其他照片，识别毛色和花纹（第一次会下载约 10 MB 的识别模型）
      const my = ++ent.token;
      ent.analyzing = true; renderQ();
      try {
        await startWorker();
        const pick = [ent.files[ent.face], ...ent.files.filter((_, k) => k !== ent.face).slice(0, 3)];
        const bmps = await Promise.all(pick.map((x) => decode(x.file)));
        const r = await analyzeCat(bmps, 0, detectCat, segmentCat);
        bmps.forEach((b) => b.close());
        if (my === ent.token) ent.auto = r;
      } catch (err) { console.warn('识别失败', err); }
      if (my === ent.token) { ent.analyzing = false; renderQ(); }
    };
    ent.renderQ = renderQ; ent.curSpec = curSpec;
    const input = card.querySelector('input[type=file]'), thumbs = card.querySelector('.thumbs');
    const render = () => {
      thumbs.innerHTML = '';
      ent.files.forEach((f, k) => {
        const d = document.createElement('div');
        d.style.backgroundImage = `url(${f.url})`;
        if (k === ent.face) d.className = 'face';
        d.title = '点一下设为正脸';
        d.onclick = () => { ent.face = k; render(); updatePhotoColors(); };
        const x = document.createElement('b'); x.textContent = '×';
        x.onclick = (e) => { e.stopPropagation(); URL.revokeObjectURL(f.url); ent.files.splice(k, 1); ent.face = Math.min(ent.face, Math.max(0, ent.files.length - 1)); render(); };
        d.appendChild(x);
        thumbs.appendChild(d);
      });
    };
    const addFiles = (fl) => {
      for (const f of fl) {
        if (!f.type.startsWith('image/') && !/\.(heic|jpe?g|png|webp|gif)$/i.test(f.name)) continue;
        if (ent.files.length >= MAX_PER_CAT) break;
        ent.files.push({ file: f, url: URL.createObjectURL(f) });
      }
      render(); updatePhotoColors();
    };
    card.querySelector('.pick').onclick = () => input.click();
    input.onchange = () => { addFiles(input.files); input.value = ''; };
    card.querySelector('.del').onclick = () => { entries.splice(entries.indexOf(ent), 1); card.remove(); };
    card.addEventListener('dragover', (e) => { e.preventDefault(); card.classList.add('over'); });
    card.addEventListener('dragleave', () => card.classList.remove('over'));
    card.addEventListener('drop', (e) => { e.preventDefault(); card.classList.remove('over'); addFiles(e.dataTransfer.files); });
    ent.nameEl = card.querySelector('input[type=text]');
    entries.push(ent);
    list.appendChild(card);
    renderQ();
  }

  el.querySelector('.add').onclick = addCat;
  el.querySelector('.close').onclick = () => el.classList.remove('open');
  el.addEventListener('click', (e) => { if (e.target === el) el.classList.remove('open'); });
  const mine = el.querySelector('.mine');
  if (mine) mine.onclick = async (e) => {
    const t = e.target.closest('span'); if (!t) return;
    if (!confirmDel(t)) return;
    await removeMyCat(+t.dataset.k); location.reload();
  };
  const clr = el.querySelector('.clear');
  if (clr) clr.onclick = async () => { await clearMyCats(); location.reload(); };

  el.querySelector('.go').onclick = async () => {
    const todo = entries.filter((e) => e.files.length);
    if (!todo.length) { status.textContent = '还没有选照片哦'; return; }
    const total = todo.reduce((s, e) => s + e.files.length, 0);
    if (total > MAX_TOTAL) { status.textContent = `照片太多了，最多 ${MAX_TOTAL} 张`; return; }
    el.querySelectorAll('button').forEach((b) => (b.disabled = true));
    try {
      status.textContent = '正在准备（第一次会下载约 10 MB 的识别模型）…';
      await startWorker();
      const out = [];
      let done = 0;
      for (const [ci, ent] of todo.entries()) {
        const name = (ent.nameEl.value || '').trim() || `猫猫 ${ci + 1}`;
        const photos = []; let face = null, facePhoto = 0;
        for (const [k, f] of ent.files.entries()) {
          status.textContent = `正在处理 ${name} 的第 ${k + 1} 张照片（总进度 ${++done}/${total}）…`;
          let img;
          try { img = await decode(f.file); } catch (err) { status.textContent = err.message; await new Promise((r) => setTimeout(r, 1500)); continue; }
          const box = await detectCat(await createImageBitmap(img));
          const [sx, sy, side] = catSquare(img, box);
          const t = await toBlob(crop(img, sx, sy, side, 256), 0.8);
          const sc = Math.min(1, 1400 / Math.max(img.width, img.height));
          const lc = canvas(Math.round(img.width * sc), Math.round(img.height * sc));
          lc.getContext('2d').drawImage(img, 0, 0, lc.width, lc.height);
          const l = await toBlob(lc, 0.85);
          if (k === ent.face) { status.textContent = `正在用花瓣拼 ${name} 的脸…`; face = await makeFace(img, box); facePhoto = photos.length; }
          photos.push({ t, l });
          img.close();
        }
        const b = BREEDS.find((x) => x.id === ent.breed);
        const sp = curSpecOf(ent);
        const q = { breed: ent.breed, opts: { eyes: sp.eyes, long: sp.long, kitten: ent.kitten, auto: ent.breed === 'photo' ? ent.auto : null } };
        if (photos.length && face) out.push({ name, photos, face, facePhoto, q });
        else if (photos.length) out.push({ name, photos, face: await makeFaceFallback(), facePhoto: 0, q });
      }
      if (!out.length) throw new Error('没有能用的照片');
      const old = (await readAll().catch(() => null)) || [];
      await saveAll(old.concat(out).slice(0, 9));     // 最多 9 只猫（数字键 1~9）
      track('generate', { cats: out.length, photos: out.reduce((s, c) => s + c.photos.length, 0) });
      status.textContent = '完成！正在刷新…';
      setTimeout(() => location.reload(), 600);
    } catch (err) {
      console.error(err);
      status.textContent = '出错了：' + err.message;
      el.querySelectorAll('button').forEach((b) => (b.disabled = false));
    }
  };

  addCat();
  return { open: () => el.classList.add('open') };
}
const curSpecOf = (ent) => ent.curSpec();
function confirmDel(t) {
  if (t.dataset.sure) return true;
  t.dataset.sure = '1'; t.textContent = '确认删除？';
  return false;
}
// 正脸照处理失败时，用通用猫头形状（灰白色）
async function makeFaceFallback() {
  const c = canvas(512, 512), g = c.getContext('2d');
  g.fillStyle = '#ddd6d8'; g.fillRect(0, 0, 512, 512);
  const bmp = await createImageBitmap(c);
  return makeFace(bmp, null);
}
