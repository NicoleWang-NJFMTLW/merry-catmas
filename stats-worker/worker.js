// Merry Catmas 使用统计：只记数字（打开次数、生成次数、猫和照片的数量），不记名字、照片或任何个人信息
//   POST /hit   {"e": "view"}                         → 打开次数 +1
//   POST /hit   {"e": "generate", "cats": 2, "photos": 12} → 生成次数 +1，猫和照片数累加
//   GET  /stats                                        → 查看总数
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };
const json = (o, s = 200) => new Response(JSON.stringify(o, null, 2), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', ...CORS } });
const KEYS = ['views', 'generates', 'cats', 'photos'];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS counts (k TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)').run();
    const add = (k, n) => env.DB.prepare('INSERT INTO counts (k, n) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + ?2').bind(k, n);
    if (url.pathname === '/hit' && req.method === 'POST') {
      let b = {};
      try { b = await req.json(); } catch (e) {}
      const clamp = (v, max) => Math.max(0, Math.min(max, Math.floor(Number(v) || 0)));
      if (b.e === 'view') await add('views', 1).run();
      else if (b.e === 'generate') await env.DB.batch([add('generates', 1), add('cats', clamp(b.cats, 9)), add('photos', clamp(b.photos, 140))]);
      else return json({ error: 'unknown event' }, 400);
      return json({ ok: true });
    }
    if (url.pathname === '/stats') {
      const { results } = await env.DB.prepare('SELECT k, n FROM counts').all();
      const out = Object.fromEntries(KEYS.map((k) => [k, 0]));
      for (const r of results) out[r.k] = r.n;
      return json({ '打开次数 views': out.views, '生成次数 generates': out.generates, '生成的猫 cats': out.cats, '用到的照片 photos': out.photos });
    }
    return json({ hello: 'Merry Catmas stats', see: '/stats' });
  },
};
