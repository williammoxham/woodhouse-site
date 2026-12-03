// /api/theme
//   GET            -> the look the site should wear right now (public). Scheduled looks win on their dates
//                     (Pacific time); otherwise the everyday look.
//   GET ?all=1     -> everything saved (everyday look + schedule), panel password required
//   POST           -> save from the Looks tab of /cellar-admin, panel password required
const S = require('./_store');

const KEY = 'woodhouse:looks';
const PATTERNS = new Set(['none', 'gingham', 'buffalo', 'plaid', 'shepherds', 'houndstooth', 'herringbone', 'pinstripe', 'polka', 'diamonds', 'argyle', 'hearts', 'stars', 'snowflakes', 'rainbow']);
const WHERE = new Set(['bg', 'nav', 'footer', 'bands', 'cards']);
const PARTICLES = new Set(['bubbles', 'hearts', 'snow', 'leaves', 'confetti', 'stars', 'clovers', 'bats', 'lanterns', 'none']);
const FINISHES = new Set(['ebony', 'oak', 'walnut', 'gold', 'silver', 'lacquer', 'frost', 'accent']);
const COLORS = ['bg', 'accent', 'text', 'warm', 'trim', 'soft', 'muted', 'surface', 'surface2', 'accent2', 'deep', 'onAccent'];

const hex = (v) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : null);
const num = (v, lo, hi, d) => { const n = +v; return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const txt = (v, n) => String(v || '').replace(/[<>]/g, '').trim().slice(0, n);
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function cleanLook(l) {
  if (!l || typeof l !== 'object') return null;
  const colors = {};
  COLORS.forEach((k) => { const h = hex(l.colors && l.colors[k]); if (h) colors[k] = h; });
  if (!colors.bg || !colors.accent || !colors.text) return null;
  const p = l.pattern || {};
  const type = PATTERNS.has(p.type) ? p.type : 'none';
  return {
    id: txt(l.id, 32).replace(/[^a-z0-9-]/gi, '') || 'custom',
    name: txt(l.name, 40) || 'Custom',
    colors,
    pattern: type === 'none' ? { type: 'none' } : {
      type, c1: hex(p.c1) || colors.accent, c2: hex(p.c2) || colors.warm || colors.accent,
      scale: num(p.scale, 0.5, 3, 1), strength: num(p.strength, 0.02, 1, 0.12),
      where: (Array.isArray(p.where) ? p.where : []).filter((w) => WHERE.has(w)),
    },
    particles: PARTICLES.has(l.particles) ? l.particles : 'bubbles',
    finish: FINISHES.has(l.finish) ? l.finish : 'ebony',
    tint: { color: hex(l.tint && l.tint.color) || '#000000', strength: num(l.tint && l.tint.strength, 0, 0.8, 0) },
  };
}

function todayLA() {
  const o = {};
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).forEach((p) => (o[p.type] = p.value));
  return `${o.year}-${o.month}-${o.day}`;
}

function active(data) {
  const t = todayLA();
  const on = (data.schedule || []).filter((s) => s.start <= t && t <= s.end).sort((a, b) => (a.start < b.start ? 1 : -1))[0];
  return on ? { look: on.look, until: on.end, scheduled: on.name } : { look: data.live || null, until: null, scheduled: null };
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (!S.ready()) return res.status(503).json({ error: 'storage-not-set-up' });

  if (req.method === 'GET') {
    const all = req.query && req.query.all;
    if (all) {
      res.setHeader('Cache-Control', 'no-store');
      const bad = S.authError(req);
      if (bad) return res.status(bad === 'wrong-password' ? 401 : 503).json({ error: bad });
    }
    try {
      const data = (await S.getJSON(KEY)) || { live: null, schedule: [], updated: null };
      if (all) return res.status(200).json(data);
      res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=600');
      return res.status(200).json(Object.assign(active(data), { updated: data.updated }));
    } catch (e) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(502).json({ error: 'storage-unreachable' });
    }
  }

  if (req.method === 'POST') {
    res.setHeader('Cache-Control', 'no-store');
    const bad = S.authError(req);
    if (bad) return res.status(bad === 'wrong-password' ? 401 : 503).json({ error: bad });
    const b = S.body(req);
    if (!b) return res.status(400).json({ error: 'bad-body' });
    const schedule = (Array.isArray(b.schedule) ? b.schedule : []).slice(0, 40).map((s) => {
      const start = day(s && s.start), end = day(s && s.end), look = cleanLook(s && s.look);
      return start && end && look && start <= end ? { id: txt(s.id, 24) || Math.random().toString(36).slice(2, 10), name: txt(s.name, 40) || look.name, start, end, look } : null;
    }).filter(Boolean);
    const data = { live: cleanLook(b.live), schedule, updated: new Date().toISOString() };
    try { await S.setJSON(KEY, data); return res.status(200).json(Object.assign({ active: active(data) }, data)); }
    catch (e) { return res.status(502).json({ error: 'storage-unreachable' }); }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'method' });
};
