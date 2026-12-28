// Starts the real server on a spare port with an empty data folder. Run with: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
let dir, child, base, out = '', cookie = '', bot, sent = [];
async function boot() {
  out = '';
  child = spawn(process.execPath, ['--no-warnings', 'server.js'], { cwd: root, env: { ...process.env, PORT: '0', DATA_DIR: dir, ADMIN_PASSWORD: '', SITE_URL: '', TRUST_PROXY: '', TELEGRAM_API: `http://localhost:${bot.address().port}` } });
  child.stdout.on('data', d => { out += d; }); child.stderr.on('data', d => { out += d; });
  for (let i = 0; i < 100 && !/Admin panel/.test(out); i++) await new Promise(r => setTimeout(r, 100));
  base = out.match(/http:\/\/localhost:\d+/)?.[0]; assert.ok(base, 'server did not start:\n' + out);
}
const stop = () => new Promise(r => { child.once('exit', r); child.kill(); });
before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'mc-'));
  bot = http.createServer((q, s) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => { sent.push(JSON.parse(b)); s.end('{}'); }); }); await new Promise(r => bot.listen(0, r));
  await boot();
});
after(async () => { await stop(); bot.close(); await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

const get = (p, h = {}) => fetch(base + p, { headers: { cookie, ...h } });
const post = (p, b, h = {}) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', cookie, ...h }, body: JSON.stringify(b) });
const good = async r => { const j = await r.json(); assert.ok(r.ok, `${r.status} ${j.error}`); return j; };
const refused = async (r, code, words) => { assert.equal(r.status, code); if (words) assert.match((await r.json()).error, words); };
const cart = (over = {}) => ({ name: 'Test Rider', phone: '+8801712-345678', address: 'House 1, Road 2, Dhaka', zone: 'dhaka', items: [{ id: 'gamma-claw', bike: 'hunter', qty: 1, price: 1, custom: { line1: 'RIDER', font: 'anton' } }], ...over });
async function signIn(password) { const r = await post('/api/admin/login', { password }); await good(r); const c = r.headers.get('set-cookie'); assert.match(c, /HttpOnly/); assert.match(c, /SameSite=Strict/); cookie = c.split(';')[0]; }
const site = { phone: '01712345678', whatsapp: '01712345678', email: '', instagram: 'https://instagram.com/motocasebd/', facebook: '@motocasebd', address: '', theme: 'asphalt', notice: '', open: true, closedNote: '', minQty: 2, offer: 1000, dhaka: 100, outside: 200 };
const PASS = 'a much longer password'; let id;

test('admin is closed without signing in', async () => {
  for (const p of ['summary', 'orders', 'settings', 'orders.csv', 'backup', 'subscribers']) await refused(await get('/api/admin/' + p), 401);
  await refused(await post('/api/admin/site', site), 401);
  await refused(await post('/api/admin/login', { password: 'wrong' }), 401);
  await refused(await get('/api/admin/summary', { cookie: 'mc_admin=nonsense' }), 401);
});
test('pages, search data and files', async () => {
  const home = await (await get('/')).text(); assert.match(home, /<title>MotocaseBD/); assert.match(home, /og:image/);
  const p = await get('/hunter/product/gamma-claw'); assert.equal(p.status, 200); assert.match(await p.text(), /"@type":"Product"/);
  assert.equal((await get('/hunter/product/nope')).status, 404); assert.equal((await get('/nope')).status, 404);
  assert.match(await (await get('/sitemap.xml')).text(), /\/meteor\/product\//); assert.match(await (await get('/robots.txt')).text(), /Disallow: \/admin/);
  for (const f of ['/server.js', '/data/store.db', '/..%2fserver.js', '/..%5cserver.js', '/uploads/..%2fstore.db', '/uploads/..%5cstore.db']) assert.equal((await get(f)).status, 404, f);
  assert.equal((await get('/api/health')).status, 200);
});
test('orders use the shop\'s own prices', async () => {
  const o = await good(await post('/api/orders', cart())); id = o.id; assert.equal(o.total, 5499 + 80);
  assert.equal((await good(await post('/api/orders', cart({ zone: 'outside', items: [{ id: 'arc-reactor', bike: 'bullet', qty: 2 }] })))).total, 5999 * 2 - 1500 + 150);
  await refused(await post('/api/orders', cart({ total: 5 })), 409, /prices changed/);
  await refused(await post('/api/orders', cart({ phone: '123' })), 400, /mobile/);
  await refused(await post('/api/orders', cart({ items: [{ id: 'gamma-claw', bike: 'scooter', qty: 1 }] })), 400);
  await refused(await post('/api/orders', cart({ items: [{ id: 'gamma-claw', bike: 'hunter', qty: 1.5 }] })), 400);
});
test('first sign-in uses the temporary password, then the owner\'s own', async () => {
  await signIn(out.match(/password: (\S+)/)[1]);
  await refused(await post('/api/admin/password', { current: 'x', next: PASS }), 400);
  await refused(await post('/api/admin/password', { current: out.match(/password: (\S+)/)[1], next: 'short' }), 400, /10/);
  await good(await post('/api/admin/password', { current: out.match(/password: (\S+)/)[1], next: PASS }));
  await refused(await get('/api/admin/summary'), 401); await signIn(PASS); await good(await get('/api/admin/summary'));
});
test('working through an order', async () => {
  const l = await good(await get('/api/admin/orders?q=' + id.toLowerCase())); assert.equal(l.total, 1); assert.equal(l.orders[0].items[0].custom.line1, 'RIDER');
  assert.equal((await good(await get('/api/admin/orders?q=%25'))).total, 0);
  let { order: o } = await good(await post('/api/admin/order', { id, status: 'shipped', courier: 'Pathao', tracking: 'P123', zone: 'outside', private_note: 'secret' }));
  assert.equal(o.total, 5499 + 150);
  ({ order: o } = await good(await post('/api/admin/order', { id, item: 0, custom: { line1: 'NEW NAME', font: 'bebas' } }))); assert.equal(o.items[0].custom.line1, 'NEW NAME'); assert.ok(o.log.some(x => /RIDER to NEW NAME/.test(x.what)));
  await refused(await post('/api/admin/order', { id, status: 'lost' }), 400); await refused(await post('/api/admin/order/delete', { id }), 400);
  const t = await good(await post('/api/track', { id: id.toLowerCase(), phone: '01712345678' })); assert.deepEqual([t.status, t.courier, t.tracking], ['shipped', 'Pathao', 'P123']); assert.ok(!('private_note' in t));
  await refused(await post('/api/track', { id, phone: '01712345679' }), 404);
});
test('settings reach the shop, bad ones are refused', async () => {
  const { settings: s } = await good(await post('/api/admin/site', site)); assert.equal(s.site.whatsapp, '8801712345678'); assert.equal(s.site.instagram, 'motocasebd');
  assert.match(await (await get('/settings.js')).text(), /motocasebd/);
  assert.equal((await good(await post('/api/orders', cart()))).total, 5599);
  for (const bad of [{ phone: '12' }, { offer: -5 }, { dhaka: '' }, { theme: 'x' }, { instagram: '"><b>' }]) await refused(await post('/api/admin/site', { ...site, ...bad }), 400);
  await good(await post('/api/admin/site', { ...site, open: false, closedNote: 'Back after Eid.' })); await refused(await post('/api/orders', cart()), 503, /Eid/);
  await good(await post('/api/admin/site', site));
});
test('designs: change, hide, add with a picture, delete', async () => {
  const p = { id: 'gamma-claw', name: 'Gamma "<b>" Claw', price: 6000, was: '', headline: '', blurb: '</script><script>x', stock: true, bikes: ['classic', 'bullet', 'meteor'] };
  const { settings: s } = await good(await post('/api/admin/product', p)); assert.ok(!s.bikes.hunter.includes('gamma-claw'));
  await refused(await post('/api/orders', cart()), 400, /no longer/); assert.equal((await get('/hunter/product/gamma-claw')).status, 404);
  const html = await (await get('/classic/product/gamma-claw')).text(); assert.ok(!html.includes('</script><script>x')); assert.ok(!html.includes('Gamma "<b>"')); assert.ok(!(await (await get('/settings.js')).text()).includes('</script>'));
  await refused(await post('/api/admin/product', { ...p, was: 10 }), 400); await refused(await post('/api/admin/product', { ...p, price: 0 }), 400);
  await good(await post('/api/admin/product', { ...p, bikes: ['hunter'], stock: false })); await refused(await post('/api/orders', cart()), 400, /sold out/);
  const up = (b, type) => fetch(base + '/api/admin/picture', { method: 'POST', headers: { 'Content-Type': type, cookie }, body: b });
  await refused(await up('<svg onload=alert(1)>', 'image/svg+xml'), 400);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), { art } = await good(await up(png, 'image/png'));
  assert.equal((await get(art)).headers.get('content-type'), 'image/png');
  const mine = { name: 'My Own', price: 4000, bikes: ['hunter'], shade: '#ff0000' }; await refused(await post('/api/admin/product', { ...mine, art: '/../x.png' }), 400);
  const { id: own } = await good(await post('/api/admin/product', { ...mine, art })); assert.equal((await good(await post('/api/orders', cart({ items: [{ id: own, bike: 'hunter', qty: 1 }] })))).total, 4100);
  await good(await post('/api/admin/product/delete', { id: own })); await refused(await post('/api/admin/product/delete', { id: 'arc-reactor' }), 400);
});
test('messages, mailing list, pages, exports and alerts', async () => {
  await good(await post('/api/messages', { name: 'A', contact: '01712345678', body: 'Hi' })); await good(await post('/api/subscribe', { email: 'a@example.com' }));
  const [m] = (await good(await get('/api/admin/messages'))).messages; await good(await post('/api/admin/message', { id: m.id, done: true })); assert.equal((await good(await get('/api/admin/summary'))).unread, 0);
  await good(await post('/api/admin/page', { id: 'returns', text: 'Bring it back.' })); assert.match(await (await get('/settings.js')).text(), /Bring it back/); await refused(await post('/api/admin/page', { id: 'credits', text: 'x' }), 404);
  await good(await post('/api/orders', cart({ name: '=1+1', items: [{ id: 'arc-reactor', bike: 'hunter', qty: 1 }] })));
  const csv = await (await get('/api/admin/orders.csv')).text(); assert.match(csv, /"'=1\+1"/); assert.match(csv, /01712345678/);
  assert.equal(Buffer.from(await (await get('/api/admin/backup')).arrayBuffer()).toString('latin1', 0, 15), 'SQLite format 3');
  await good(await post('/api/admin/telegram', { token: '123456:' + 'a'.repeat(30), chat: '42' })); await good(await post('/api/orders', cart({ items: [{ id: 'arc-reactor', bike: 'hunter', qty: 1 }] })));
  for (let i = 0; i < 20 && sent.length < 2; i++) await new Promise(r => setTimeout(r, 50));
  assert.equal(sent.length, 2); assert.match(sent[1].text, /New order MC/); assert.ok(!/Rider|0171/.test(sent[1].text));
});
test('prebooking from an ad', async () => {
  const pb = (over = {}) => post('/api/prebook', { name: 'Ad Rider', phone: '01812345678', bike: 'classic', design: 'night-wings', zone: 'outside', words: 'RIDER', source: { utm_source: 'facebook', utm_campaign: 'launch', fbclid: 'x', evil: '<b>' }, ...over });
  const a = await good(await pb()); assert.match(a.id, /^PB[A-Z0-9]{6}$/);
  const b = await good(await pb({ design: 'arc-reactor' })); assert.equal(b.id, a.id); assert.ok(b.again);
  await refused(await pb({ bike: 'scooter' }), 400, /bike/); await refused(await pb({ design: 'nope' }), 400, /design/); await refused(await pb({ phone: '99' }), 400, /mobile/); await refused(await pb({ name: ' ' }), 400, /name/);
  const l = await good(await get('/api/admin/prebookings')); const r = l.list.find(x => x.id === a.id);
  assert.equal(r.design, 'arc-reactor'); assert.deepEqual(r.source, { utm_source: 'facebook', utm_campaign: 'launch', facebook_click: true }); assert.ok(l.bySource.some(([k]) => k === 'launch'));
  await good(await post('/api/admin/prebooking', { id: a.id, status: 'contacted', note: 'called' })); await refused(await post('/api/admin/prebooking', { id: a.id, status: 'lost' }), 400);
  assert.equal((await good(await get('/api/admin/summary'))).prebook, 0);
  assert.match(await (await get('/api/admin/prebookings.csv')).text(), /Ad Rider.*01812345678.*Night Wings|Ad Rider.*01812345678.*Arc Reactor/s);
  for (let i = 0; i < 20 && !sent.some(m => /New prebooking/.test(m.text)); i++) await new Promise(r => setTimeout(r, 50));
  const m = sent.find(m => /New prebooking/.test(m.text)); assert.ok(m); assert.ok(!/Ad Rider|0181/.test(m.text));
  assert.match(await (await get('/prebook')).text(), /og:image" content="[^"]+share-prebook\.jpg/);
  await refused(await post('/api/admin/site', { ...site, pixel: 'abc' }), 400, /Pixel/);
  await good(await post('/api/admin/site', { ...site, pixel: '1234567890123456', prebookOpen: false }));
  assert.match((await get('/prebook')).headers.get('content-security-policy'), /connect\.facebook\.net/); await refused(await pb({ phone: '01912345678' }), 503, /closed/);
  await good(await post('/api/admin/site', site)); assert.ok(!/facebook/.test((await get('/prebook')).headers.get('content-security-policy')));
  await good(await post('/api/admin/prebooking/delete', { id: a.id }));
});
test('everything survives a restart, and sign-in slows down guessing', async () => {
  await stop(); await boot(); assert.ok(!/Temporary/.test(out)); await good(await get('/api/admin/summary'));
  assert.match(await (await get('/settings.js')).text(), /Bring it back/);
  await good(await post('/api/admin/logout', {})); await refused(await get('/api/admin/summary'), 401);
  for (let i = 0; i < 8; i++) await refused(await post('/api/admin/login', { password: 'guess' }), 401);
  await refused(await post('/api/admin/login', { password: PASS }), 429);
});
