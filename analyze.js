// 🔍 从猫的照片里识别：毛色、花纹（纯色 / 白色搭配 / 三花 / 玳瑁 / 虎斑 / 重点色）、眼睛颜色、长毛还是短毛
// 全部在浏览器本地计算，照片不上传。detect / segment 由调用方传入（来自 photo-worker.js）

const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const L = (p) => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
function hsv(p) {
  const [r, g, b] = p.map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx];
}
// 给一种毛色分类
function kind(p) {
  const [h, s, v] = hsv(p), l = L(p);
  if (l > 175 && s < 0.22) return 'white';
  if (l < 62) return 'black';
  if (s > 0.38 && h >= 12 && h <= 48 && l > 90) return 'orange';
  if (s < 0.17) return 'gray';
  if (h >= 15 && h <= 55) return l > 160 ? 'cream' : 'brown';
  return 'gray';
}

function kmeans(px, k, iters = 10) {
  const sorted = px.slice().sort((a, b) => L(a) - L(b));
  let C = Array.from({ length: k }, (_, i) => sorted[Math.floor((i + 0.5) / k * (sorted.length - 1))].slice());
  let lab = new Uint8Array(px.length);
  for (let it = 0; it < iters; it++) {
    const S = C.map(() => [0, 0, 0, 0]);
    px.forEach((p, n) => {
      let best = 0, bd = 1e9;
      C.forEach((c, j) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; best = j; } });
      lab[n] = best; const s = S[best]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
    });
    C = C.map((c, j) => (S[j][3] ? [S[j][0] / S[j][3], S[j][1] / S[j][3], S[j][2] / S[j][3]] : c));
  }
  return { C, lab };
}

// 把一张照片里"属于猫"的像素拿出来（带位置）
async function catPixels(img, box, segment, S = 256) {
  const W = img.width, H = img.height;
  let side = Math.min(W, H), x0 = (W - side) / 2, y0 = (H - side) / 2;
  if (box) {
    const [bx, by, bw, bh] = box;
    side = Math.min(W, H, Math.max(bw, bh) * 1.05);
    x0 = Math.min(Math.max(bx + bw / 2 - side / 2, 0), W - side);
    y0 = Math.min(Math.max(by + bh / 2 - side / 2, 0), H - side);
  }
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.drawImage(img, x0, y0, side, side, 0, 0, S, S);
  const data = g.getImageData(0, 0, S, S).data;
  const seg = await segment(await createImageBitmap(c));
  // 白平衡：背景（墙、床单…）大多接近中性色，用它估算灯光偏色，再把猫的颜色还原回来
  const bg = [0, 0, 0]; let nb = 0;
  for (let j = 0; j < S; j += 2) for (let i = 0; i < S; i += 2) {
    const mi = Math.floor(j * seg.h / S) * seg.w + Math.floor(i * seg.w / S);
    if (seg.mask[mi]) continue;
    const k = (j * S + i) * 4; bg[0] += data[k]; bg[1] += data[k + 1]; bg[2] += data[k + 2]; nb++;
  }
  let gain = [1, 1, 1];
  if (nb > 200) {
    const m = bg.map((v) => v / nb), mean = (m[0] + m[1] + m[2]) / 3;
    gain = m.map((v) => Math.min(1.45, Math.max(0.75, 1 + ((mean / Math.max(v, 1)) - 1) * 0.8)));
  }
  const pts = [];
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const mi = Math.floor(j * seg.h / S) * seg.w + Math.floor(i * seg.w / S);
    if (!seg.mask[mi]) continue;
    const k = (j * S + i) * 4;
    pts.push({ p: [Math.min(255, data[k] * gain[0]), Math.min(255, data[k + 1] * gain[1]), Math.min(255, data[k + 2] * gain[2])], x: i / S, y: j / S, i, j });
  }
  return { pts, data, S, seg };
}

// 眼睛颜色：在猫头上眼睛大概的位置，找颜色鲜艳、又不像毛色的像素
const EYE_HUES = [['橙', 18, 36], ['黄', 36, 68], ['绿', 68, 165], ['蓝', 165, 260]];
function eyeColor(pts, headBox, side, furColors) {
  const [x1, y1, x2, y2] = headBox;
  const w = x2 - x1, h = y2 - y1;
  const inWin = (q) => q.y > y1 + h * 0.36 && q.y < y1 + h * 0.66;
  const cand = pts.filter((q) => inWin(q) && (side < 0 ? q.x < x1 + w * 0.48 && q.x > x1 + w * 0.12 : q.x > x1 + w * 0.52 && q.x < x1 + w * 0.88));
  const good = cand.filter((q) => {
    const [hh, s, v] = hsv(q.p);
    if (s < 0.28 || v < 0.3) return false;
    if (hh > 300 || hh < 12) return false;                                  // 粉鼻子、粉耳朵
    return furColors.every((f) => (q.p[0] - f[0]) ** 2 + (q.p[1] - f[1]) ** 2 + (q.p[2] - f[2]) ** 2 > 45 * 45);
  });
  if (good.length < 6) return { name: '灰', n: good.length };
  // 取最鲜艳的一半，看它们的色相
  good.sort((a, b) => hsv(b.p)[1] - hsv(a.p)[1]);
  const top = good.slice(0, Math.max(6, Math.floor(good.length / 2)));
  const hues = top.map((q) => hsv(q.p)[0]).sort((a, b) => a - b);
  const hm = hues[Math.floor(hues.length / 2)];
  const vm = top.map((q) => hsv(q.p)[2]).sort((a, b) => a - b)[Math.floor(top.length / 2)];
  let name = '灰';
  for (const [n, a, b] of EYE_HUES) if (hm >= a && hm < b) name = n;
  if (name === '橙' && vm < 0.55) name = '铜';
  return { name, n: good.length, hue: Math.round(hm) };
}

