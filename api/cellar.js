// /api/cellar
//   GET  -> what the Beer page's 3D cellar should show (public, read only)
//   POST -> save from the private control panel (/cellar-admin), needs the panel password
const S = require('./_store');

const KEY = 'woodhouse:cellar';
const CODES = new Set(['HLT', 'MLT', 'BK', 'FV1', 'FV2', 'FV3', 'FV4', 'FV5', 'FV6', 'BT1', 'BT2', 'BT3', 'BT4',
  'B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12']);
const STATUS = new Set(['brewing', 'fermenting', 'conditioning', 'cold_crash', 'carbonating', 'ready', 'serving', 'aging', 'empty']);

const txt = (v, n = 60) => (v == null || v === '' ? null : String(v).replace(/[<>]/g, '').trim().slice(0, n) || null);
const num = (v, lo, hi) => { if (v === '' || v == null) return null; const n = +v; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const day = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function clean(t) {
  if (!t || !CODES.has(t.tank_code)) return null;
  const status = STATUS.has(t.status) ? t.status : 'empty';
  const r = { tank_code: t.tank_code, status };
  if (status === 'empty') { r.next_beer = txt(t.next_beer); return r; }
  Object.assign(r, {
    beer_name: txt(t.beer_name), style: txt(t.style), volume_bbl: num(t.volume_bbl, 0, 40), srm: num(t.srm, 1, 60),
    batch: txt(t.batch, 12), day: num(t.day, 0, 999), brewed_on: day(t.brewed_on), ready_on: day(t.ready_on),
    og: num(t.og, 0.98, 1.2), sg: num(t.sg, 0.98, 1.2), fg_target: num(t.fg_target, 0.98, 1.2),
    abv_target: num(t.abv_target, 0, 25), ibu: num(t.ibu, 0, 200), temp_f: num(t.temp_f, 25, 220),
    yeast: txt(t.yeast), next_beer: txt(t.next_beer),
  });
  if (Array.isArray(t.readings)) {
    const rd = t.readings.map((x) => [day(x && x[0]), num(x && x[1], 0.98, 1.2)]).filter((x) => x[0] && x[1]).slice(-40);
    if (rd.length) r.readings = rd;
  }
  return r;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (!S.ready()) return res.status(503).json({ error: 'storage-not-set-up' });

  if (req.method === 'GET') {
    try {
      const data = await S.getJSON(KEY);
      res.setHeader('Cache-Control', 'public, s-maxage=20, stale-while-revalidate=120');
      return res.status(200).json(data || { source: 'app', tanks: [], updated: null });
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
    if (b.check) return res.status(200).json({ ok: true });
    const tanks = (Array.isArray(b.tanks) ? b.tanks : []).map(clean).filter(Boolean);
    const data = { source: b.source === 'panel' ? 'panel' : 'app', tanks, updated: new Date().toISOString() };
    try { await S.setJSON(KEY, data); return res.status(200).json(data); }
    catch (e) { return res.status(502).json({ error: 'storage-unreachable' }); }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ error: 'method' });
};
