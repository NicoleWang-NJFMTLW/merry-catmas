// 🐱 Q 版小猫：按品种（毛色 + 花纹 + 眼睛）用代码画出来（SVG 矢量图）
// spec 字段：fur 主毛色, edge 边缘稍深色, pattern 花纹, stripe 条纹色, accent 第二色(白下巴/白爪), patches 色块颜色,
//           points 重点色(脸/耳/尾), eyes [左, 右], long 长毛, chubby 圆胖, kitten 小奶猫

export const EYES = {
  黄: '#e2c23a', 橙: '#e39a3e', 绿: '#8fbf5a', 蓝: '#6fa6e0', 灰: '#878a92', 铜: '#c9772f',
};

export const BREEDS = [
  { id: 'photo', name: '自动识别', fur: '#d9d2cc', edge: '#ada39b', pattern: 'solid', eyes: ['黄', '黄'] },
  { id: 'bsh-blue', name: '英短蓝', fur: '#8e98ad', edge: '#68728a', pattern: 'solid', eyes: ['橙', '橙'], chubby: true },
  { id: 'bsh-gold', name: '英短金渐层', fur: '#f2dcaa', edge: '#c9a66b', pattern: 'shaded', stripe: '#b98d52', eyes: ['绿', '绿'], chubby: true },
  { id: 'ash', name: '美短', fur: '#dfe1e6', edge: '#a9adb6', pattern: 'tabby', stripe: '#4a4d55', eyes: ['绿', '绿'] },
  { id: 'tabby', name: '狸花', fur: '#b99a72', edge: '#8a6d4b', pattern: 'tabby', stripe: '#4b3a28', eyes: ['黄', '黄'] },
  { id: 'orange', name: '橘猫', fur: '#f2b36b', edge: '#d08a45', pattern: 'tabby', stripe: '#d47f33', accent: '#fbf6ee', eyes: ['黄', '黄'], chubby: true },
  { id: 'tortie', name: '玳瑁', fur: '#3b2c26', edge: '#21180f', pattern: 'patches', patches: ['#d98a3d', '#7a5136', '#e8b06a'], eyes: ['铜', '铜'] },
  { id: 'calico', name: '三花', fur: '#faf6f1', edge: '#dcd2d5', pattern: 'patches', patches: ['#e59a4b', '#2e2a2c', '#e59a4b'], eyes: ['黄', '黄'] },
  { id: 'tuxedo', name: '奶牛猫', fur: '#26232a', edge: '#121015', pattern: 'solid', accent: '#f6f2ee', eyes: ['黄', '黄'] },
  { id: 'black', name: '黑猫', fur: '#26232a', edge: '#121015', pattern: 'solid', eyes: ['黄', '黄'] },
  { id: 'white', name: '白猫', fur: '#f7f4f0', edge: '#d9cfd2', pattern: 'solid', eyes: ['蓝', '黄'] },
  { id: 'ragdoll', name: '布偶', fur: '#f6efe6', edge: '#d7cabb', pattern: 'points', points: '#8a7466', eyes: ['蓝', '蓝'], long: true },
  { id: 'siamese', name: '暹罗', fur: '#efe4d2', edge: '#cbb89c', pattern: 'points', points: '#4e3a2e', eyes: ['蓝', '蓝'] },
  { id: 'chinchilla', name: '金吉拉', fur: '#fbf8f5', edge: '#dcd2d5', pattern: 'solid', eyes: ['绿', '绿'], long: true },
  { id: 'mainecoon', name: '缅因', fur: '#a07d58', edge: '#6f5338', pattern: 'tabby', stripe: '#4a3624', accent: '#efe4d6', eyes: ['黄', '黄'], long: true },
];

const hex = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const lum = (c) => { const [r, g, b] = hex(c); return 0.299 * r + 0.587 * g + 0.114 * b; };
export const shade = (c, k) => { const [r, g, b] = hex(c); return toHex(r * k, g * k, b * k); };

// 根据品种 + 用户的调整，得到完整的画法
export function makeSpec(breedId, opts = {}) {
  const b = BREEDS.find((x) => x.id === breedId) || BREEDS[0];
  const s = { ...b, ...opts };
  if (breedId === 'photo' && opts.auto) {                     // 自动识别：毛色、花纹来自照片（analyze.js）
    const a = opts.auto;
    Object.assign(s, { fur: a.fur, edge: shade(a.fur, lum(a.fur) > 200 ? 0.86 : 0.75), pattern: a.pattern, accent: a.accent, stripe: a.stripe, patches: a.patches, chubby: !!a.chubby });
    if (!opts.eyes && a.eye) s.eyes = [a.eye, a.eye];
  }
  s.eyeColors = (s.eyes || ['黄', '黄']).map((e) => EYES[e] || e);
  return s;
}

