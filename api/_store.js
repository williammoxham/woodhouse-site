// Shared storage + password helpers for the private control panel (/cellar-admin).
// Storage: Upstash Redis connected to this project in Vercel (KV_REST_API_* or UPSTASH_REDIS_REST_*).
// Password: CELLAR_ADMIN_PASSWORD in Vercel environment variables.
const crypto = require('crypto');

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
const PASS = process.env.CELLAR_ADMIN_PASSWORD || '';

const ready = () => !!(URL_ && TOKEN);

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  if (!r.ok) throw new Error('storage ' + r.status);
  return (await r.json()).result;
}
async function getJSON(key) { const raw = await redis(['GET', key]); return raw ? JSON.parse(raw) : null; }
async function setJSON(key, val) { await redis(['SET', key, JSON.stringify(val)]); return val; }

function same(a, b) { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }
// returns an error code, or null when the request carries the right password
function authError(req) {
  if (!PASS) return 'password-not-set';
  return same(req.headers['x-cellar-key'] || '', PASS) ? null : 'wrong-password';
}
function body(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  return b && typeof b === 'object' ? b : null;
}

module.exports = { ready, getJSON, setJSON, authError, body };
