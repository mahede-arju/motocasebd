// Everything behind the owner's sign-in. Runs only after server.js has checked the session.
import { readFile, writeFile, rm } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { SITE, BIKES, PRODUCTS, THEMES, FONTS, COLORS, applySettings, cleanCustom, isBuiltIn } from './public/catalog.js';
import { PAGE_IDS } from './public/pages.js';

export const STATUSES = ['new', 'confirmed', 'making', 'shipped', 'delivered', 'cancelled'];
export const PB_STATUSES = ['new', 'contacted', 'ordered', 'cancelled'];
const PER_PAGE = 30, MAX_PICTURE = 6e6;

export function adminApi({ store, Bad, text, phoneOf, json, body, notify, HEADERS }) {
  const { db, get, set, drop, auth } = store;
  const orderOf = id => { const o = db.prepare('SELECT * FROM orders WHERE id=?').get(String(id)); if (!o) throw new Bad('Order not found.', 404); return { ...o, items: JSON.parse(o.items), log: JSON.parse(o.log || '[]') }; };
  const whole = (v, name, max = 1000000) => { const n = Number(v); if (v === '' || v == null || !Number.isInteger(n) || n < 0 || n > max) throw new Bad(`${name} must be a whole number, 0 or more.`); return n; };
  const today = () => new Date().toISOString().slice(0, 10);
  const words = c => [c.line1, c.line2].filter(Boolean).join(' / ');

  function csv(res, name, rows) {
    // A leading quote stops spreadsheets from running text that looks like a formula. Phone numbers keep their first zero.
    const cell = v => { v = String(v ?? ''); if (/^01\d{9}$/.test(v)) return `"=""${v}"""`; if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
    res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="${name}-${today()}.csv"` });
    res.end('\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n'));
  }
  const ordersCsv = res => csv(res, 'orders', [
    ['Order', 'Placed', 'Status', 'Name', 'Phone', 'Address', 'Area', 'Covers', 'Subtotal', 'Discount', 'Delivery', 'Total', 'Courier', 'Tracking', 'Customer note', 'Private note'],
    ...db.prepare('SELECT * FROM orders ORDER BY created DESC').all().map(o => [o.id, new Date(Date.parse(o.created) + 6 * 36e5).toISOString().slice(0, 16).replace('T', ' '), o.status, o.name, o.phone, o.address, SITE.delivery[o.zone]?.label ?? o.zone,
      JSON.parse(o.items).map(i => `${i.qty} x ${i.name}, ${i.bikeName}${words(i.custom) ? `, text: ${words(i.custom)}` : ''}`).join('; '), o.subtotal, o.discount, o.delivery, o.total, o.courier, o.tracking, o.note, o.private_note])]);

  /* ---------- orders ---------- */
  function countAll() {
    const counts = Object.fromEntries(STATUSES.map(s => [s, 0]));
    for (const r of db.prepare('SELECT status, COUNT(*) n FROM orders GROUP BY status').all()) counts[r.status] = r.n;
    return counts;
  }
  function summary() {
    const months = db.prepare(`SELECT strftime('%Y-%m', created, '+6 hours') month, COUNT(*) orders, SUM(status='cancelled') cancelled, SUM(status='delivered') delivered,
      SUM(CASE WHEN status='delivered' THEN total ELSE 0 END) taka FROM orders GROUP BY month ORDER BY month DESC LIMIT 12`).all();
    const sold = {};
    for (const r of db.prepare("SELECT items FROM orders WHERE status<>'cancelled' AND created>?").all(new Date(Date.now() - 90 * 864e5).toISOString()))
      for (const i of JSON.parse(r.items)) (sold[`${i.id}|${i.bike}`] ??= { name: i.name, bike: BIKES[i.bike]?.name ?? i.bike, qty: 0 }).qty += i.qty;
    return { counts: countAll(), prebook: db.prepare("SELECT COUNT(*) n FROM prebookings WHERE status='new'").get().n, unread: db.prepare('SELECT COUNT(*) n FROM messages WHERE done=0').get().n, months, sold: Object.values(sold).sort((a, b) => b.qty - a.qty).slice(0, 10), password: auth.source() };
  }
  function list(q) {
    const where = [], args = [], status = q.get('status'), find = text(q.get('q'), 60);
    if (STATUSES.includes(status)) { where.push('status=?'); args.push(status); }
    if (find) { const like = `%${find.replace(/[\\%_]/g, '\\$&')}%`; where.push("(id LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' OR address LIKE ? ESCAPE '\\')"); args.push(like, like, like, like); }
    const w = where.length ? ' WHERE ' + where.join(' AND ') : '', total = db.prepare('SELECT COUNT(*) n FROM orders' + w).get(...args).n;
    const pages = Math.max(1, Math.ceil(total / PER_PAGE)), page = Math.min(pages, Math.max(1, parseInt(q.get('page')) || 1));
    const orders = db.prepare(`SELECT id,created,status,name,phone,zone,total,items FROM orders${w} ORDER BY created DESC LIMIT ? OFFSET ?`).all(...args, PER_PAGE, (page - 1) * PER_PAGE).map(o => ({ ...o, items: JSON.parse(o.items) }));
    return { orders, total, page, pages, counts: countAll() };
  }
  // Changes one order and writes down what changed.
  function edit(b) {
    const o = orderOf(b.id), was = { ...o }, did = [];
    const put = (key, value, label) => { if (value !== o[key]) { o[key] = value; did.push(label); } };
    if ('status' in b) { if (!STATUSES.includes(b.status)) throw new Bad('Unknown status.'); put('status', b.status, `Status changed from ${was.status} to ${b.status}`); }
    if ('courier' in b) put('courier', text(b.courier, 60), 'Courier changed');
    if ('tracking' in b) put('tracking', text(b.tracking, 80), 'Tracking number changed');
    if ('private_note' in b) put('private_note', text(b.private_note, 1000), 'Private note changed');
    if ('name' in b) { const v = text(b.name, 80); if (!v) throw new Bad('Enter a name.'); put('name', v, `Name changed from ${was.name}`); }
    if ('phone' in b) put('phone', phoneOf(b.phone), `Phone changed from ${was.phone}`);
    if ('address' in b) { const v = text(b.address, 400); if (v.length < 8) throw new Bad('Enter the full address.'); put('address', v, 'Address changed'); }
    if ('zone' in b && b.zone !== o.zone) {
      if (!Object.hasOwn(SITE.delivery, String(b.zone))) throw new Bad('Choose a delivery area.');
      o.delivery = SITE.delivery[b.zone].fee; o.total = o.subtotal - o.discount + o.delivery;
      put('zone', b.zone, `Delivery area changed, total is now ${o.total} taka`);
    }
    if ('item' in b) {
      const i = Number.isInteger(b.item) ? o.items[b.item] : null; if (!i) throw new Bad('That cover is not in this order.');
      const c = cleanCustom(b.custom);
      if (JSON.stringify(c) !== JSON.stringify(cleanCustom(i.custom))) { did.push(words(c) === words(i.custom) ? `${i.name} lettering style changed` : `${i.name} text changed from ${words(i.custom) || 'no text'} to ${words(c) || 'no text'}`); i.custom = c; }
    }
    if (did.length) {
      o.log.push(...did.map(what => ({ at: new Date().toISOString(), what }))); o.log = o.log.slice(-100);
      db.prepare('UPDATE orders SET status=?,courier=?,tracking=?,private_note=?,name=?,phone=?,address=?,zone=?,delivery=?,total=?,items=?,log=? WHERE id=?')
        .run(o.status, o.courier, o.tracking, o.private_note, o.name, o.phone, o.address, o.zone, o.delivery, o.total, JSON.stringify(o.items), JSON.stringify(o.log), o.id);
    }
    return o;
  }

  /* ---------- shop settings: checked here, then used by the server and sent to every visitor ---------- */
  const now = () => get('shop', {});
  const keep = next => { set('shop', next); applySettings(next); return next; };
  function saveSite(b) {
    const handle = v => text(v, 100).replace(/^(https?:\/\/)?(www\.)?(instagram|facebook|fb)\.com\//i, '').replace(/^@/, '').replace(/[/?].*$/, '');
    const phone = text(b.phone, 20) ? phoneOf(b.phone) : '', whatsapp = text(b.whatsapp, 25).replace(/\D/g, '').replace(/^0(?=1)/, '880'), email = text(b.email, 120);
    if (whatsapp && !/^\d{10,15}$/.test(whatsapp)) throw new Bad('Enter the WhatsApp number with its country code, like 8801712345678.');
    for (const k of ['instagram', 'facebook']) if (!/^[\w.-]*$/.test(handle(b[k]))) throw new Bad(`Enter only the user name for ${k === 'instagram' ? 'Instagram' : 'Facebook'}.`);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Bad('Enter a valid email address.');
    if (!Object.hasOwn(THEMES, String(b.theme))) throw new Bad('Choose a look.');
    const minQty = whole(b.minQty, 'Offer quantity', 20); if (minQty < 1) throw new Bad('Offer quantity must be 1 or more.');
    const pixel = text(b.pixel, 30).replace(/\s/g, '');
    if (pixel && !/^\d{8,20}$/.test(pixel)) throw new Bad('The Meta Pixel ID is a number, like 1234567890123456. Find it in Meta Events Manager.');
    const prebook = { open: b.prebookOpen !== false, offer: text(b.prebookOffer, 160), launch: text(b.prebookLaunch, 60) };
    return keep({ ...now(), site: { prebook, pixel, phone, whatsapp, email, instagram: handle(b.instagram), facebook: handle(b.facebook), address: text(b.address, 200), theme: b.theme, notice: text(b.notice, 120), open: b.open !== false, closedNote: text(b.closedNote, 200),
      offer: { minQty, amount: whole(b.offer, 'Offer amount') }, fees: { dhaka: whole(b.dhaka, 'Delivery fee'), outside: whole(b.outside, 'Delivery fee') } } });
  }
  const lists = () => Object.fromEntries(Object.entries(BIKES).map(([k, v]) => [k, [...v.designs]]));
  function saveProduct(b) {
    const old = PRODUCTS.find(x => x.id === b.id), name = text(b.name, 40);
    if (b.id && !old) throw new Bad('Design not found.', 404);
    const price = whole(b.price, 'Price'), was = b.was === '' || b.was == null ? 0 : whole(b.was, 'Old price');
    if (!name) throw new Bad('Enter a name.');
    if (price < 1) throw new Bad('Enter a price.');
    if (was && was <= price) throw new Bad('The old price must be higher than the price. Leave it empty if there is no discount.');
    const id = old?.id ?? `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design'}-${randomBytes(2).toString('hex')}`;
    const p = { name, price, was, stock: b.stock !== false, headline: text(b.headline, 60) || name, blurb: text(b.blurb, 240) };
    if (!old || !isBuiltIn(id)) {
      const art = b.art || old?.art;
      if (!/^\/uploads\/[a-f0-9]{16}\.(png|jpg|webp)$/.test(art || '')) throw new Bad('Add a picture of the design.');
      Object.assign(p, { art, shade: /^#[0-9a-f]{6}$/i.test(b.shade) ? b.shade : '#333333', text: { line1: '', color: Object.hasOwn(COLORS, String(b.color)) ? b.color : '#ffffff', font: Object.hasOwn(FONTS, String(b.font)) ? b.font : 'royal', place: 'sides' } });
    }
    const on = Array.isArray(b.bikes) ? b.bikes : [], bikes = lists();
    for (const k in bikes) {
      if (!on.includes(k)) bikes[k] = bikes[k].filter(x => x !== id); else if (!bikes[k].includes(id)) bikes[k].push(id);
      if (!bikes[k].length) throw new Bad(`${BIKES[k].name} needs at least one design. Add another one to it first.`);
    }
    const s = now(); return { id, settings: keep({ ...s, bikes, products: { ...s.products, [id]: p } }) };
  }
  async function removeProduct(b) {
    const s = now(), p = s.products?.[b.id]; if (!p || isBuiltIn(b.id)) throw new Bad('Only designs you added can be deleted. Untick every bike to hide this one.');
    const bikes = lists(); for (const k in bikes) { bikes[k] = bikes[k].filter(x => x !== b.id); if (!bikes[k].length) throw new Bad(`${BIKES[k].name} needs at least one design. Add another one to it first.`); }
    const products = { ...s.products }; delete products[b.id];
    return keep({ ...s, bikes, products }); // the picture stays, because old orders still show it
  }
  function saveOrderOf(b) { // the order designs appear in on one bike's pages
    const have = Object.hasOwn(BIKES, String(b.bike)) ? BIKES[b.bike].designs : null, d = b.designs;
    if (!have || !Array.isArray(d) || d.length !== have.length || !have.every(x => d.includes(x))) throw new Bad('The list of designs has changed. Refresh this page.');
    return keep({ ...now(), bikes: { ...lists(), [b.bike]: d } });
  }
  function savePage(b) {
    if (!PAGE_IDS.includes(b.id)) throw new Bad('Page not found.', 404);
    const s = now(), pages = { ...s.pages }, t = text(b.text, 12000); if (t) pages[b.id] = t; else delete pages[b.id];
    return keep({ ...s, pages });
  }
  async function picture(req) {
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > MAX_PICTURE) throw new Bad('The picture is larger than 6 MB. Save a smaller one.', 413); chunks.push(c); }
    const d = Buffer.concat(chunks), type = d.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'png' : d.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')) ? 'jpg' : d.toString('latin1', 0, 4) === 'RIFF' && d.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;
    if (!type) throw new Bad('Use a PNG, JPG or WebP picture.');
    const name = `${randomBytes(8).toString('hex')}.${type}`; await writeFile(path.join(store.uploads, name), d);
    return { art: `/uploads/${name}` };
  }

  /* ---------- prebookings ---------- */
  const pbOf = r => ({ ...r, source: JSON.parse(r.source || '{}') });
  const sourceName = s => s.utm_campaign || s.utm_source || (s.facebook_click ? 'facebook' : 'direct');
  function prebookings(q) {
    const where = [], args = [], status = q.get('status'), find = text(q.get('q'), 60);
    if (PB_STATUSES.includes(status)) { where.push('status=?'); args.push(status); }
    if (find) { const like = `%${find.replace(/[\\%_]/g, '\\$&')}%`; where.push("(id LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\')"); args.push(like, like, like); }
    const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
    const list = db.prepare(`SELECT * FROM prebookings${w} ORDER BY created DESC LIMIT 1000`).all(...args).map(pbOf);
    const all = db.prepare('SELECT status, bike, design, source FROM prebookings').all().map(pbOf), tally = f => Object.entries(all.reduce((m, r) => (m[f(r)] = (m[f(r)] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
    return { list, statuses: PB_STATUSES, counts: Object.fromEntries(PB_STATUSES.map(s => [s, all.filter(r => r.status === s).length])), total: all.length,
      byBike: tally(r => BIKES[r.bike]?.name ?? r.bike), byDesign: tally(r => PRODUCTS.find(p => p.id === r.design)?.name || 'Not chosen yet'), bySource: tally(r => sourceName(r.source)) };
  }
  function editPrebook(b) {
    const r = db.prepare('SELECT * FROM prebookings WHERE id=?').get(String(b.id)); if (!r) throw new Bad('Prebooking not found.', 404);
    const status = 'status' in b ? String(b.status) : r.status; if (!PB_STATUSES.includes(status)) throw new Bad('Unknown status.');
    const note = 'note' in b ? text(b.note, 500) : r.note;
    db.prepare('UPDATE prebookings SET status=?, note=? WHERE id=?').run(status, note, r.id); return pbOf({ ...r, status, note });
  }
  const prebookCsv = res => csv(res, 'prebookings', [['Prebooking', 'Date', 'Status', 'Name', 'Phone', 'Area', 'Bike', 'Design', 'Text', 'Came from', 'Campaign', 'Note'],
    ...db.prepare('SELECT * FROM prebookings ORDER BY created DESC').all().map(pbOf).map(r => [r.id, r.created.slice(0, 10), r.status, r.name, r.phone, SITE.delivery[r.zone]?.label ?? '', BIKES[r.bike]?.name ?? r.bike, PRODUCTS.find(p => p.id === r.design)?.name ?? '', r.words, r.source.utm_source || (r.source.facebook_click ? 'facebook' : ''), r.source.utm_campaign || '', r.note])]);

  return async function (req, res, url, token) {
    const route = `${req.method} ${url.pathname.slice('/api/admin/'.length)}`, ok = (v = { ok: true }) => json(res, 200, v);
    switch (route) {
      case 'GET summary': return ok(summary());
      case 'GET orders': return ok(list(url.searchParams));
      case 'GET order': return ok({ order: orderOf(url.searchParams.get('id')) });
      case 'GET messages': return ok({ messages: db.prepare('SELECT * FROM messages ORDER BY done, id DESC LIMIT 300').all() });
      case 'GET subscribers': return ok({ subscribers: db.prepare('SELECT * FROM subscribers ORDER BY created DESC').all() });
      case 'GET settings': return ok({ settings: now(), telegram: !!get('telegram'), password: auth.source() });
      case 'GET orders.csv': return ordersCsv(res);
      case 'GET prebookings': return ok(prebookings(url.searchParams));
      case 'GET prebookings.csv': return prebookCsv(res);
      case 'GET subscribers.csv': return csv(res, 'mailing-list', [['Email', 'Joined'], ...db.prepare('SELECT * FROM subscribers ORDER BY created').all().map(s => [s.email, s.created.slice(0, 10)])]);
      case 'GET backup': {
        const file = store.snapshot(); let data; try { data = await readFile(file); } finally { await rm(file, { force: true }); }
        res.writeHead(200, { ...HEADERS, 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store', 'Content-Disposition': `attachment; filename="motocasebd-${today()}.db"` }); return res.end(data);
      }
      case 'POST picture': if (!/^image\//.test(req.headers['content-type'] || '')) throw new Bad('Use a PNG, JPG or WebP picture.', 415); return ok(await picture(req));
    }
    if (req.method !== 'POST') throw new Bad('Not found.', 404);
    const b = await body(req, 60000);
    switch (route) {
      case 'POST order': return ok({ order: edit(b) });
      case 'POST prebooking': return ok({ prebooking: editPrebook(b) });
      case 'POST prebooking/delete': if (!db.prepare('DELETE FROM prebookings WHERE id=?').run(String(b.id)).changes) throw new Bad('Prebooking not found.', 404); return ok();
      case 'POST order/delete': {
        const o = orderOf(b.id); if (!['delivered', 'cancelled'].includes(o.status)) throw new Bad('Only delivered or cancelled orders can be deleted.');
        db.prepare('DELETE FROM orders WHERE id=?').run(o.id); return ok();
      }
      case 'POST message': {
        const r = b.remove ? db.prepare('DELETE FROM messages WHERE id=?').run(Number(b.id)) : db.prepare('UPDATE messages SET done=? WHERE id=?').run(b.done ? 1 : 0, Number(b.id));
        if (!r.changes) throw new Bad('Message not found.', 404); return ok();
      }
      case 'POST subscriber/delete': db.prepare('DELETE FROM subscribers WHERE email=?').run(String(b.email)); return ok();
      case 'POST site': return ok({ settings: saveSite(b) });
      case 'POST product': return ok(saveProduct(b));
      case 'POST product/delete': return ok({ settings: await removeProduct(b) });
      case 'POST designs': return ok({ settings: saveOrderOf(b) });
      case 'POST page': return ok({ settings: savePage(b) });
      case 'POST telegram': {
        if (b.off) { drop('telegram'); return ok(); }
        const t = { token: text(b.token, 100), chat: text(b.chat, 40) };
        if (!/^\d+:[\w-]{20,}$/.test(t.token) || !/^-?\d+$/.test(t.chat)) throw new Bad('Check the bot token and the chat ID.');
        if (!await notify('MotocaseBD: order alerts are on.', t)) throw new Bad('Telegram did not accept that. Send your bot a message first, then check the token and chat ID.');
        set('telegram', t); return ok();
      }
      case 'POST password': {
        if (auth.source() === 'server') throw new Bad('The password is set on the server (ADMIN_PASSWORD), so it has to be changed there.');
        if (!auth.check(b.current)) throw new Bad('The current password is not right.');
        if (String(b.next ?? '').length < 10) throw new Bad('Use at least 10 characters.');
        if (String(b.next).length > 200) throw new Bad('Use 200 characters or fewer.');
        auth.change(String(b.next)); return ok();
      }
      case 'POST logout': auth.end(token); return ok();
    }
    throw new Bad('Not found.', 404);
  };
}
