// 圣诞彩蛋：烟花
// 12 月 24 日晚上 6 点到 12 月 25 日全天（按看的人自己电脑上的时间）自动放；网址加 ?fireworks 随时预览
// 两种节目：
// 「花之章」（打开花树时放的第一场，约 20 秒）：用光点拼出桔梗、玫瑰、雏菊、多层牡丹花，颜色取自花树上的花；
//    花形散开后火花变成花瓣飘落；最后是小狗头、猫头
// 「真实烟花」（之后每个整点放，约 18 秒，参考日本花火大会）：割物大玉 → 千轮 → 连发 → 金色冠菊收尾
// 双击花树：两种轮流放

export function isXmas(d = new Date()) {
  const m = d.getMonth(), day = d.getDate();
  return m === 11 && ((day === 24 && d.getHours() >= 18) || day === 25);
}

const C = {
  red: [1.0, 0.26, 0.32], orange: [1.0, 0.58, 0.22], gold: [1.0, 0.80, 0.40], silver: [0.90, 0.93, 1.0],
  blue: [0.36, 0.58, 1.0], cyan: [0.40, 0.92, 1.0], green: [0.42, 1.0, 0.58], violet: [0.70, 0.42, 1.0],
  pink: [1.0, 0.46, 0.72], peach: [1.0, 0.70, 0.60], lavender: [0.78, 0.64, 1.0], pearl: [1.0, 0.95, 0.92],
};
const SPARK_COLORS = ['red', 'orange', 'gold', 'silver', 'blue', 'cyan', 'green', 'violet', 'pink'];
// 花瓣烟花：用花树上现有的花色（粉晶玫瑰、玫瑰粉、浅紫玫瑰、白桔梗、绿桔梗、香槟色）
const FLOWER = [[0.98, 0.72, 0.80], [0.95, 0.54, 0.68], [0.80, 0.70, 0.96], [1.0, 0.97, 0.95], [0.76, 0.92, 0.74], [0.98, 0.86, 0.66]];
// 割物大玉的变色顺序（外层 → 中层 → 内芯各自依次变色）
const WARI = [
  [['pink', 'gold', 'silver'], ['lavender', 'pink'], ['gold', 'silver']],
  [['cyan', 'violet', 'pink'], ['gold', 'green'], ['silver', 'red']],
  [['gold', 'red', 'silver'], ['blue', 'cyan'], ['pink', 'gold']],
  [['violet', 'cyan', 'silver'], ['pink', 'gold'], ['green', 'silver']],
];
const SNOW = [0.96, 0.97, 1.0];

