import { SITE, BIKES, PRODUCTS, FONTS, COLORS, PLACES, LIMITS, THEMES, applySettings, cleanCustom, findProduct, isBuiltIn, pictures } from './catalog.js';
import { cover, esc } from './art.js';
import { PAGE_IDS, pageOf } from './pages.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = $('#a'), side = $('#side');
const tk = n => '৳' + Number(n).toLocaleString('en-IN');
const when = d => new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const NEXT = { new: 'confirmed', confirmed: 'making', making: 'shipped', shipped: 'delivered' };
const STATUS = { new: 'New', confirmed: 'Confirmed', making: 'Making', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };
const chip = s => `<span class="st ${esc(s)}">${STATUS[s] ?? esc(s)}</span>`;
const words = c => [c.line1, c.line2].map(s => (s || '').trim()).filter(Boolean).join(' / ');
let info = {}; // result of /summary

/* ---------- talking to the server ---------- */
class SignedOut extends Error {}
async function call(path, data, raw) {
  let r;
  try { r = await fetch('/api/admin/' + path, data === undefined ? {} : { method: 'POST', headers: { 'Content-Type': raw ? data.type : 'application/json' }, body: raw ? data : JSON.stringify(data) }); }
  catch { throw new Error('No connection to the shop. Is it still running?'); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'login') { signIn(); throw new SignedOut('Your sign-in has ended. Sign in again.'); }
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
  return j;
}
let timer;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 3500); }
// Runs a job for a button or form, shows its error, and blocks double clicks.
async function run(btn, job, err) {
  if (btn) btn.disabled = true; if (err) err.textContent = '';
  try { return await job(); } catch (e) { if (!(e instanceof SignedOut)) { if (err) err.textContent = e.message; else toast(e.message); } } finally { if (btn) btn.disabled = false; }
}
function onForm(sel, job) { const f = $(sel); f.addEventListener('submit', e => { e.preventDefault(); run(e.submitter ?? $('[type=submit]', f), () => job(Object.fromEntries(new FormData(f)), f), $('.err', f)); }); return f; }
const save = (label = 'Save', more = '') => `<div class="save"><button class="btn" type="submit">${label}</button>${more}</div><p class="err" role="alert"></p>`;
const field = (label, name, value = '', attrs = '', hint = '') => `<label class="f"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const area = (label, name, value = '', rows = 3, hint = '') => `<label class="f"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><textarea name="${name}" rows="${rows}">${esc(value)}</textarea></label>`;
const pick = (label, name, options, value) => `<label class="f"><span>${label}</span><select name="${name}">${Object.entries(options).map(([k, v]) => `<option value="${esc(k)}" ${k === String(value) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
const names = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.label ?? v]));
const settle = s => { applySettings(s); document.documentElement.dataset.theme = SITE.theme; };

/* ---------- 3D pictures ---------- */
let engine;
function shoot(canvas, o, view) {
  engine ??= import('./cover3d.js');
  return engine.then(e => e.still(canvas, { ...o, turn: e.VIEWS[view] }, 480, 600)).catch(() => { const t = document.createElement('div'); t.innerHTML = cover(o.design, o.custom, '', o.bike); canvas.replaceWith(t.firstElementChild); });
}
const thumb = (id, bike) => pictures.has(id) ? `<canvas class="cover" data-thumb="${esc(id)}" data-bike="${bike}"></canvas>` : `<img class="cover" src="/img/covers/${bike}-${esc(id)}.webp" alt="" width="64" height="80" loading="lazy">`;
const drawThumbs = () => $$('[data-thumb]').forEach(c => shoot(c, { design: c.dataset.thumb, custom: findProduct(c.dataset.thumb)?.text, bike: c.dataset.bike }, 'angle'));

/* ---------- sign in ---------- */
function signIn() {
  document.body.classList.remove('in'); side.hidden = true;
  el.innerHTML = `<div class="signlogo"><img class="on-dark" src="/img/logo-light.webp" alt="MotocaseBD" width="720" height="182"><img class="on-light" src="/img/logo.webp" alt="MotocaseBD" width="720" height="182"></div><h1>Admin</h1><form id="in"><label class="f"><span>Password</span><input type="password" name="password" required autocomplete="current-password" autofocus></label>${save('Sign in')}</form>
    <p class="muted">The first time, the password is shown in the window the shop runs in.</p>`;
  onForm('#in', async d => { await call('login', d); await start(); });
  $('#in input').focus();
}

/* ---------- overview ---------- */
async function overview() {
  await refresh();
  const c = info.counts, tips = [
    info.password === 'temporary' && 'You are using a temporary password that changes every time the shop starts. <a href="#account">Choose your own</a>.',
    !SITE.phone && !SITE.whatsapp && 'Customers cannot see a phone number or WhatsApp. <a href="#shop">Add your contact details</a>.',
    !SITE.open && 'Orders are paused. <a href="#shop">Open the shop again</a>.',
  ].filter(Boolean);
  el.innerHTML = `<div class="head"><h1>Overview</h1></div>${tips.map(t => `<p class="note">${t}</p>`).join('')}
    <h2>Orders to work on</h2><div class="todo">${[['new', 'to confirm by phone'], ['confirmed', 'to make'], ['making', 'to ship'], ['shipped', 'on the way']].map(([s, t]) => `<a href="#orders?status=${s}"><strong>${c[s]}</strong>${t}</a>`).join('')}<a href="#prebook?status=new"><strong>${info.prebook}</strong>${info.prebook === 1 ? 'prebooking' : 'prebookings'} to call</a><a href="#messages"><strong>${info.unread}</strong>${info.unread === 1 ? 'message' : 'messages'} to answer</a></div>
    <div class="split"><div><h2>By month</h2>${info.months.length ? `<div class="scroll"><table><tr><th>Month</th><th class="num">Orders</th><th class="num">Delivered</th><th class="num">Cancelled</th><th class="num">Money from delivered orders</th></tr>${info.months.map(m => `<tr><td>${new Date(m.month + '-15').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</td><td class="num">${m.orders}</td><td class="num">${m.delivered}</td><td class="num">${m.cancelled}</td><td class="num">${tk(m.taka)}</td></tr>`).join('')}</table></div>` : '<p class="muted">No orders yet. They show up here as soon as a customer places one.</p>'}</div>
    <div><h2>Most ordered, last 90 days</h2>${info.sold.length ? `<table>${info.sold.map(s => `<tr><td>${esc(s.name)}<br><span class="muted">${esc(s.bike)}</span></td><td class="num">${s.qty}</td></tr>`).join('')}</table>` : '<p class="muted">Nothing sold yet.</p>'}</div></div>`;
}

/* ---------- orders ---------- */
async function orders(q) {
  const status = q.get('status') || '', find = q.get('q') || '', link = o => '#orders?' + new URLSearchParams(Object.entries({ status, q: find, ...o }).filter(([, v]) => v));
  const d = await call('orders?' + new URLSearchParams({ status, q: find, page: q.get('page') || 1 }));
  el.innerHTML = `<div class="head"><h1>Orders</h1><div><a class="btn line" href="/api/admin/orders.csv">Download for Excel</a></div></div>
    <nav class="filters" aria-label="Status"><a href="${link({ status: '' })}" ${status ? '' : 'aria-current="true"'}>All</a>${Object.entries(STATUS).map(([k, v]) => `<a href="${link({ status: k })}" ${k === status ? 'aria-current="true"' : ''}>${v} ${d.counts[k]}</a>`).join('')}</nav>
    <form class="find" id="find"><input type="search" name="q" value="${esc(find)}" aria-label="Search orders" placeholder="Order number, name, phone or address"><button class="btn line">Search</button></form>
    ${d.orders.length ? `<div class="scroll"><table><tr><th>Order</th><th>Placed</th><th>Customer</th><th>Covers</th><th class="num">Total</th><th>Status</th></tr>${d.orders.map(o => `<tr><td><a href="#order/${esc(o.id)}">${esc(o.id)}</a></td><td>${when(o.created)}</td><td>${esc(o.name)}<br><span class="muted">${esc(o.phone)}</span></td>
      <td>${o.items.map(i => `${i.qty} × ${esc(i.name)}<br><span class="muted">${esc(BIKES[i.bike]?.name ?? i.bikeName)}${words(i.custom) ? `, “${esc(words(i.custom))}”` : ''}</span>`).join('<br>')}</td><td class="num">${tk(o.total)}</td><td>${chip(o.status)}</td></tr>`).join('')}</table></div>` : `<p class="muted">${find || status ? 'No orders match.' : 'No orders yet.'}</p>`}
    ${d.pages > 1 ? `<div class="save">${d.page > 1 ? `<a class="btn line" href="${link({ page: d.page - 1 })}">Newer</a>` : ''}<span>Page ${d.page} of ${d.pages}</span>${d.page < d.pages ? `<a class="btn line" href="${link({ page: d.page + 1 })}">Older</a>` : ''}</div>` : ''}`;
  $('#find').addEventListener('submit', e => { e.preventDefault(); location.hash = link({ q: e.target.q.value.trim(), page: '' }); });
}

const textForm = (c, n) => `<details class="noprint"><summary>Change the text</summary><form data-item="${n}" class="tf"><div class="row">
  ${field('Line one', 'line1', c.line1, `maxlength="${LIMITS.line1}"`)}${field('Line two', 'line2', c.line2, `maxlength="${LIMITS.line2}"`)}</div><div class="row">
  ${pick('Lettering', 'font', names(FONTS), c.font)}${pick('Colour', 'color', COLORS, c.color)}${pick('Position', 'place', names(PLACES), c.place)}${field('Size %', 'size', c.size, 'type="number" min="50" max="100"')}${field('Tilt °', 'tilt', c.tilt, 'type="number" min="-20" max="20"')}</div>${save('Save text')}</form></details>`;

async function order(id) {
  let { order: o } = await call('order?id=' + encodeURIComponent(id));
  const change = async b => { ({ order: o } = await call('order', { id: o.id, ...b })); draw(); refresh(); toast('Saved.'); };
  function draw() {
    const hello = `Hello ${o.name}, this is MotocaseBD about your order ${o.id} (${o.items.map(i => `${i.qty} × ${i.name} for ${BIKES[i.bike]?.name ?? i.bike}, ${words(i.custom) ? `text: ${words(i.custom)}` : 'no text'}`).join('; ')}). Total ${o.total} taka, cash on delivery. Is this correct?`;
    el.innerHTML = `<div class="head"><div><h1>${esc(o.id)}</h1>${chip(o.status)}</div><div class="noprint">${NEXT[o.status] ? `<button class="btn" data-to="${NEXT[o.status]}">Mark as ${STATUS[NEXT[o.status]].toLowerCase()}</button>` : ''}<button class="btn line" id="print">Print</button></div></div>
      <p class="muted">Placed ${when(o.created)}. <span class="only-print">Status: ${STATUS[o.status]}</span></p>
      <div class="split"><div>${o.items.map((i, n) => { const c = cleanCustom(i.custom); return `<section class="job"><h2>${esc(i.name)} × ${i.qty}</h2><div class="shots">${['angle', 'top', 'left', 'right'].map(v => `<figure><canvas class="cover" data-shot="${n},${v}"></canvas>${v[0].toUpperCase() + v.slice(1)}</figure>`).join('')}</div>
        <dl><dt>Bike</dt><dd>${esc(i.bikeName)}</dd><dt>Line one</dt><dd>${esc(c.line1) || 'none'}</dd><dt>Line two</dt><dd>${esc(c.line2) || 'none'}</dd>${words(c) ? `<dt>Lettering</dt><dd>${FONTS[c.font].label}, ${COLORS[c.color]}</dd><dt>Position</dt><dd>${PLACES[c.place].label}, size ${c.size}%, tilt ${c.tilt}°</dd>` : ''}<dt>Price</dt><dd>${tk(i.price)}</dd></dl>${textForm(c, n)}</section>`; }).join('')}</div>
      <div><h2>Customer</h2><p><b>${esc(o.name)}</b><br>${esc(o.phone)}</p><p class="addr">${esc(o.address)}</p><p>${esc(SITE.delivery[o.zone]?.label ?? o.zone)}</p>${o.note ? `<p class="note">Customer note: ${esc(o.note)}</p>` : ''}
        <div class="save noprint"><a class="btn line" href="tel:${esc(o.phone)}">Call</a><a class="btn line" target="_blank" rel="noopener" href="https://wa.me/88${esc(o.phone)}?text=${encodeURIComponent(hello)}">WhatsApp</a><button class="btn line" id="copy">Copy address</button></div>
        <details class="noprint"><summary>Change customer details</summary><form id="who">${field('Name', 'name', o.name, 'maxlength="80" required')}${field('Phone', 'phone', o.phone, 'type="tel" required')}${area('Address', 'address', o.address)}${pick('Delivery area', 'zone', names(SITE.delivery), o.zone)}${save('Save details')}</form></details>
        <h2>To collect</h2><dl class="sum"><dt>Covers</dt><dd>${tk(o.subtotal)}</dd>${o.discount ? `<dt>Offer</dt><dd>−${tk(o.discount)}</dd>` : ''}<dt>Delivery</dt><dd>${tk(o.delivery)}</dd><dt class="t">Total</dt><dd class="t">${tk(o.total)}</dd></dl>
        <form id="ship" class="noprint"><h2>Progress</h2>${pick('Status', 'status', STATUS, o.status)}${field('Courier', 'courier', o.courier, 'maxlength="60" list="cour"', 'The customer sees this')}<datalist id="cour"><option>Pathao<option>Steadfast<option>RedX<option>Sundarban<option>SA Paribahan</datalist>${field('Tracking number', 'tracking', o.tracking, 'maxlength="80"', 'The customer sees this')}${area('Private note', 'private_note', o.private_note, 3, 'Only you see this')}${save()}</form>
        <div class="noprint"><h2>History</h2><ul class="log">${[...o.log].reverse().map(l => `<li>${esc(l.what)}<small>${when(l.at)}</small></li>`).join('')}<li>Order placed<small>${when(o.created)}</small></li></ul>
        ${['delivered', 'cancelled'].includes(o.status) ? '<div class="save"><button class="btn bad" id="del">Delete order</button></div>' : ''}</div></div></div>`;
    for (const i of o.items) if (i.art && !pictures.has(i.id)) pictures.set(i.id, { art: i.art, shade: i.shade });
    for (const c of $$('[data-shot]')) { const [n, v] = c.dataset.shot.split(','), i = o.items[n]; shoot(c, { design: i.id, custom: i.custom, bike: i.bike }, v); }
    $('[data-to]')?.addEventListener('click', e => run(e.target, () => change({ status: e.target.dataset.to })));
    $('#print').onclick = () => print();
    $('#copy').onclick = e => run(e.target, async () => { await navigator.clipboard.writeText(`${o.name}\n${o.phone}\n${o.address}\n${SITE.delivery[o.zone]?.label ?? o.zone}\nCollect ${o.total} taka\nOrder ${o.id}`); toast('Copied.'); });
    onForm('#who', change); onForm('#ship', change);
    for (const f of $$('.tf')) f.addEventListener('submit', e => { e.preventDefault(); run($('[type=submit]', f), () => change({ item: +f.dataset.item, custom: Object.fromEntries(new FormData(f)) }), $('.err', f)); });
    $('#del')?.addEventListener('click', e => { if (confirm(`Delete order ${o.id} for good? This cannot be undone.`)) run(e.target, async () => { await call('order/delete', { id: o.id }); location.hash = '#orders'; toast('Order deleted.'); }); });
  }
  draw();
}

/* ---------- designs ---------- */
function designs(q) {
  const bike = Object.hasOwn(BIKES, q.get('bike') ?? '') ? q.get('bike') : 'hunter', off = PRODUCTS.filter(p => !Object.values(BIKES).some(b => b.designs.includes(p.id)));
  const row = (p, n, len) => `<div class="prod">${thumb(p.id, bike)}<div><h2><a href="#design/${esc(p.id)}">${esc(p.name)}</a></h2><span class="muted">${tk(p.price)}${p.was ? `, was ${tk(p.was)}` : ''}</span></div>${p.stock ? '<span></span>' : '<span class="st">Sold out</span>'}
    ${n === undefined ? '' : `<div class="mv"><button data-mv="${n},-1" aria-label="Move ${esc(p.name)} up" ${n ? '' : 'disabled'}>↑</button><button data-mv="${n},1" aria-label="Move ${esc(p.name)} down" ${n < len - 1 ? '' : 'disabled'}>↓</button></div>`}</div>`;
  const list = BIKES[bike].designs;
  el.innerHTML = `<div class="head"><h1>Designs</h1><div><a class="btn" href="#design/new">Add a design</a></div></div>
    <nav class="filters" aria-label="Bike">${Object.entries(BIKES).map(([k, b]) => `<a href="#designs?bike=${k}" ${k === bike ? 'aria-current="true"' : ''}>${b.name}</a>`).join('')}</nav>
    <p class="muted">The first design is the main one on the ${BIKES[bike].name} page.</p><div class="prods">${list.map((id, n) => row(findProduct(id), n, list.length)).join('')}</div>
    ${off.length ? `<h2>Not on sale for any bike</h2><div class="prods">${off.map(p => row(p)).join('')}</div>` : ''}`;
  drawThumbs();
  for (const b of $$('[data-mv]')) b.onclick = () => run(b, async () => { const [n, d] = b.dataset.mv.split(',').map(Number), l = [...list]; [l[n], l[n + d]] = [l[n + d], l[n]]; settle((await call('designs', { bike, designs: l })).settings); designs(q); $(`[data-mv="${n + d},${d}"]`)?.focus(); });
}

function design(id) {
  const fresh = id === 'new', p = fresh ? { name: '', price: '', was: '', stock: true, headline: '', blurb: '', shade: '#333333', text: { color: '#ffffff', font: 'royal' } } : findProduct(id), own = fresh || !isBuiltIn(id);
  if (!p) throw new Error('That design does not exist any more.');
  const on = k => fresh || BIKES[k].designs.includes(id); let art = p.art;
  el.innerHTML = `<div class="head"><h1>${fresh ? 'Add a design' : esc(p.name)}</h1></div><div class="split"><form id="de">
    ${field('Name', 'name', p.name, 'maxlength="40" required')}<div class="row">${field('Price in taka', 'price', p.price, 'type="number" min="1" required')}${field('Old price', 'was', p.was || '', 'type="number" min="0"', 'Optional, shown crossed out')}</div>
    ${field('Headline', 'headline', p.headline, 'maxlength="60"', 'Big text on the bike page')}${area('Description', 'blurb', p.blurb, 3, 'Up to 240 characters')}
    ${own ? `<label class="f"><span>Picture<small>PNG, JPG or WebP, up to 6 MB</small></span><input type="file" name="file" accept="image/png,image/jpeg,image/webp" ${fresh ? 'required' : ''}></label>
    <p class="muted">Use flat artwork without shine, cap or shadow, because the 3D tank adds its own. Best size is 1800 × 1680 pixels, which covers the sides too: handlebars at the top, seat at the bottom, middle of the fuel cap 525 pixels from the top. Narrower pictures are centred and the side colour fills the rest.</p>
    <div class="row">${field('Side colour', 'shade', p.shade, 'type="color"', '')}${pick('Lettering to start with', 'font', names(FONTS), p.text.font)}${pick('Text colour to start with', 'color', COLORS, p.text.color)}</div>` : ''}
    <fieldset class="set"><legend>On sale for</legend>${Object.entries(BIKES).map(([k, b]) => `<label class="tick"><input type="checkbox" name="bike" value="${k}" ${on(k) ? 'checked' : ''}>${b.name}</label>`).join('')}</fieldset>
    <label class="tick"><input type="checkbox" name="stock" ${p.stock ? 'checked' : ''}>In stock</label>
    ${save(fresh ? 'Add design' : 'Save', `<a class="btn line" href="#designs">Back</a>${own && !fresh ? '<button type="button" class="btn bad" id="del">Delete</button>' : ''}`)}</form>
    <div class="preview"><canvas class="cover" id="pre"></canvas>${pick('Preview on', 'pb', names(Object.fromEntries(Object.entries(BIKES).map(([k, b]) => [k, b.name]))), 'hunter')}</div></div>`;
  const f = $('#de'), pre = () => {
    if (own) { if (!art) return; pictures.set('preview', { art, shade: f.shade.value }); }
    return shoot($('#pre'), { design: own ? 'preview' : id, custom: null, bike: $('[name=pb]').value }, 'angle');
  };
  let local;
  f.file?.addEventListener('change', () => { const x = f.file.files[0]; if (local) URL.revokeObjectURL(local); art = x ? (local = URL.createObjectURL(x)) : p.art; pre(); });
  f.shade?.addEventListener('input', pre); $('[name=pb]').addEventListener('change', pre); pre();
  onForm('#de', async d => {
    const x = f.file?.files[0], up = x ? (await call('picture', x, true)).art : p.art; delete d.file;
    const r = await call('product', { ...d, id: fresh ? '' : id, art: up, stock: f.stock.checked, bikes: $$('[name=bike]:checked', f).map(b => b.value) });
    settle(r.settings); toast(fresh ? 'Design added.' : 'Saved. The shop shows it now.'); location.hash = '#designs';
  });
  $('#del')?.addEventListener('click', e => { if (confirm(`Delete ${p.name}? Old orders keep their picture.`)) run(e.target, async () => { settle((await call('product/delete', { id })).settings); location.hash = '#designs'; toast('Design deleted.'); }, $('.err', f)); });
}

/* ---------- prebookings from ads ---------- */
const PBS = { new: 'New', contacted: 'Contacted', ordered: 'Ordered', cancelled: 'Cancelled' };
async function prebooks(q) {
  const status = q.get('status') || '', find = q.get('q') || '', link = o => '#prebook?' + new URLSearchParams(Object.entries({ status, q: find, ...o }).filter(([, v]) => v));
  const d = await call('prebookings?' + new URLSearchParams({ status, q: find })), name = id => PRODUCTS.find(p => p.id === id)?.name;
  const tally = (title, rows) => `<div><h2>${title}</h2>${rows.length ? `<table>${rows.slice(0, 8).map(([k, n]) => `<tr><td>${esc(k)}</td><td class="num">${n}</td></tr>`).join('')}</table>` : '<p class="muted">None yet.</p>'}</div>`;
  const hello = r => `Hello ${r.name}, this is MotocaseBD about your prebooking ${r.id} for the ${BIKES[r.bike]?.name ?? ''}${r.design ? ` (${name(r.design) ?? r.design})` : ''}.`;
  el.innerHTML = `<div class="head"><h1>Prebookings</h1><div>${d.total ? '<a class="btn line" href="/api/admin/prebookings.csv">Download for Excel</a>' : ''}<a class="btn line" href="/prebook" target="_blank">See the page</a></div></div>
    ${SITE.prebook?.open === false ? '<p class="note">Prebooking is closed. Open it under <a href="#shop">Shop settings</a>.</p>' : ''}
    <details class="maker"${d.total ? '' : ' open'}><summary>Make a link for an ad</summary><form id="mk"><div class="row">
      ${pick('Bike', 'bike', { '': 'Customer chooses', ...Object.fromEntries(Object.entries(BIKES).map(([k, b]) => [k, b.name])) }, '')}
      ${pick('Design', 'design', { '': 'Customer chooses', ...Object.fromEntries(PRODUCTS.map(p => [p.id, p.name])) }, '')}
      ${pick('Where the ad runs', 'src', { facebook: 'Facebook', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', whatsapp: 'WhatsApp', other: 'Other' }, 'facebook')}
      ${field('Campaign name', 'camp', 'launch', 'maxlength="40"', 'Shows in the list, so you can compare ads')}</div>
      <label class="f"><span>Link to put in the ad</span><input id="mkurl" readonly></label><div class="save"><button type="button" class="btn line" id="mkcopy">Copy link</button></div>
      <p class="muted">Use your real web address once the shop is online. The link opens the prebooking page with the bike and design already chosen, and records which ad brought each person.</p></form></details>
    <div class="todo">${Object.entries(PBS).map(([k, v]) => `<a href="${link({ status: k })}"><strong>${d.counts[k]}</strong>${v.toLowerCase()}</a>`).join('')}</div>
    <div class="split">${tally('Bikes', d.byBike)}${tally('Came from', d.bySource)}</div>${tally('Designs', d.byDesign)}
    <h2>List</h2><nav class="filters" aria-label="Status"><a href="${link({ status: '' })}" ${status ? '' : 'aria-current="true"'}>All ${d.total}</a>${Object.entries(PBS).map(([k, v]) => `<a href="${link({ status: k })}" ${k === status ? 'aria-current="true"' : ''}>${v} ${d.counts[k]}</a>`).join('')}</nav>
    <form class="find" id="pfind"><input type="search" name="q" value="${esc(find)}" aria-label="Search prebookings" placeholder="Number, name or phone"><button class="btn line">Search</button></form>
    ${d.list.length ? `<div class="scroll"><table><tr><th>Prebooking</th><th>Customer</th><th>Cover</th><th>Came from</th><th>Status and note</th><th></th></tr>${d.list.map(r => `<tr data-id="${esc(r.id)}"><td><b>${esc(r.id)}</b><br><span class="muted">${when(r.created)}</span></td>
      <td>${esc(r.name)}<br><span class="muted">${esc(r.phone)}${r.zone ? `, ${esc(SITE.delivery[r.zone]?.label ?? r.zone)}` : ''}</span></td>
      <td>${esc(BIKES[r.bike]?.name ?? r.bike)}<br><span class="muted">${esc(name(r.design) ?? 'Design not chosen')}${r.words ? `, “${esc(r.words)}”` : ''}</span></td>
      <td>${esc(r.source.utm_source || (r.source.facebook_click ? 'facebook' : 'direct'))}${r.source.utm_campaign ? `<br><span class="muted">${esc(r.source.utm_campaign)}</span>` : ''}</td>
      <td><select data-s aria-label="Status of ${esc(r.id)}">${Object.entries(PBS).map(([k, v]) => `<option value="${k}" ${k === r.status ? 'selected' : ''}>${v}</option>`).join('')}</select><input data-n value="${esc(r.note)}" maxlength="500" placeholder="Note" aria-label="Note for ${esc(r.id)}"></td>
      <td class="acts"><a class="btn line" target="_blank" rel="noopener" href="https://wa.me/88${esc(r.phone)}?text=${encodeURIComponent(hello(r))}">WhatsApp</a><a class="btn line" href="tel:${esc(r.phone)}">Call</a><button class="lnk" data-del>Delete</button></td></tr>`).join('')}</table></div>`
      : `<p class="muted">${find || status ? 'No prebookings match.' : 'No prebookings yet. Share the link from your ads and they show up here.'}</p>`}`;
  const mk = $('#mk'), upd = () => { const v = Object.fromEntries(new FormData(mk)), u = new URL('/prebook', location.origin);
    for (const [k, x] of [['bike', v.bike], ['design', v.design], ['utm_source', v.src], ['utm_medium', 'paid'], ['utm_campaign', v.camp.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')]]) if (x) u.searchParams.set(k, x);
    $('#mkurl').value = u.href; };
  mk.addEventListener('input', upd); upd();
  $('#mkcopy').onclick = e => run(e.target, async () => { await navigator.clipboard.writeText($('#mkurl').value); toast('Link copied.'); });
  $('#pfind').addEventListener('submit', e => { e.preventDefault(); location.hash = link({ q: e.target.q.value.trim() }); });
  for (const tr of $$('tr[data-id]')) {
    const id = tr.dataset.id, save = b => run(null, async () => { await call('prebooking', { id, ...b }); toast('Saved.'); refresh(); });
    $('[data-s]', tr).onchange = e => save({ status: e.target.value }); $('[data-n]', tr).onchange = e => save({ note: e.target.value });
    $('[data-del]', tr).onclick = e => { if (confirm(`Delete prebooking ${id}?`)) run(e.target, async () => { await call('prebooking/delete', { id }); prebooks(q); refresh(); }); };
  }
}

/* ---------- messages and mailing list ---------- */
async function messages() {
  const { messages: l } = await call('messages'), reply = c => { const n = c.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, ''); return /^01\d{9}$/.test(n) ? `<a class="btn line" target="_blank" rel="noopener" href="https://wa.me/88${n}">WhatsApp</a><a class="btn line" href="tel:${n}">Call</a>` : /^[^\s@]+@[^\s@]+$/.test(c) ? `<a class="btn line" href="mailto:${esc(c)}">Email</a>` : ''; };
  el.innerHTML = `<div class="head"><h1>Messages</h1></div>${l.map(m => `<article class="msg ${m.done ? 'done' : ''}" data-id="${m.id}"><b>${esc(m.name)}</b>, ${esc(m.contact)} <span class="muted">${when(m.created)}</span><p>${esc(m.body)}</p><div class="save">${reply(m.contact)}<button class="btn line" data-done="${m.done ? 0 : 1}">${m.done ? 'Mark as not answered' : 'Mark as answered'}</button><button class="btn bad" data-rm>Delete</button></div></article>`).join('') || '<p class="muted">No messages yet.</p>'}`;
  for (const b of $$('.msg button')) b.onclick = () => { const id = +b.closest('.msg').dataset.id, rm = b.dataset.rm !== undefined; if (rm && !confirm('Delete this message for good?')) return; run(b, async () => { await call('message', rm ? { id, remove: true } : { id, done: b.dataset.done === '1' }); await messages(); refresh(); }); };
}
async function mailing() {
  const { subscribers: l } = await call('subscribers');
  el.innerHTML = `<div class="head"><h1>Mailing list</h1><div>${l.length ? '<a class="btn line" href="/api/admin/subscribers.csv">Download for Excel</a>' : ''}</div></div>${l.length ? `<div class="scroll"><table><tr><th>Email</th><th>Joined</th><th></th></tr>${l.map(s => `<tr><td>${esc(s.email)}</td><td>${when(s.created)}</td><td><button class="lnk" data-rm="${esc(s.email)}">Remove</button></td></tr>`).join('')}</table></div>` : '<p class="muted">Nobody has joined yet.</p>'}`;
  for (const b of $$('[data-rm]')) b.onclick = () => { if (confirm(`Remove ${b.dataset.rm}?`)) run(b, async () => { await call('subscriber/delete', { email: b.dataset.rm }); mailing(); }); };
}

/* ---------- shop settings, pages, account ---------- */
async function shop() {
  const { settings, telegram } = await call('settings'); settle(settings);
  el.innerHTML = `<div class="head"><h1>Shop settings</h1><a href="/" target="_blank">See the shop</a></div><form id="sh"><h2>Contact details</h2><p class="muted">Empty ones are not shown.</p><div class="row">
    ${field('Phone', 'phone', SITE.phone, 'type="tel" placeholder="01712345678"')}${field('WhatsApp', 'whatsapp', SITE.whatsapp, 'type="tel" placeholder="8801712345678"')}${field('Email', 'email', SITE.email, 'type="email"')}${field('Facebook user name', 'facebook', SITE.facebook)}${field('Instagram user name', 'instagram', SITE.instagram)}${field('Address', 'address', SITE.address, 'maxlength="200"')}</div>
    <h2>Offer and delivery</h2><div class="row">${field('Covers needed for the offer', 'minQty', SITE.offer.minQty, 'type="number" min="1" max="20" required')}${field('Taka off per order', 'offer', SITE.offer.amount, 'type="number" min="0" required', '0 turns it off')}${field('Delivery inside Dhaka', 'dhaka', SITE.delivery.dhaka.fee, 'type="number" min="0" required')}${field('Delivery outside Dhaka', 'outside', SITE.delivery.outside.fee, 'type="number" min="0" required')}</div>
    <h2>Look</h2><div class="row">${pick('Colours', 'theme', THEMES, SITE.theme)}${field('Text in the top bar', 'notice', SITE.notice, 'maxlength="120"', 'Empty shows the offer')}</div>
    <h2>Prebooking page for ads</h2><label class="tick"><input type="checkbox" name="prebookOpen" ${SITE.prebook?.open !== false ? 'checked' : ''}>People can prebook at <a href="/prebook" target="_blank">/prebook</a></label>
    <div class="row">${field('Offer on the page', 'prebookOffer', SITE.prebook?.offer || '', 'maxlength="160" placeholder="Prebook now and get ৳500 off when we launch."')}${field('Launch date', 'prebookLaunch', SITE.prebook?.launch || '', 'maxlength="60" placeholder="1 February"', 'Optional')}</div>
    <h2>Facebook and Instagram ads</h2>${field('Meta Pixel ID', 'pixel', SITE.pixel || '', 'inputmode="numeric" maxlength="30" placeholder="1234567890123456"', 'From Meta Events Manager. Empty turns tracking off')}
    <p class="muted">With the Pixel, Facebook learns who prebooks or orders and shows your ads to more people like them. The privacy page mentions it automatically.</p>
    <h2>Taking orders</h2><label class="tick"><input type="checkbox" name="open" ${SITE.open ? 'checked' : ''}>Customers can place orders</label>${field('What to say while orders are paused', 'closedNote', SITE.closedNote, 'maxlength="200" placeholder="Back after Eid. You can still look around."')}${save()}</form>
    <h2>Order alerts on your phone</h2>${telegram ? '<p>Telegram alerts are on. They contain only the order number and total.</p><div class="save"><button class="btn line" id="toff">Turn off</button></div>' : `<p class="muted">Get a Telegram message for every order. In Telegram, open @BotFather and send /newbot to get a token. Send your new bot any message, then get your chat ID from @userinfobot. Only the order number and total are sent.</p>
    <form id="tg"><div class="row">${field('Bot token', 'token', '', 'required autocomplete="off"')}${field('Chat ID', 'chat', '', 'required autocomplete="off"')}</div>${save('Turn on and send a test')}</form>`}`;
  onForm('#sh', async (d, f) => { settle((await call('site', { ...d, open: f.open.checked, prebookOpen: f.prebookOpen.checked })).settings); toast('Saved. The shop shows it now.'); await shop(); });
  if (telegram) $('#toff').onclick = e => run(e.target, async () => { await call('telegram', { off: true }); shop(); });
  else onForm('#tg', async d => { await call('telegram', d); toast('Alerts are on.'); shop(); });
}
async function pages(q) {
  settle((await call('settings')).settings);
  const id = PAGE_IDS.includes(q.get('page')) ? q.get('page') : PAGE_IDS[0], [title, html] = pageOf(id), t = document.createElement('template'); t.innerHTML = html.replace(/<br>/g, '\n');
  const now = [...t.content.querySelectorAll('p')].map(p => p.textContent.trim()).filter(Boolean).join('\n\n');
  el.innerHTML = `<div class="head"><h1>Pages</h1><a href="/${id}" target="_blank">See this page</a></div><nav class="filters" aria-label="Page">${PAGE_IDS.map(k => `<a href="#pages?page=${k}" ${k === id ? 'aria-current="true"' : ''}>${pageOf(k)[0]}</a>`).join('')}</nav>
    <form id="pg">${area(title, 'text', now, 16, 'Leave an empty line between paragraphs')}${save('Save page', SITE.pages[id] ? '<button type="button" class="btn line" id="std">Use the standard text</button>' : '')}</form>`;
  onForm('#pg', async d => { settle((await call('page', { id, text: d.text })).settings); toast('Saved.'); pages(q); });
  if ($('#std')) $('#std').onclick = e => run(e.target, async () => { settle((await call('page', { id, text: '' })).settings); pages(q); });
}
async function account() {
  const { password } = await call('settings');
  el.innerHTML = `<div class="head"><h1>Account</h1></div><h2>Password</h2>${password === 'server' ? '<p>The password is set on the server as ADMIN_PASSWORD, so change it there.</p>' : `<form id="pw" style="max-width:380px">${field('Current password', 'current', '', 'type="password" required autocomplete="current-password"')}${field('New password', 'next', '', 'type="password" required minlength="10" autocomplete="new-password"', 'At least 10 characters')}${save('Change password')}</form><p class="muted">Changing it signs out every device.</p>`}
    <h2>Backup</h2><p>The shop saves a copy of its data every day and keeps the last 14, in <b>data/backups</b>. Download one now and then and keep it somewhere else. It has your customers' details in it, so keep it private.</p><div class="save"><a class="btn line" href="/api/admin/backup">Download a backup</a></div>`;
  if ($('#pw')) onForm('#pw', async d => { await call('password', d); signIn(); toast('Password changed. Sign in with the new one.'); });
}

/* ---------- frame ---------- */
const VIEWS = { overview, orders, order, prebook: prebooks, designs, design, messages, mailing, shop, pages, account };
const MENU = { overview: 'Overview', orders: 'Orders', prebook: 'Prebookings', designs: 'Designs', messages: 'Messages', mailing: 'Mailing list', shop: 'Shop settings', pages: 'Pages', account: 'Account' };
async function refresh() {
  const before = info.counts?.new; info = await call('summary');
  for (const [k, n] of [['orders', info.counts.new], ['prebook', info.prebook], ['messages', info.unread]]) { const b = $(`#side a[href="#${k}"] b`); if (b) b.textContent = n || ''; }
  document.title = `${info.counts.new ? `(${info.counts.new}) ` : ''}Admin | MotocaseBD`;
  if (before !== undefined && info.counts.new > before) toast('New order received.');
  if (refresh.pb !== undefined && info.prebook > refresh.pb) toast('New prebooking received.');
  refresh.pb = info.prebook;
}
let turn = 0;
async function route() {
  if (side.hidden) return;
  const [path, q] = location.hash.slice(1).split('?'), [name = '', id] = path.split('/'), view = Object.hasOwn(VIEWS, name) && (id || !['order', 'design'].includes(name)) ? name : 'overview', me = ++turn;
  for (const a of $$('#side a')) { const on = a.hash.slice(1) === ({ order: 'orders', design: 'designs' }[view] ?? view); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  try { await VIEWS[view](id ? decodeURIComponent(id) : new URLSearchParams(q)); } catch (e) { if (!(e instanceof SignedOut) && me === turn) el.innerHTML = `<h1>${MENU[view] ?? 'Sorry'}</h1><p class="err">${esc(e.message)}</p>`; }
  if (me === turn) scrollTo(0, 0);
}
async function start() {
  const s = await call('settings'); settle(s.settings);
  side.innerHTML = `<a class="logo" href="/" target="_blank" title="Open the shop"><img src="/img/logo-light.webp" alt="MotocaseBD, open the shop" width="720" height="182"></a>${Object.entries(MENU).map(([k, v]) => `<a href="#${k}">${v}${['orders', 'prebook', 'messages'].includes(k) ? '<b></b>' : ''}</a>`).join('')}<div class="end"><button id="out">Sign out</button></div>`;
  side.hidden = false; document.body.classList.add('in');
  $('#out').onclick = e => run(e.target, async () => { await call('logout', {}); signIn(); });
  refresh().catch(() => {}); await route();
}
addEventListener('hashchange', route);
setInterval(() => { if (!side.hidden && !document.hidden) refresh().catch(() => {}); }, 30000);
start().catch(e => { if (!(e instanceof SignedOut)) el.innerHTML = `<h1>MotocaseBD admin</h1><p class="err">${esc(e.message)}</p><p>If you have just updated the shop, close its window and open start.bat again.</p>`; });