// 画一只 Q 版小猫（viewBox 0 0 200 220，脚底在 y≈212）
export function drawCat(c, id) {
  const isDark = lum(c.fur) < 110;
  const line = isDark ? '#0d0b10' : shade(c.edge, 0.92);
  const headRx = c.chubby ? 66 : 60, headRy = c.kitten ? 56 : 52;
  const fluffy = c.long ? `filter="url(#fluff${id})"` : '';
  const E = c.eyeColors || [EYES.黄, EYES.黄];
  const earL = `M${100 - headRx + 8} 82 Q${100 - headRx + 4} 30 ${100 - headRx + 22} 28 Q${100 - headRx + 40} 40 ${100 - 18} 52 Z`;
  const earR = `M${100 + headRx - 8} 82 Q${100 + headRx - 4} 30 ${100 + headRx - 22} 28 Q${100 + headRx - 40} 40 ${100 + 18} 52 Z`;
  const tail = 'M138 186 Q178 182 172 140 Q168 118 156 112';
  const bodyRx = c.chubby ? 52 : 46;
  // 一圈尖尖的毛簇（长毛用）
  const spikes = (cx, cy, rx, ry, a0, a1, n, out = 1.14, inn = 0.94) => {
    let d = '';
    for (let k = 0; k <= n * 2; k++) {
      const a = a0 + (a1 - a0) * k / (n * 2), r = k % 2 ? out : inn;
      d += (k ? 'L' : 'M') + (cx + Math.cos(a) * rx * r).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * r).toFixed(1) + ' ';
    }
    return d + `L${cx} ${cy} Z`;
  };
  // ---- 花纹（都裁剪在猫的身体轮廓里）----
  let pat = '', tailPat = '', earPat = '';
  if (c.pattern === 'tabby') {
    const s = c.stripe;
    pat = `<g stroke="${s}" stroke-linecap="round" fill="none" opacity=".75">
      <path d="M90 52 L92 68 M100 48 L100 66 M110 52 L108 68" stroke-width="5"/>
      <path d="M${100 - headRx + 4} 92 L${100 - headRx + 22} 96 M${100 - headRx + 4} 104 L${100 - headRx + 20} 106" stroke-width="4"/>
      <path d="M${100 + headRx - 4} 92 L${100 + headRx - 22} 96 M${100 + headRx - 4} 104 L${100 + headRx - 20} 106" stroke-width="4"/>
      <path d="M${100 - bodyRx + 4} 150 Q${100 - bodyRx + 18} 160 ${100 - bodyRx + 10} 176 M${100 - bodyRx + 2} 172 Q${100 - bodyRx + 16} 182 ${100 - bodyRx + 10} 196" stroke-width="5"/>
      <path d="M${100 + bodyRx - 4} 150 Q${100 + bodyRx - 18} 160 ${100 + bodyRx - 10} 176 M${100 + bodyRx - 2} 172 Q${100 + bodyRx - 16} 182 ${100 + bodyRx - 10} 196" stroke-width="5"/>
    </g>`;
    tailPat = `<path d="${tail}" stroke="${s}" stroke-width="${c.long ? 27 : 17}" stroke-dasharray="7 9" fill="none" opacity=".7" ${fluffy}/>`;
  } else if (c.pattern === 'shaded') {          // 金渐层：背上、头顶颜色深一点
    pat = `<ellipse cx="100" cy="58" rx="${headRx * 0.85}" ry="20" fill="${c.stripe}" opacity=".35"/>
      <ellipse cx="100" cy="140" rx="${bodyRx * 0.9}" ry="16" fill="${c.stripe}" opacity=".3"/>`;
    tailPat = `<path d="${tail}" stroke="${c.stripe}" stroke-width="${c.long ? 27 : 17}" fill="none" opacity=".35"/>`;
  } else if (c.pattern === 'patches') {          // 玳瑁 / 三花：固定但看起来随机的色块
    const P = c.patches;
    pat = `<g opacity=".95">
      <ellipse cx="${100 - headRx * 0.45}" cy="70" rx="${headRx * 0.5}" ry="30" fill="${P[0]}" transform="rotate(-18 ${100 - headRx * 0.45} 70)"/>
      <ellipse cx="${100 + headRx * 0.55}" cy="80" rx="${headRx * 0.42}" ry="26" fill="${P[1]}" transform="rotate(22 ${100 + headRx * 0.55} 80)"/>
      <ellipse cx="${100 - bodyRx * 0.5}" cy="176" rx="${bodyRx * 0.55}" ry="22" fill="${P[1]}"/>
      <ellipse cx="${100 + bodyRx * 0.45}" cy="160" rx="${bodyRx * 0.5}" ry="20" fill="${P[2]}" transform="rotate(-15 ${100 + bodyRx * 0.45} 160)"/>
      ${P[2] !== P[0] ? `<ellipse cx="108" cy="58" rx="14" ry="9" fill="${P[2]}"/>` : ''}
    </g>`;
    tailPat = `<path d="${tail}" stroke="${P[0]}" stroke-width="${c.long ? 27 : 17}" stroke-dasharray="26 40" fill="none" ${fluffy}/>`;
    earPat = `<path d="${earR}" fill="${P[1]}"/>`;
  } else if (c.pattern === 'points') {          // 布偶 / 暹罗：脸中间、耳朵、尾巴、爪子颜色深
    pat = `<ellipse cx="100" cy="112" rx="34" ry="26" fill="${c.points}" opacity=".85" filter="url(#soft${id})"/>`;
    tailPat = `<path d="${tail}" stroke="${c.points}" stroke-width="${c.long ? 27 : 17}" fill="none" opacity=".9" ${fluffy}/>`;
    earPat = `<path d="${earL}" fill="${c.points}"/><path d="${earR}" fill="${c.points}"/>`;
  }
  const accent = c.accent;
  const paws = c.pattern === 'points' ? c.points : (accent || c.fur);
  const ruff = c.long ? `<path d="${spikes(100, 100, headRx + 6, headRy + 4, Math.PI * 0.05, Math.PI * 0.95, 11, 1.16)}" fill="${accent || c.fur}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round"/>` : '';
  const chest = c.long ? `<path d="${spikes(100, 150, 30, 20, Math.PI * 0.15, Math.PI * 0.85, 6, 1.25, 0.6)}" fill="${accent || c.fur}" stroke="${line}" stroke-width="1.1" stroke-linejoin="round" opacity=".95"/>` : '';
  const earTuft = (sx) => c.long ? `<path d="M${100 + sx * (headRx - 20)} 62 l${-sx * 6} -14 M${100 + sx * (headRx - 24)} 64 l${-sx * 2} -16 M${100 + sx * (headRx - 28)} 64 l${sx * 3} -12" stroke="${accent || c.fur}" stroke-width="2.4" stroke-linecap="round"/>` : '';
  const eye = (cx, col) => `<g class="blink">
      <ellipse cx="${cx}" cy="98" rx="${c.kitten ? 14 : 13}" ry="${c.kitten ? 16 : 15}" fill="${col}"/>
      <ellipse cx="${cx}" cy="99" rx="5.5" ry="10" fill="#1b1418"/>
      <circle cx="${cx - 4}" cy="93" r="3.6" fill="#fff"/><circle cx="${cx + 4}" cy="104" r="1.6" fill="#fff" opacity=".8"/></g>`;
  const glossy = lum(c.fur) > 120 && lum(c.fur) < 215 ? `<ellipse cx="100" cy="70" rx="30" ry="14" fill="#fff" opacity=".2"/>` : '';
  return `
  <svg viewBox="0 0 200 220" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="g${id}" cx="40%" cy="35%" r="70%">
        <stop offset="0%" stop-color="${c.fur}"/><stop offset="80%" stop-color="${c.fur}"/><stop offset="100%" stop-color="${c.edge}"/>
      </radialGradient>
      <filter id="fluff${id}" x="-20%" y="-20%" width="140%" height="140%">
        <feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="${(id.length * 7) % 13 + 3}" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="11"/>
      </filter>
      <filter id="soft${id}"><feGaussianBlur stdDeviation="6"/></filter>
      <clipPath id="clipHead${id}"><ellipse cx="100" cy="96" rx="${headRx}" ry="${headRy}"/></clipPath>
      <clipPath id="clipBody${id}"><ellipse cx="100" cy="170" rx="${bodyRx}" ry="40"/></clipPath>
    </defs>
    <ellipse cx="100" cy="212" rx="58" ry="7" fill="#8d5f74" opacity=".14"/>
    <g class="bob">
      <g class="tail"><path d="${tail}" stroke="${c.fur}" stroke-width="${c.long ? 27 : 17}" fill="none" stroke-linecap="round" ${fluffy}/>${tailPat}
        <path d="${tail}" stroke="${line}" stroke-width="1.4" fill="none" opacity=".5"/></g>
      <ellipse cx="100" cy="170" rx="${bodyRx}" ry="40" fill="url(#g${id})" stroke="${line}" stroke-width="1.4" ${fluffy}/>
      <g clip-path="url(#clipBody${id})">${pat}</g>
      ${accent ? `<ellipse cx="100" cy="168" rx="20" ry="26" fill="${accent}" opacity=".95"/>` : ''}
      ${chest}
      <ellipse cx="82" cy="205" rx="14" ry="9" fill="${paws}" stroke="${line}" stroke-width="1.3"/>
      <ellipse cx="118" cy="205" rx="14" ry="9" fill="${paws}" stroke="${line}" stroke-width="1.3"/>
      <path d="${earL}" fill="${c.fur}" stroke="${line}" stroke-width="1.4" ${fluffy}/>
      <path d="${earR}" fill="${c.fur}" stroke="${line}" stroke-width="1.4" ${fluffy}/>
      ${earPat}
      <path d="M${100 - headRx + 16} 70 Q${100 - headRx + 14} 42 ${100 - headRx + 24} 40 Q${100 - headRx + 34} 48 ${100 - 24} 56 Z" fill="#f4b8c8" opacity="${isDark ? .55 : .85}"/>
      <path d="M${100 + headRx - 16} 70 Q${100 + headRx - 14} 42 ${100 + headRx - 24} 40 Q${100 + headRx - 34} 48 ${100 + 24} 56 Z" fill="#f4b8c8" opacity="${isDark ? .55 : .85}"/>
      ${ruff}
      <ellipse cx="100" cy="96" rx="${headRx}" ry="${headRy}" fill="url(#g${id})" stroke="${line}" stroke-width="1.5" ${fluffy}/>
      <g clip-path="url(#clipHead${id})">${pat}</g>
      ${glossy}
      ${earTuft(-1)}${earTuft(1)}
      ${accent ? `<ellipse cx="100" cy="124" rx="17" ry="11" fill="${accent}"/>` : ''}
      <ellipse cx="66" cy="117" rx="11" ry="6" fill="#f59ab4" opacity="${isDark ? .35 : .45}"/>
      <ellipse cx="134" cy="117" rx="11" ry="6" fill="#f59ab4" opacity="${isDark ? .35 : .45}"/>
      ${eye(76, E[0])}${eye(124, E[1])}
      <path d="M95 112 Q100 109 105 112 Q101 118 100 118 Q99 118 95 112 Z" fill="#f0a0b4"/>
      <path d="M100 118 Q97 124 91 122 M100 118 Q103 124 109 122" stroke="${isDark ? '#cdbfc6' : '#a7838f'}" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <g stroke="${isDark ? '#eee' : '#c3a8b4'}" stroke-width="1.1" stroke-linecap="round" opacity=".8">
        <path d="M70 114 L40 108 M70 119 L40 120 M130 114 L160 108 M130 119 L160 120"/>
      </g>
    </g>
  </svg>`;
}

