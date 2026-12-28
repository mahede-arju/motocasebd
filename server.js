import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { randomInt, createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE, BIKES, isBike, sells, cleanCustom, findProduct, totals } from './public/catalog.js';
import { metaFor, sitePaths } from './public/meta.js';
import { openStore } from './store.js';
import { adminApi } from './admin-api.js';

const root = path.dirname(fileURLToPath(import.meta.url)), pub = path.join(root, 'public');
try { process.loadEnvFile(path.join(root, '.env')); } catch (e) { if (e.code !== 'ENOENT') throw e; } // .env is optional
const store = openStore(process.env.DATA_DIR || path.join(root, 'data')), { db, auth } = store;

if (process.argv.includes('--reset-password')) {
  auth.reset(); db.close();
  console.log('Password cleared. Restart the shop: its window shows a temporary password to sign in with.');
  process.exit();
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8' };
const HEADERS = {
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
// Set TRUST_PROXY=1 only when a reverse proxy you control adds the X-Forwarded headers.
const proxied = !!process.env.TRUST_PROXY;
const secure = req => proxied && req.headers['x-forwarded-proto'] === 'https';

class Bad extends Error { constructor(msg, code = 400) { super(msg); this.code = code; } }
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const phoneOf = v => { const p = String(v ?? '').replace(/[\s-]/g, '').replace(/^(\+?88)(?=01)/, ''); if (!/^01[3-9]\d{8}$/.test(p)) throw new Bad('Enter an 11-digit Bangladeshi mobile number, like 01712345678.'); return p; };
const json = (res, code, body, more) => { res.writeHead(code, { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...more }); res.end(JSON.stringify(body)); };

async function body(req, max = 30000) {
  if (!/^application\/json/i.test(req.headers['content-type'] || '')) throw new Bad('Expected JSON.', 415);
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > max) throw new Bad('Request too large.', 413); chunks.push(c); }
  let v; try { v = JSON.parse(Buffer.concat(chunks)); } catch { throw new Bad('Invalid JSON.'); }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Bad('Invalid request.');
  return v;
}

const hits = new Map(), wrong = new Map();
setInterval(() => { hits.clear(); wrong.clear(); }, 600000).unref();
const ipOf = req => (proxied && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
function limit(req) { // generous, because many phones can share one address on a mobile network
  const ip = ipOf(req), c = (hits.get(ip) || 0) + 1; hits.set(ip, c);
  if (c > 150) throw new Bad('Too many requests. Try again in a few minutes.', 429);
}
const tokenOf = req => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith('mc_admin='))?.slice(9);
const cookie = (req, value, age) => ({ 'Set-Cookie': `mc_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure(req) ? '; Secure' : ''}` });

