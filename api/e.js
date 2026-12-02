// GET /e/:key  (rewritten to /api/e?key=...)
// A share link for one event. Link previews (iMessage, Instagram, Facebook, Slack) read the
// title, date and flyer from this page; people are sent straight on to the event on our calendar.
const { ORIGIN, strip, clip, getJson } = require('./_squarespace');
const PATH = process.env.SQUARESPACE_EVENTS_PATH || '/events';
const SITE = 'https://www.woodhousebrews.com';

// must match slug() and evKey() in assets/js/core.js
const slug = (t) => String(t).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
const laDay = (ms) => {
  const o = {};
  new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(ms)).forEach((p) => (o[p.type] = p.value));
  return `${o.year}-${o.month}-${o.day}`;
};
const nice = (ms) => new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
}).format(new Date(ms)).replace(':00', '');
const imageOf = (e) => {
  const u = (e.assetUrl && !/\/static\/|placeholder/i.test(e.assetUrl)) ? e.assetUrl
    : ((String(e.body || '').match(/<img[^>]+data-src="(https?:[^"]+)"/i) || String(e.body || '').match(/<img[^>]+src="(https?:[^"]+)"/i) || [])[1] || '');
  return u ? u.replace(/&amp;/g, '&').split('?')[0] + '?format=1500w' : SITE + '/img/crowd.jpg';
};
const h = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

module.exports = async (req, res) => {
  const key = String((req.query && req.query.key) || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 90);
  let ev = null;
  try {
    const data = await getJson(PATH);
    const list = [...(data.upcoming || data.items || []), ...(data.past || [])].filter((e) => e.startDate);
    ev = list.find((e) => `${slug(strip(e.title))}-${laDay(e.startDate)}` === key) || null;
  } catch (err) { /* fall through to the calendar */ }

  const to = ev ? `/calendar#ev-${key}` : '/calendar';
  const title = ev ? `${strip(ev.title)} at Woodhouse` : 'On the Calendar at Woodhouse';
  const when = ev ? `${nice(ev.startDate)} · 119 Madrone St, Santa Cruz` : 'Shows, nights and gatherings at Woodhouse Blending & Brewing, Santa Cruz.';
  const desc = ev ? `${when}. ${clip(strip(ev.excerpt || ev.body || ''), 160)}`.trim() : when;
  const img = ev ? imageOf(ev) : SITE + '/img/crowd.jpg';

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=3600');
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(title)}</title>
<meta name="description" content="${h(desc)}">
<link rel="canonical" href="${SITE}${h(to)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Woodhouse Blending &amp; Brewing">
<meta property="og:title" content="${h(title)}"><meta property="og:description" content="${h(desc)}">
<meta property="og:image" content="${h(img)}"><meta property="og:url" content="${SITE}/e/${h(key)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${h(title)}">
<meta name="twitter:description" content="${h(desc)}"><meta name="twitter:image" content="${h(img)}">
<meta http-equiv="refresh" content="0;url=${h(to)}">
<script>location.replace(${JSON.stringify(to)})</script>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1211;color:#e9e4da;font:16px system-ui,sans-serif}a{color:#89d8d0}</style>
</head><body><p>Opening <a href="${h(to)}">${h(title)}</a>…</p></body></html>`);
};