export function createFireworks(THREE, scene, camera, shared, tree) {
  const MAX = 40000;
  const SC = tree.scale || 1;
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 4), misc = new Float32Array(MAX * 3);   // misc：大小、形状（0 圆光点 / 1 花瓣）、旋转角
  const P = [], freeList = [];
  for (let i = 0; i < MAX; i++) { P.push({ alive: false, i }); freeList.push(MAX - 1 - i); }
  const spawn = (o) => {
    if (!freeList.length) return null;
    const p = P[freeList.pop()];
    p.alive = true; p.age = 0; p.vx = p.vy = p.vz = 0; p.rot = 0; p.shape = 0; p.a = 1;
    p.size0 = 0; p.drag = 0; p.grav = 0; p.trail = 0; p.seq = null; p.crackle = false; p.petalDrop = 0; p.big = false; p.fl = undefined; p.cn = 0; p.cs = 0;
    return Object.assign(p, o);
  };

  const g = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aCol = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  const aMisc = new THREE.BufferAttribute(misc, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aPos); g.setAttribute('aCol', aCol); g.setAttribute('aMisc', aMisc);
  // 画两层：一层实心的彩色光点和花瓣（浅色桌面上也看得清），一层叠加的柔光（深色背景上会发光）
  const mat = (glow) => new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */`
      attribute vec4 aCol;
      attribute vec3 aMisc;
      uniform float uPR, uScale;
      varying vec4 vCol;
      varying vec2 vMisc;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = aCol.a > 0.003 ? aMisc.x * ${glow ? '(aMisc.y > 2.5 ? 1.7 : 3.0)' : '1.0'} * uPR * uScale / -mv.z : 0.0;
        vCol = aCol; vMisc = ${glow ? 'vec2(0.0, 0.0)' : 'aMisc.yz'};
      }
    `,
    fragmentShader: /* glsl */`
      varying vec4 vCol;
      varying vec2 vMisc;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float c = cos(vMisc.y), s = sin(vMisc.y);
        q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        float a;
        if (vMisc.x > 1.5) discard;                    // 闪光：只要外面那层柔光
        if (vMisc.x > 0.5) {
          // 花瓣：一头圆一头尖的椭圆
          vec2 e = vec2(q.x * 2.3, q.y * 1.15 + 0.06);
          float w = 1.0 - smoothstep(0.0, 1.0, q.y + 0.5) * 0.35;
          a = smoothstep(0.5, 0.18, length(e) / w) + 0.2 * smoothstep(0.5, 0.0, length(q));
        } else {
          a = pow(max(1.0 - length(q) * 2.0, 0.0), 1.8);
        }
        if (a < 0.01) discard;
        ${glow
          ? 'gl_FragColor = vec4(vCol.rgb, a * a * min(vCol.a, 1.0) * 0.24);'
          : 'gl_FragColor = vec4(min(mix(vCol.rgb, vec3(1.0), (1.0 - vMisc.x) * a * a * 0.55) * (0.85 + 0.3 * a), 1.0), min(a * 1.3, 1.0) * min(vCol.a, 1.0));'}
      }
    `,
  });
  // 第三层：花之章用的花朵——直接用花树上那张花材图（tree.atlas，4 列 × 3 行），和树上的花是同一批
  const flowerMat = new THREE.ShaderMaterial({
    uniforms: { ...shared, uAtlas: { value: tree.atlas } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aCol;
      attribute vec3 aMisc;
      uniform float uPR, uScale;
      varying float vA, vIdx, vRot;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (aMisc.y > 2.5 && aCol.a > 0.003) ? aMisc.x * uPR * uScale / -mv.z : 0.0;
        vA = aCol.a; vIdx = aMisc.y - 3.0; vRot = aMisc.z;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uAtlas;
      varying float vA, vIdx, vRot;
      void main() {
        vec2 pc = gl_PointCoord - 0.5;
        float c = cos(vRot), s = sin(vRot);
        vec2 uv = mat2(c, -s, s, c) * pc + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
        float col = mod(vIdx, 4.0), row = floor(vIdx / 4.0);
        vec4 t = texture2D(uAtlas, vec2((col + uv.x) / 4.0, 1.0 - (row + uv.y) / 3.0));
        if (t.a < 0.45) discard;
        vec3 rgb = t.rgb * 1.05 + vec3(0.12, 0.05, 0.08) * min(vA, 1.0);   // 花自己亮着，带一点粉色的光
        gl_FragColor = vec4(min(rgb, vec3(1.0)), min(vA, 1.0));
      }
    `,
  });
  const glowPts = new THREE.Points(g, mat(true)), pts = new THREE.Points(g, mat(false)), flowerPts = new THREE.Points(g, flowerMat);
  for (const p of [glowPts, pts, flowerPts]) { p.frustumCulled = false; scene.add(p); }
  glowPts.renderOrder = 4; pts.renderOrder = 6; flowerPts.renderOrder = 5;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];
  const xyz = (v) => ({ vx: v[0], vy: v[1], vz: v[2] });
  const queue = [];   // 等待发射：{ at: 秒, type }
  let T = 0;
  const v3 = new THREE.Vector3();

  // 找一个炸开的位置：在树的后上方，并且保证整朵烟花都在画面里（桌面小窗口也一样）
  // 整朵烟花放不下的话，就把它缩小一点再找（桌面小窗口里会自动变小）
  const fits = (x, y, z, R, big) => [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R * 0.7]].every(([dx, dy]) => {
    v3.set(x + dx, y + dy, z).project(camera);
    return big ? Math.abs(v3.x) < 1.05 && v3.y < 1.35 && v3.y > -0.7 : Math.abs(v3.x) < 0.94 && v3.y < 0.94 && v3.y > -0.3;
  });
  let side = Math.random() < 0.5 ? -1 : 1;
  function pickBurst(R, center, pos) {
    const zb = tree.z - rnd(2.0, 4.0);
    if (pos !== undefined) {
      // 指定了左（-1）、中（0）、右（1）：压轴三颗并排
      for (let k = 0; k < 14; k++, R *= 0.92) {
        const x = pos * R * 1.15, y = tree.top - R * (pos === 0 ? 0.1 : 0.35);
        if (fits(x, y, zb, R, true)) return [x, y, zb, R];
      }
    }
    if (center === 2) {
      // 大玉、冠菊：可以占满半边天，树只挡住大球中间很窄的一条
      side = -side;
      for (let k = 0; k < 14; k++, R *= 0.92) {
        const x = side * R * rnd(0.3, 0.55), y = tree.top - R * rnd(0.2, 0.4);   // 大球可以冲出画面上边，显得更大
        if (fits(x, y, zb, R, true)) return [x, y, zb, R];
      }
    }
    if (center === 1) {
      // 造型烟花和大玉要让人看清楚：优先放在树顶正上方（桌面小窗口），放不下就轮流放在树的左右两侧（网页版）
      side = -side;
      for (let k = 0; k < 12; k++, R *= 0.9) {
        const above = [rnd(-0.3, 0.3), tree.top + R * 0.75 + 0.6];
        if (fits(above[0], above[1], zb, R)) return [above[0], above[1], zb, R];
        for (const s of [side, -side]) {
          const x = s * (R * 0.95 + 1.3), y = tree.top - R * 0.35;
          if (fits(x, y, zb, R)) return [x, y, zb, R];
        }
      }
    }
    for (let k = 0; k < 40; k++) {
      if (k && k % 8 === 0) R *= 0.85;
      const x = rnd(-4.8, 4.8) * SC, y = tree.top + rnd(-3.0, 1.2 * SC);
      if (fits(x, y, zb, R)) return [x, y, zb, R];
    }
    return [0, tree.top - 1.0, zb, R];
  }

  // 每种烟花炸开后的半径（场景单位）
  const SIZE = { petal: [2.4, 3.0], peony: [2.6, 3.2], mum: [2.8, 3.4], crackle: [2.5, 3.0], wari: [6.4, 7.0], senrin: [3.2, 3.6], kamuro: [4.2, 4.8], dog: [2.4, 2.4], cat: [2.4, 2.4], dogF: [2.6, 2.6], catF: [2.6, 2.6], giga: [7.6, 8.2], fwari: [6.0, 6.6], fpeony: [3.6, 4.2], fring: [3.4, 4.0], fsenrin: [3.8, 4.2], fkamuro: [4.4, 5.0] };
  const CENTER = { dog: 1, cat: 1, dogF: 1, catF: 1, wari: 2, kamuro: 2, fwari: 2, fkamuro: 2, giga: 2 };
  function rocket(type, pos) {
    const [bx, by, bz, R] = pickBurst(rnd(...SIZE[type]) * SC, CENTER[type], pos);
    const y0 = tree.bottom + rnd(0.5, 2.5), x0 = bx + rnd(-0.7, 0.7);
    spawn({ kind: 'rocket', type, x: x0, y: y0, z: bz, x0, y0, tx: bx, ty: by, R, life: /wari|giga/.test(type) ? 1.6 : rnd(1.0, 1.3), size: /wari|giga/.test(type) ? 0.34 : 0.24, c: [1.0, 0.9, 0.75] });
  }

  // 随机方向（散一点）和均匀方向（日本割物那种很圆的球）
  const sphere = (sp) => { const u = rnd(-1, 1), th = rnd(0, Math.PI * 2), s = Math.sqrt(1 - u * u); return [s * Math.cos(th) * sp, u * sp, s * Math.sin(th) * sp * 0.6]; };
  const fib = (k, n, sp) => { const y = 1 - 2 * (k + 0.5) / n, s = Math.sqrt(1 - y * y), th = k * 2.39996; return [s * Math.cos(th) * sp, y * sp, s * Math.sin(th) * sp * 0.7]; };
  // 火花的初速度 = 半径 × 空气阻力，这样最后正好散到这个半径
  function spark(r, v, c, o = {}) {
    return spawn({ kind: 'spark', x: r.tx, y: r.ty, z: r.z, ...xyz(v), c: c.slice(), base: c, size: 0.11 * SC ** 0.3, drag: 1.6, grav: 0.7, life: rnd(1.6, 2.3), ...o });
  }
  function head(r, shape, c, o = {}) {
    // 造型烟花：所有点在同一个平面上正对镜头，散开后停一会儿再慢慢落下
    // 像真的型物烟花：一声闪光后火花从中心猛地冲出去拼成形状，拖着短尾巴一闪一闪，然后往下垂，熄灭时噼啪一下
    const sp = r.R * 0.7 * 4.0;
    for (const [x, y] of shape) {
      const cc = typeof c === 'function' ? c(x, y) : c;   // 每个点的颜色（花形每个点颜色不同）
      for (let d = 0; d < 2; d++) {
      const j = d ? 0.02 : 0;
      spark(r, [(x + rnd(-j, j)) * sp, (y + rnd(-j, j)) * sp, rnd(-0.05, 0.05)], cc, { drag: 4.0, grav: 0.55, life: rnd(2.4, 2.9), size: 0.13 * SC ** 0.3, trail: 0.18, crackle: Math.random() < 0.4, ...o });
      }
    }
    glitter(r, 50);
  }
  // 花之章：烟花炸开时飞出去的是花树上那些真的花（桔梗、玫瑰、白荔枝……），动作和真实烟花一样：
  // 猛地炸开 → 被空气拖慢 → 在空中停一下 → 拖着金色小火星慢慢垂落、转着圈飘下去
  // 花材编号（和 index.html 一样）：0 白桔梗 1 粉桔梗 2 绿桔梗 3 粉玫瑰 4 浅紫玫瑰 5 白荔枝
  //                                 6 黑巴克拉 7 巧克力波斯菊 8 烟灰紫玫瑰 9 银叶菊 10 尤加利 11 满天星
  const FL = { 0: [1.0, 0.97, 0.95], 1: [0.98, 0.72, 0.80], 2: [0.76, 0.92, 0.74], 3: [0.95, 0.54, 0.68], 4: [0.80, 0.70, 0.96], 5: [1.0, 0.95, 0.92], 6: [0.45, 0.12, 0.2], 7: [0.5, 0.3, 0.25], 8: [0.78, 0.68, 0.84], 9: [0.8, 0.85, 0.82], 10: [0.6, 0.75, 0.65], 11: [1.0, 1.0, 1.0] };
  // 压轴超大玉：12 种花材都放，比例参考花树——白花和满天星多（保住银花的感觉），叶子只放一点点当点缀；黑巴克拉、巧克力波斯菊太暗，不放
  const GIGA_MIX = [[5, 16], [0, 14], [11, 16], [1, 10], [3, 8], [4, 8], [8, 5], [2, 6], [9, 4], [10, 3]];
  const gigaPick = () => { let x = Math.random() * 90; for (const [i, w] of GIGA_MIX) { if ((x -= w) <= 0) return i; } return 5; };
  const BOUQUETS = [[1, 5], [3, 0], [4, 5], [1, 2], [8, 1], [0, 4], [3, 5, 2]];   // 每颗烟花用一两种花，像一束花
  let bq = (Math.random() * BOUQUETS.length) | 0;
  function bloom(r, v, idx, o = {}) {
    const c = FL[idx];
    return spawn({ kind: 'bloom', x: r.tx, y: r.ty, z: r.z, ...xyz(v), c: c.slice(), base: c, shape: 3 + idx, rot: rnd(0, 6.28), rv: rnd(-1.5, 1.5),
      size: rnd(0.34, 0.46) * SC ** 0.5, drag: 1.8, grav: 0.4, life: rnd(3.4, 4.0), trail: 0.12, ph: rnd(0, 6.28), sw: rnd(0.2, 0.45), ...o });
  }
  function flower(r, t) {
    const R = r.R, set = BOUQUETS[bq++ % BOUQUETS.length], fpick = () => set[(Math.random() * set.length) | 0];
    if (t === 'fwari') {
      // 花的大玉：外圈一大球花，里面一圈另一种花，中心一团会变色的光点
      for (let k = 0; k < 260; k++) bloom(r, fib(k, 260, R * 1.8 * rnd(0.97, 1.03)), set[0]);
      for (let k = 0; k < 120; k++) bloom(r, fib(k, 120, R * 1.8 * 0.6), set[1 % set.length], { size: rnd(0.28, 0.36) * SC ** 0.5 });
      for (let k = 0; k < 90; k++) spark(r, fib(k, 90, R * 1.8 * 0.3), C.gold, { seq: [C.gold, C.pink, C.silver], drag: 1.8, grav: 0.3, life: rnd(2.6, 3.0), size: 0.12 * SC ** 0.3 });
    } else if (t === 'fpeony') {
      for (let k = 0; k < 170; k++) bloom(r, fib(k, 170, R * 1.8 * rnd(0.95, 1.03)), fpick());
      glitter(r, 50);
    } else if (t === 'fring') {
      // 花环：一圈倾斜的花
      const tilt = rnd(-0.9, 0.9), yaw = rnd(0, Math.PI), sp = R * 1.8;
      for (let k = 0; k < 90; k++) {
        const th = (k / 90) * Math.PI * 2, x = Math.cos(th), y = Math.sin(th), yy = y * Math.cos(tilt), zz = y * Math.sin(tilt);
        bloom(r, [(x * Math.cos(yaw) - zz * Math.sin(yaw)) * sp, yy * sp, (x * Math.sin(yaw) + zz * Math.cos(yaw)) * sp * 0.6], fpick());
      }
      for (let k = 0; k < 40; k++) spark(r, sphere(R * 1.8 * 0.35), C.gold, { drag: 1.8, life: rnd(1.4, 1.8) });
    } else if (t === 'fsenrin') {
      // 花的千轮：炸出十几个火种，每个再开成一小簇花
      for (let k = 0; k < 14; k++) spawn({ kind: 'carrier', x: r.tx, y: r.ty, z: r.z, ...xyz(fib(k, 14, R * 2.0)), drag: 2.0, grav: 0.3, life: rnd(0.7, 1.0), size: 0.07, c: [1.0, 0.85, 0.6], R: R * 0.3, fl: fpick() });
    } else if (t === 'fkamuro') {
      // 花的冠菊：花拖着长长的金色尾巴垂下来
      for (let k = 0; k < 200; k++) bloom(r, fib(k, 200, R * 1.8 * rnd(0.95, 1.0)), fpick(), { trail: 0.35, grav: 0.75, life: rnd(4.2, 5.0), crackle: Math.random() < 0.25 });
      glitter(r, 80);
    }
  }
  // 用花拼的造型：轮廓一种花、五官（离中心近的点）另一种花，每朵花旁边夹一颗金色小火花
  function headFlower(r, shape, outline, feature) {
    const sp = r.R * 0.7 * 4.0;
    for (const [x, y] of shape) {
      const v = [x * sp, y * sp, rnd(-0.05, 0.05)], inner = Math.hypot(x, y) < 0.6;
      bloom(r, v, inner ? feature : outline, { drag: 4.0, grav: 0.3, life: rnd(3.0, 3.4), trail: 0.08, size: rnd(0.24, 0.3) * SC ** 0.5 });
      if (Math.random() < 0.5) spark(r, [v[0] * rnd(0.97, 1.03), v[1] * rnd(0.97, 1.03), v[2]], C.gold, { drag: 4.0, grav: 0.45, life: rnd(2.0, 2.6), size: 0.09 * SC ** 0.3, crackle: Math.random() < 0.3 });
    }
    glitter(r, 40);
  }
  function glitter(r, n) {
    for (let k = 0; k < n; k++) spawn({ kind: 'glitter', x: r.tx, y: r.ty, z: r.z, ...xyz(sphere(r.R * rnd(1.2, 2.8))), life: rnd(1.4, 2.4), size: rnd(0.07, 0.11), c: [1.0, 0.9, 0.7], ph: rnd(0, 6.28) });
  }

  function burst(r) {
    const bigFlash = r.type === 'giga' || r.type === 'wari' || r.type === 'kamuro' || r.type === 'fwari' || r.type === 'fkamuro';
    spawn({ kind: 'flash', x: r.tx, y: r.ty, z: r.z, life: bigFlash ? 0.45 : 0.3, size: (bigFlash ? 4.0 : 2.2) * SC ** 0.5, big: bigFlash, shape: 2, c: [1.0, 0.94, 0.86] });
    const t = r.type, R = r.R;
    if (t === 'petal') {
      const main = pick(FLOWER), other = pick(FLOWER);
      const N = (140 + Math.random() * 50) | 0;
      for (let k = 0; k < N; k++) {
        const c = Math.random() < 0.7 ? main : other;
        spawn({ kind: 'petal', x: r.tx, y: r.ty, z: r.z, ...xyz(sphere(R * 3.2 * rnd(0.85, 1.0))), life: rnd(4.5, 6.5),
          size: rnd(0.22, 0.34), shape: 1, rot: rnd(0, 6.28), rv: rnd(-2, 2), c: c.slice(), base: c, ph: rnd(0, 6.28), sw: rnd(0.25, 0.55) });
      }
      glitter(r, 40);
    } else if (t === 'peony') {
      // 牡丹：圆球形，半程变成另一种颜色
      const a = pick(SPARK_COLORS), b = pick(SPARK_COLORS);
      for (let k = 0; k < 170; k++) spark(r, sphere(R * 1.6 * rnd(0.92, 1.0)), C[a], { seq: [C[a], C[b]], trail: 0.05 });
      for (let k = 0; k < 40; k++) spark(r, sphere(R * 1.6 * 0.45), C.silver, { life: rnd(1.0, 1.4) });
    } else if (t === 'mum') {
      // 菊花：每颗火花都拖着一条金色尾巴
      const a = pick(SPARK_COLORS);
      for (let k = 0; k < 150; k++) spark(r, sphere(R * 1.6 * rnd(0.9, 1.0)), C[a], { trail: 0.3, life: rnd(1.8, 2.4) });
    } else if (t === 'crackle') {
      // 噼啪闪：火花熄灭的时候再爆出一串白色闪光
      const a = pick(SPARK_COLORS);
      for (let k = 0; k < 110; k++) spark(r, sphere(R * 1.6 * rnd(0.85, 1.0)), C[a], { crackle: true, life: rnd(1.1, 1.5), trail: 0.08 });
    } else if (t === 'wari') {
      // 割物大玉：外层、中层、内芯三层同心球，每层各自依次变色；火花多、很圆、在空中停得久
      const scheme = WARI[wariNo++ % WARI.length];
      const layer = (n, frac, seq, size) => { for (let k = 0; k < n; k++) spark(r, fib(k, n, R * 1.8 * frac * rnd(0.98, 1.02)), C[seq[0]],
        { seq: seq.map((x) => C[x]), drag: 1.8, grav: 0.3, life: rnd(3.1, 3.6), size: size * SC ** 0.3, trail: 0.05 }); };
      layer(680, 1.0, scheme[0], 0.13); layer(340, 0.64, scheme[1], 0.12); layer(150, 0.32, scheme[2], 0.12);
    } else if (t === 'senrin') {
      // 千轮：先炸出十几个看不太见的小火种，过一会儿每个再开成一朵小花
      for (let k = 0; k < 16; k++) spawn({ kind: 'carrier', x: r.tx, y: r.ty, z: r.z, ...xyz(fib(k, 16, R * 2.0)), drag: 2.0, grav: 0.3, life: rnd(0.7, 1.0), size: 0.07, c: [1.0, 0.85, 0.6], R: R * 0.28 });
    } else if (t === 'kamuro') {
      // 冠菊：金色火花拖着长尾巴，慢慢垂下来，像金色的瀑布
      for (let k = 0; k < 380; k++) spark(r, fib(k, 380, R * 1.6 * rnd(0.93, 1.0)), C.gold, { trail: 0.2, life: rnd(4.0, 4.8), drag: 1.6, grav: 0.8, size: 0.11 * SC ** 0.3, crackle: Math.random() < 0.35 });
      glitter(r, 80);
    } else if (t === 'giga') {
      // 火树银花超大玉：银白和金色火花铺满大半个天空，拖着亮尾巴，熄灭时大片噼里啪啦地闪
      for (let k = 0; k < 760; k++) spark(r, fib(k, 760, R * 1.7 * rnd(0.9, 1.02)), Math.random() < 0.6 ? C.silver : C.gold,
        { drag: 1.7, grav: 0.5, life: rnd(2.6, 4.6), size: 0.17 * SC ** 0.3, trail: 0.18, crackle: Math.random() < 0.85, cn: 4, cs: 1.6 });
      for (let k = 0; k < 220; k++) spark(r, fib(k, 220, R * 1.7 * 0.5), C.gold, { drag: 1.7, grav: 0.4, life: rnd(2.0, 3.4), size: 0.15 * SC ** 0.3, trail: 0.15, crackle: true, cn: 4, cs: 1.6 });
      // 再加一层花（12 种花材按比例混在一起），让大球更密、更饱满；花也拖着金色小尾巴、熄灭时噼啪
      for (let k = 0; k < 520; k++) bloom(r, fib(k, 520, R * 1.7 * rnd(0.75, 1.0)), gigaPick(),
        { drag: 1.7, grav: 0.45, life: rnd(3.2, 4.4), trail: 0.15, crackle: Math.random() < 0.5, size: rnd(0.3, 0.4) * SC ** 0.5 });
      glitter(r, 200);
    } else if (t[0] === 'f') {
      flower(r, t);
    } else if (t === 'dog' || t === 'dogF') {
      // 小狗头：圆脸 + 两只垂下来的耳朵 + 眼睛 + 鼻子
      const shape = [];
      for (let k = 0; k < 80; k++) { const th = (k / 80) * Math.PI * 2; shape.push([Math.cos(th) * 0.9, Math.sin(th) * 0.82]); }
      for (const sgn of [-1, 1]) {
        for (let k = 0; k < 26; k++) {   // 耳朵：从头顶两侧垂到脸颊旁边的长椭圆
          const th = (k / 26) * Math.PI * 2, ex = Math.cos(th) * 0.26, ey = Math.sin(th) * 0.58, rot = sgn * 0.35;
          shape.push([sgn * 0.98 + ex * Math.cos(rot) - ey * Math.sin(rot), 0.05 + ex * Math.sin(rot) + ey * Math.cos(rot)]);
        }
        for (let k = 0; k < 5; k++) shape.push([sgn * 0.33, 0.14 + k * 0.012]);   // 眼睛
      }
      for (let k = 0; k < 10; k++) { const th = (k / 10) * Math.PI * 2; shape.push([Math.cos(th) * 0.11, -0.2 + Math.sin(th) * 0.07]); }   // 鼻子
      for (let k = 0; k <= 8; k++) { const u = k / 8 * Math.PI; shape.push([-0.12 - Math.cos(u) * 0.12, -0.36 - Math.sin(u) * 0.08]); shape.push([0.12 - Math.cos(u) * 0.12, -0.36 - Math.sin(u) * 0.08]); }   // 嘴
      t === 'dogF' ? headFlower(r, shape, 5, 3) : head(r, shape, C.gold);   // 花之章：白荔枝拼轮廓，粉玫瑰拼五官
    } else if (t === 'cat' || t === 'catF') {
      // 猫头：圆脸 + 两只尖耳朵 + 眼睛 + 胡须
      const shape = [];
      for (let k = 0; k < 90; k++) {
        const th = (k / 90) * Math.PI * 2, ax = Math.abs(Math.cos(th));
        if (Math.sin(th) > 0.5 && ax > 0.18 && ax < 0.86) continue;       // 耳朵根部空出来
        shape.push([Math.cos(th), Math.sin(th) * 0.88]);
      }
      for (const sgn of [-1, 1]) {
        const A = [sgn * 0.86, 0.45], B = [sgn * 0.68, 1.12], D = [sgn * 0.18, 0.86];
        for (let k = 0; k <= 12; k++) { const u = k / 12; shape.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u]); shape.push([B[0] + (D[0] - B[0]) * u, B[1] + (D[1] - B[1]) * u]); }
        for (let k = 0; k < 6; k++) shape.push([sgn * 0.38, 0.12 + k * 0.012]);                 // 眼睛
        for (const dy of [0.06, -0.06]) for (let k = 0; k < 6; k++) shape.push([sgn * (0.48 + k * 0.08), -0.18 + dy * (1 + k * 0.4)]);   // 胡须
      }
      t === 'catF' ? headFlower(r, shape, 1, 4) : head(r, shape, C.pink);   // 花之章：粉桔梗拼轮廓，浅紫玫瑰拼五官
    }
  }

  function update(dt) {
    T += dt;
    while (queue.length && queue[0].at <= T) { const q = queue.shift(); rocket(q.type, q.pos); }
    let any = false;
    for (let i = 0; i < MAX; i++) {
      const p = P[i];
      if (!p.alive) { col[i * 4 + 3] = 0; continue; }
      any = true;
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) {
        p.alive = false; col[i * 4 + 3] = 0;
        if (p.kind === 'rocket') burst(p);
        if (p.petalDrop && Math.random() < p.petalDrop) spawn({ kind: 'petal', x: p.x, y: p.y, z: p.z, vx: rnd(-0.1, 0.1), vy: -0.2, life: rnd(3.0, 4.5),
          size: rnd(0.2, 0.3), shape: 1, rot: rnd(0, 6.28), rv: rnd(-2, 2), c: p.base.slice(), base: p.base, ph: rnd(0, 6.28), sw: rnd(0.25, 0.5), age: 0.6 });
        if (p.kind === 'carrier') {   // 千轮的小火种：开成一朵小花
          const c = C[pick(SPARK_COLORS)];
          if (p.fl !== undefined) for (let j = 0; j < 22; j++) bloom({ tx: p.x, ty: p.y, z: p.z }, fib(j, 22, p.R * 1.8), p.fl, { size: rnd(0.26, 0.34) * SC ** 0.5, life: rnd(2.4, 3.0) });
          spawn({ kind: 'flash', x: p.x, y: p.y, z: p.z, life: 0.2, size: 0.45 * SC ** 0.5, shape: 2, c: [1.0, 0.94, 0.86] });
          if (p.fl === undefined) for (let j = 0; j < 36; j++) spark({ tx: p.x, ty: p.y, z: p.z }, fib(j, 36, p.R * 1.6), c, { life: rnd(1.0, 1.4), size: 0.09 * SC ** 0.3 });
        }
        if (p.crackle) { const cs = p.cs || 1, cn = p.cn || 3;   // 噼啪：熄灭时爆出几颗一闪一闪的小白光（压轴的更多更大）
          for (let j = 0; j < cn; j++) spawn({ kind: 'strobe', x: p.x, y: p.y, z: p.z, vx: rnd(-0.5, 0.5) * cs, vy: rnd(-0.5, 0.5) * cs, life: rnd(0.25, 0.55) * cs, size: rnd(0.08, 0.13) * cs, c: [1, 1, 0.95], ph: rnd(0, 6.28) }); }
        freeList.push(i);                                          // 等它炸出的新火花都生成完，再把位置让出来
        continue;
      }
      if (p.kind === 'rocket') {
        const e = 1 - Math.pow(1 - k, 2.2);                      // 先快后慢地升起
        p.y = p.y0 + (p.ty - p.y0) * e; p.x = p.x0 + (p.tx - p.x0) * e;
        p.a = 0.9 + 0.1 * Math.sin(p.age * 40);
        for (let j = 0; j < 2; j++) spawn({ kind: 'ember', x: p.x + rnd(-0.03, 0.03), y: p.y - 0.05, z: p.z, vx: rnd(-0.15, 0.15), vy: rnd(-0.6, -0.2), life: rnd(0.4, 0.7), size: rnd(0.08, 0.12), c: [1.0, 0.82, 0.6] });
      } else if (p.kind === 'flash') {
        if (!p.size0) p.size0 = p.size;
        p.a = 0.8 * Math.pow(1 - k, 2); p.size = p.size0 * (1 + k * 0.5);
      } else if (p.kind === 'carrier') {
        const drag = Math.exp(-p.drag * dt);
        p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a = 0.6;
      } else if (p.kind === 'ember') {
        p.vy -= 0.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a = (1 - k) * 0.8;
      } else if (p.kind === 'strobe') {
        p.x += p.vx * dt; p.y += p.vy * dt; p.a = Math.sin(p.age * 45 + p.ph) > 0 ? 1.2 * (1 - k) : 0.05;
      } else if (p.kind === 'glitter') {
        const drag = Math.exp(-2.6 * dt);
        p.vx *= drag; p.vy = p.vy * drag - 0.5 * dt; p.vz *= drag;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.a = (1 - k) * (0.5 + 0.5 * Math.sin(p.age * 22 + p.ph));
      } else if (p.kind === 'bloom') {
        // 前半段像烟花火花一样冲出去、减速、下垂；后半段像花瓣一样左右摇摆着飘落
        const drag = Math.exp(-p.drag * dt);
        p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - p.grav * dt;
        if (p.age > 1.2 && p.vy < -0.55) p.vy += (-0.55 - p.vy) * Math.min(dt * 2, 1);   // 散开以后，往下飘的速度慢慢变得和雪差不多
        const sway = Math.sin(p.age * 1.5 + p.ph) * p.sw * Math.min(Math.max(k - 0.35, 0) * 3, 1);
        p.x += (p.vx + sway) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rot += p.rv * dt * (1 - 0.6 * k);
        p.a = (k < 0.06 ? 1.3 : 1.0) * (k < 0.72 ? 1 : 1 - (k - 0.72) / 0.28);
        if (!p.size0) p.size0 = p.size;
        p.size = p.size0 * (k < 0.08 ? 0.5 + k / 0.16 : 1);         // 炸开时从小变大，像花一下子开了
        if (p.trail && Math.random() < p.trail * (1 - k)) spawn({ kind: 'ember', x: p.x, y: p.y, z: p.z, vx: 0, vy: -0.1, life: rnd(0.35, 0.6), size: 0.09 * SC ** 0.3, c: [1.0, 0.8, 0.45] });
      } else if (p.kind === 'spark') {
        const drag = Math.exp(-p.drag * dt);
        p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag - p.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.seq) {   // 依次变色：把一生平均分成几段，每段开头用 0.1 的时间换成下一种颜色
          const n = p.seq.length, f = Math.min(k * n * 1.25, n - 0.001), idx = Math.floor(f);
          const A = p.seq[Math.max(idx - 1, 0)], B = p.seq[idx], m = idx === 0 ? 1 : Math.min((f - idx) / 0.15, 1);
          for (let j = 0; j < 3; j++) p.c[j] = A[j] + (B[j] - A[j]) * m;
        }
        p.a = (k < 0.08 ? 1.4 : 1.0) * (k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35) * (k > 0.75 ? 0.75 + 0.25 * Math.sin(p.age * 30 + i) : 1);
        if (p.trail && Math.random() < p.trail) spawn({ kind: 'ember', x: p.x, y: p.y, z: p.z, vx: 0, vy: -0.1, life: rnd(0.35, 0.6), size: p.size * 0.8, c: p.trail > 0.2 ? [1.0, 0.76, 0.38] : p.c.slice() });
      } else {
        // 花瓣：先快速散开、很快被空气阻力慢下来，然后像雪一样左右摇摆着慢慢落下
        const drag = Math.exp(-3.2 * dt);
        p.vx *= drag; p.vz *= drag;
        p.vy = -0.38 + (p.vy + 0.38) * drag;
        const sway = Math.sin(p.age * 1.6 + p.ph) * p.sw * Math.min(p.age, 1);
        p.x += (p.vx + sway) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.rot += p.rv * dt;
        const toSnow = Math.min(Math.max((k - 0.25) / 0.6, 0), 1);   // 颜色慢慢变成雪白
        for (let j = 0; j < 3; j++) p.c[j] = p.base[j] + (SNOW[j] - p.base[j]) * toSnow;
        p.a = (1.0 + 0.4 * Math.max(0, 1 - k / 0.12)) * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3) * (1 - 0.45 * toSnow);
        if (!p.size0) p.size0 = p.size;
        p.size = p.size0 * (1 - 0.35 * toSnow);
      }
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      col[i * 4] = p.c[0]; col[i * 4 + 1] = p.c[1]; col[i * 4 + 2] = p.c[2]; col[i * 4 + 3] = Math.max(p.a, 0);
      misc[i * 3] = p.size; misc[i * 3 + 1] = p.shape; misc[i * 3 + 2] = p.rot;
    }
    pts.visible = glowPts.visible = flowerPts.visible = any || queue.length > 0;
    if (pts.visible) { aPos.needsUpdate = true; aCol.needsUpdate = true; aMisc.needsUpdate = true; }
  }

  // 放一场（约 25 秒）：时间是光点升空的时刻，升空大约 1 秒后炸开
  let wariNo = (Math.random() * WARI.length) | 0;
  const SHOWS = {
    // 花之章：打开花树时的第一场
    flower: [
      [0.0, 'fwari'], [2.8, 'fwari'],                                // 花的大玉
      [5.4, 'fpeony'], [5.6, 'fring'], [7.4, 'fpeony'], [7.6, 'fring'],
      [9.6, 'fsenrin'],                                              // 花的千轮
      [11.4, 'fpeony'], [11.6, 'fring'], [11.8, 'fpeony'], [12.0, 'fring'], [12.2, 'fpeony'], [12.4, 'fpeony'],   // 连发
      [13.4, 'fkamuro'], [13.6, 'fkamuro'], [13.8, 'fkamuro'],       // 花的冠菊
      [17.4, 'dogF'], [20.4, 'catF'],                                // 用花拼的小狗头、猫头
      [23.4, 'giga', -1], [23.55, 'giga', 1], [23.85, 'giga', 0],    // 压轴：火树银花超大玉，左、右、中三颗
    ],
    // 真实烟花：之后每个整点
    real: [
      [0.0, 'wari'], [2.7, 'wari'], [5.2, 'wari'],                 // 割物大玉，一颗一颗地放
      [7.7, 'senrin'],                                              // 千轮
      [9.4, 'peony'], [9.6, 'mum'], [9.8, 'crackle'], [10.0, 'peony'], [10.2, 'mum'], [10.4, 'peony'],   // 连发
      [10.6, 'crackle'], [10.8, 'mum'], [11.0, 'peony'], [11.2, 'crackle'], [11.4, 'mum'], [11.6, 'peony'],
      [12.4, 'kamuro'], [12.55, 'kamuro'], [12.7, 'kamuro'], [12.85, 'kamuro'], [13.0, 'kamuro'],   // 金色冠菊收尾
    ],
  };
  let shows = 0;
  // launch()：花之章和真实烟花轮流放（第一场是花之章）；launch('real') / launch('flower')：指定放哪种
  function launch(which) {
    if (queue.length > 3) return;                              // 正在放的时候不重复叠加
    const name = which || (shows % 2 === 0 ? 'flower' : 'real');
    shows++;
    for (const [t, type, pos] of SHOWS[name]) queue.push({ at: T + t, type, pos });
    queue.sort((a, b) => a.at - b.at);
  }

  return { update, launch, get busy() { return queue.length > 0; } };
}