// Order alerts on the owner's phone. Only the order number and total are sent, never the customer's details.
async function notify(message, to = store.get('telegram')) {
  if (!to) return false;
  try {
    const r = await fetch(`${process.env.TELEGRAM_API || 'https://api.telegram.org'}/bot${to.token}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: to.chat, text: message }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) console.error('Telegram alert failed:', r.status);
    return r.ok;
  } catch (e) { console.error('Telegram alert failed:', e.name); return false; }
}
const admin = adminApi({ store, Bad, text, phoneOf, json, body, notify, HEADERS });

function createOrder(b) {
  if (!SITE.open) throw new Bad(SITE.closedNote || 'We are not taking orders right now. Please try again later.', 503);
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 20) throw new Bad('Your cart is empty.');
  const items = b.items.map(i => {
    const p = findProduct(i?.id);
    if (!p || !sells(i.bike, p.id)) throw new Bad('A cover in your cart is no longer available. Remove it and try again.');
    if (!p.stock) throw new Bad(`${p.name} is sold out. Remove it and try again.`);
    if (!Number.isInteger(i.qty) || i.qty < 1 || i.qty > 10) throw new Bad('Choose a quantity between 1 and 10.');
    return { id: p.id, bike: i.bike, bikeName: `${SITE.maker} ${BIKES[i.bike].name}`, name: p.name, price: p.price, qty: i.qty, custom: cleanCustom(i.custom), ...(p.art && { art: p.art, shade: p.shade }) };
  });
  const name = text(b.name, 80), address = text(b.address, 400), note = text(b.note, 400), phone = phoneOf(b.phone);
  if (!name) throw new Bad('Enter your name.');
  if (address.length < 8) throw new Bad('Enter your full delivery address.');
  if (!Object.hasOwn(SITE.delivery, String(b.zone))) throw new Bad('Choose a delivery area.');
  const t = totals(items, b.zone);
  if (Number.isFinite(b.total) && b.total !== t.total) throw new Bad('Our prices changed while this page was open. Refresh the page to see the new total.', 409);
  const id = 'MC' + Array.from({ length: 7 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('');
  db.prepare('INSERT INTO orders(id,created,status,name,phone,address,zone,note,items,subtotal,discount,delivery,total) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .run(id, new Date().toISOString(), 'new', name, phone, address, b.zone, note, JSON.stringify(items), t.subtotal, t.discount, t.delivery, t.total);
  notify(`New order ${id}: ${t.qty} ${t.qty === 1 ? 'cover' : 'covers'}, ${t.total} taka.`);
  return { id, total: t.total };
}

// A prebooking from the ad page. No payment; the shop calls back before launch. The same phone and bike within 30 days updates the first one.
function prebook(b) {
  if (!SITE.prebook?.open) throw new Bad('Prebooking is closed right now. Message us and we will let you know when it opens.', 503);
  const name = text(b.name, 80), phone = phoneOf(b.phone), bike = String(b.bike ?? ''), design = String(b.design ?? ''), zone = String(b.zone ?? ''), words = text(b.words, 40);
  if (!name) throw new Bad('Enter your name.');
  if (!isBike(bike)) throw new Bad('Choose your bike.');
  if (design && !sells(bike, design)) throw new Bad('That design is not available for this bike. Choose another one.');
  if (zone && !Object.hasOwn(SITE.delivery, zone)) throw new Bad('Choose where you are.');
  const src = b.source && typeof b.source === 'object' ? b.source : {}, source = {};
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) if (src[k]) source[k] = text(src[k], 80);
  if (src.fbclid) source.facebook_click = true;
  const old = db.prepare("SELECT id FROM prebookings WHERE phone=? AND bike=? AND status<>'cancelled' AND created>? ORDER BY created DESC").get(phone, bike, new Date(Date.now() - 30 * 864e5).toISOString());
  if (old) { db.prepare('UPDATE prebookings SET name=?, zone=?, design=?, words=? WHERE id=?').run(name, zone, design, words, old.id); return { id: old.id, again: true }; }
  const id = 'PB' + Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('');
  db.prepare('INSERT INTO prebookings(id,created,status,name,phone,zone,bike,design,words,source) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id, new Date().toISOString(), 'new', name, phone, zone, bike, design, words, JSON.stringify(source));
  notify(`New prebooking ${id}: ${BIKES[bike].name}${design ? ', ' + findProduct(design).name : ''}.`);
  return { id };
}

async function api(req, res, url) {
  const route = `${req.method} ${url.pathname}`;
  if (route === 'POST /api/admin/login') {
    const ip = ipOf(req);
    if ((wrong.get(ip) || 0) >= 8) throw new Bad('Too many wrong passwords. Try again in 10 minutes.', 429);
    if (!auth.check((await body(req)).password)) { wrong.set(ip, (wrong.get(ip) || 0) + 1); throw new Bad('Wrong password.', 401); }
    wrong.delete(ip);
    const s = auth.start(); return json(res, 200, { ok: true }, cookie(req, s.token, s.age));
  }
  if (url.pathname.startsWith('/api/admin/')) {
    const token = tokenOf(req);
    if (!auth.valid(token)) throw new Bad('Not signed in.', 401);
    return admin(req, res, url, token);
  }
  if (route === 'GET /api/health') { db.prepare('SELECT 1').get(); return json(res, 200, { ok: true }); }
  if (req.method !== 'POST') throw new Bad('Not found.', 404);
  limit(req);
  const b = await body(req);
  if (route === 'POST /api/orders') return json(res, 201, createOrder(b));
  if (route === 'POST /api/track') {
    const o = db.prepare('SELECT id,created,status,total,courier,tracking FROM orders WHERE id=? AND phone=?').get(text(b.id, 20).toUpperCase(), phoneOf(b.phone));
    if (!o) throw new Bad('No order matches that number and phone.', 404);
    return json(res, 200, o);
  }
  if (route === 'POST /api/subscribe') {
    const email = text(b.email, 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Bad('Enter a valid email address.');
    db.prepare('INSERT OR IGNORE INTO subscribers VALUES(?,?)').run(email, new Date().toISOString());
    return json(res, 200, { ok: true });
  }
  if (route === 'POST /api/prebook') return json(res, 201, prebook(b));
  if (route === 'POST /api/messages') {
    const name = text(b.name, 80), contact = text(b.contact, 120), msg = text(b.body, 2000);
    if (!name || !contact || !msg) throw new Bad('Fill in all three fields.');
    db.prepare('INSERT INTO messages(created,name,contact,body) VALUES(?,?,?,?)').run(new Date().toISOString(), name, contact, msg);
    return json(res, 200, { ok: true });
  }
  throw new Bad('Not found.', 404);
}

/* ---------- pages and files ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const safe = v => JSON.stringify(v).replace(/</g, '\\u003c');
const origin = req => (process.env.SITE_URL || `${secure(req) ? 'https' : 'http'}://${/^[\w.:[\]-]+$/.test(req.headers.host || '') ? req.headers.host : 'localhost'}`).replace(/\/$/, '');
// The page shell, with the title, description and picture that search engines and Facebook read.
async function page(req, pathname) {
  const m = metaFor(pathname), base = origin(req), link = base + (pathname === '/' ? '/' : pathname.replace(/\/$/, ''));
  const tags = [`<title>${esc(m.title)}</title>`, `<meta name="description" content="${esc(m.description)}">`,
    m.found ? `<link rel="canonical" href="${esc(link)}">` : '<meta name="robots" content="noindex">',
    ...Object.entries({ type: 'website', site_name: SITE.name, title: m.title, description: m.description, url: link, image: base + m.image }).map(([k, v]) => `<meta property="og:${k}" content="${esc(v)}">`),
    m.product && `<script type="application/ld+json">${safe({ '@context': 'https://schema.org', '@type': 'Product', name: m.title.split(' | ')[0], description: m.description, image: base + m.image, offers: { '@type': 'Offer', priceCurrency: 'BDT', price: m.product.price, availability: `https://schema.org/${m.product.stock ? 'InStock' : 'OutOfStock'}`, url: link } })}</script>`].filter(Boolean).join('\n');
  const shell = await readFile(path.join(pub, 'index.html'), 'utf8');
  return { code: m.found ? 200 : 404, data: shell.replace(/<!-- meta -->[\s\S]*?<!-- \/meta -->/, () => tags) };
}

const squeeze = promisify(gzip), packed = new Map();
async function files(req, res, url) {
  if (req.method !== 'GET' && req.method !== 'HEAD') throw new Bad('Not allowed.', 405);
  let p; try { p = decodeURIComponent(url.pathname); } catch { throw new Bad('Bad address.'); }
  let data, tag, ext, code = 200;
  const made = (type, content) => { ext = type; data = Buffer.from(content); tag = `"${createHash('sha256').update(data).digest('base64url').slice(0, 20)}"`; };
  if (p === '/settings.js') made('.js', `export default ${safe(store.get('shop', {}))};\n`);
  else if (p === '/robots.txt') made('.txt', `User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /checkout\nSitemap: ${origin(req)}/sitemap.xml\n`);
  else if (p === '/sitemap.xml') made('.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${sitePaths().map(u => `<url><loc>${esc(origin(req) + u)}</loc></url>`).join('')}</urlset>\n`);
  else if (!path.extname(p) && p !== '/admin') { const r = await page(req, p); code = r.code; made('.html', r.data); }
  else {
    const up = p.startsWith('/uploads/'), dir = up ? store.uploads : pub, file = path.join(dir, path.normalize(p === '/admin' ? '/admin.html' : up ? p.slice(8) : p));
    if (!file.startsWith(dir + path.sep)) throw new Bad('Not found.', 404);
    let info; try { info = await stat(file); data = await readFile(file); } catch { throw new Bad('Not found.', 404); }
    ext = path.extname(file); tag = `"${info.size.toString(36)}-${Math.round(info.mtimeMs).toString(36)}"`;
  }
  const head = { ...HEADERS, ...(SITE.pixel && { 'Content-Security-Policy': HEADERS['Content-Security-Policy'].replace("default-src 'self';", "default-src 'self'; script-src 'self' https://connect.facebook.net; connect-src 'self' https://www.facebook.com https://connect.facebook.net;").replace('img-src \'self\' data: blob:;', 'img-src \'self\' data: blob: https://www.facebook.com;') }), 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: tag, Vary: 'Accept-Encoding' };
  if (secure(req)) head['Strict-Transport-Security'] = 'max-age=31536000';
  if (code === 200 && req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
  if (['.html', '.js', '.css', '.svg', '.xml'].includes(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    const key = ext + tag;
    if (!packed.has(key)) { if (packed.size > 200) packed.clear(); packed.set(key, await squeeze(data)); }
    data = packed.get(key); head['Content-Encoding'] = 'gzip';
  }
  res.writeHead(code, { ...head, 'Content-Length': data.length });
  res.end(req.method === 'HEAD' ? undefined : data);
}

const backup = () => { try { store.daily(); } catch (e) { console.error('Backup failed:', e.message); } };
backup(); setInterval(backup, 36e5).unref();

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    await (url.pathname.startsWith('/api/') ? api : files)(req, res, url);
  } catch (e) {
    if (!(e instanceof Bad)) console.error(e);
    if (!res.headersSent) json(res, e instanceof Bad ? e.code : 500, { error: e instanceof Bad ? e.message : 'Something went wrong on our side. Try again.' });
    else res.end();
  }
}).listen(+(process.env.PORT || 3000), () => {
  const at = `http://localhost:${server.address().port}`;
  console.log(`MotocaseBD running at ${at}\nAdmin panel: ${at}/admin`);
  if (auth.source() === 'temporary') console.log(`Temporary admin password: ${auth.temporary}\nSign in with it, then choose your own under Account.`);
});
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { server.close(); db.close(); process.exit(); });