// 轮廓毛不毛糙 → 长毛的可能性（周长² / 面积，越大越毛糙）
function roughness(seg) {
  const { mask, w, h } = seg; let area = 0, per = 0;
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i; if (!mask[k]) continue; area++;
    if (!mask[k - 1] || !mask[k + 1] || !mask[k - w] || !mask[k + w]) per++;
  }
  return area ? (per * per) / area : 0;
}

export async function analyzeCat(bitmaps, faceIndex, detect, segment) {
  const all = [];
  let face = null, rough = [];
  for (let n = 0; n < bitmaps.length; n++) {
    const img = bitmaps[n];
    const box = await detect(await createImageBitmap(img));
    const r = await catPixels(img, box, segment);
    if (r.pts.length < 300) continue;
    rough.push(roughness(r.seg));
    const step = Math.max(1, Math.floor(r.pts.length / 2500));
    for (let k = 0; k < r.pts.length; k += step) all.push(r.pts[k]);
    if (n === faceIndex) face = r;
  }
  if (all.length < 200) return null;
  // ---- 把每个像素分成"没颜色"（白/灰/黑，阴影只会让它变暗）和"有颜色"（橘/棕）----
  const neutral = [], orange = [], brown = [];
  for (const q of all) {
    const [h, s, v] = hsv(q.p);
    if (s < 0.3) neutral.push(q);
    else if (h >= 10 && h <= 50) (v >= 0.58 ? orange : brown).push(q);
    else neutral.push(q);
  }
  const N = all.length, fO = orange.length / N, fB = brown.length / N;
  const nl = neutral.map((q) => L(q.p)).sort((x, y) => x - y);
  const fDark = nl.filter((l) => l < 75).length / N, fLight = nl.filter((l) => l > 165).length / N;
  const avg = (arr) => { const c = [0, 0, 0]; arr.forEach((q) => { c[0] += q.p[0]; c[1] += q.p[1]; c[2] += q.p[2]; }); return c.map((v) => v / Math.max(arr.length, 1)); };
  const grayHex = (l, cool = 14) => toHex(l - cool * 0.6, l - cool * 0.2, l + cool);       // 去掉灯光偏色，灰色稍微偏冷一点
  const pct = (arr, f) => arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * f))] : 0;
  const bright = (p, k = 1.08) => toHex(...p.map((v) => v * k + 6));
  const res = { stat: `橘${Math.round(fO * 100)}% 棕${Math.round(fB * 100)}% 暗${Math.round(fDark * 100)}% 亮${Math.round(fLight * 100)}% 中性亮度p75=${Math.round(pct(nl, 0.75))}` };
  const WHITE = '#f6f2ee', BLACK = '#29252a';
  if (fO >= 0.12 && fDark >= 0.1) {                                   // 橘 + 黑
    const o = bright(avg(orange));
    if (fLight >= 0.15) Object.assign(res, { label: '三花', pattern: 'patches', fur: WHITE, patches: [o, BLACK, o], eye: '黄' });
    else Object.assign(res, { label: '玳瑁', pattern: 'patches', fur: BLACK, patches: [o, shadeHex(o, 0.6), o], eye: '铜' });
  } else if (fO >= 0.2) {                                             // 橘猫 / 橘白
    const o = bright(avg(orange));
    if (fLight >= 0.5) Object.assign(res, { label: '白底橘斑', pattern: 'patches', fur: WHITE, patches: [o, o, WHITE], eye: '黄' });
    else Object.assign(res, { label: fLight >= 0.12 ? '橘白' : '橘猫', pattern: 'tabby', fur: o, stripe: shadeHex(o, 0.78), accent: fLight >= 0.12 ? WHITE : undefined, eye: '黄' });
  } else if (fB >= 0.25) {                                            // 棕色：大多是狸花
    const c = bright(avg(brown), 1.12);
    Object.assign(res, { label: fLight >= 0.12 ? '狸花白' : '狸花', pattern: 'tabby', fur: c, stripe: shadeHex(c, 0.5), accent: fLight >= 0.12 ? WHITE : undefined, eye: '绿' });
  } else if ((fDark >= 0.4 && fLight >= 0.08) || (fDark >= 0.25 && fLight >= 0.25 && 1 - fDark - fLight - fO - fB < 0.35)) {   // 黑白：黑色占大部分，或者黑白都多、中间的灰很少
    Object.assign(res, { label: '黑白', pattern: 'solid', fur: BLACK, accent: WHITE, eye: '黄' });
  } else {                                                            // 纯色：按亮度分白 / 灰 / 黑
    const l = pct(nl, 0.75);
    if (fDark >= 0.45) Object.assign(res, { label: '黑色', pattern: 'solid', fur: BLACK, eye: '黄' });
    else if (l > 175) Object.assign(res, { label: '白色', pattern: 'solid', fur: WHITE, eye: '黄' });
    else if (l > 85) Object.assign(res, { label: '灰色', pattern: 'solid', fur: grayHex(Math.min(165, Math.max(125, l * 0.95))), eye: '橙', chubby: true });
    else Object.assign(res, { label: '黑色', pattern: 'solid', fur: BLACK, eye: '黄' });
  }
  return res;
}
function shadeHex(hx, k) { const n = parseInt(hx.slice(1), 16); return toHex((n >> 16) * k, ((n >> 8) & 255) * k, (n & 255) * k); }

export let TABBY_T = 24, LONG_T = 60;
export function setThresholds(t, l) { TABBY_T = t; LONG_T = l; }