// 从照片取主毛色和第二色（取照片中间偏上的区域，分成两组颜色）
export async function photoColors(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const S = 48, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  const side = Math.min(bmp.width, bmp.height) * 0.6;
  g.drawImage(bmp, (bmp.width - side) / 2, bmp.height * 0.42 - side / 2 < 0 ? 0 : bmp.height * 0.42 - side / 2, side, side, 0, 0, S, S);
  bmp.close();
  const d = g.getImageData(0, 0, S, S).data, px = [];
  for (let k = 0; k < d.length; k += 4) px.push([d[k], d[k + 1], d[k + 2]]);
  // 两组 k-means
  let A = px[Math.floor(px.length * 0.5)], B = px.reduce((m, p) => (lum(toHex(...p)) > lum(toHex(...m)) ? p : m), px[0]);
  for (let it = 0; it < 8; it++) {
    const sa = [0, 0, 0, 0], sb = [0, 0, 0, 0];
    for (const p of px) {
      const da = (p[0] - A[0]) ** 2 + (p[1] - A[1]) ** 2 + (p[2] - A[2]) ** 2, db = (p[0] - B[0]) ** 2 + (p[1] - B[1]) ** 2 + (p[2] - B[2]) ** 2;
      const s = da <= db ? sa : sb; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++;
    }
    if (sa[3]) A = [sa[0] / sa[3], sa[1] / sa[3], sa[2] / sa[3]];
    if (sb[3]) B = [sb[0] / sb[3], sb[1] / sb[3], sb[2] / sb[3]];
    var na = sa[3], nb = sb[3];
  }
  const main = na >= nb ? A : B, other = na >= nb ? B : A;
  const soft = (p) => { const l = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2]; return toHex(...p.map((v) => (v * 0.75 + l * 0.25) * 1.05 + 6)); };   // 去掉一点偏色，提亮
  return { fur: soft(main), accent: soft(other) };
}
