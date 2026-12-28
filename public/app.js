import { SITE, BIKES, isBike, sells, productsFor, FONTS, COLORS, PLACES, LIMITS, cleanCustom, findProduct, totals, applySettings, pictures } from './catalog.js';
import { cover, esc } from './art.js';
import { PHOTOS } from './photos.js';
import { LANDING } from './landing.js';
import { pageOf } from './pages.js';
import { metaFor } from './meta.js';
import settings from './settings.js';
applySettings(settings);

// Add ?theme=red (or green, asphalt) to any address to preview a theme without changing the shop.
document.documentElement.dataset.theme = new URLSearchParams(location.search).get('theme') || SITE.theme;

const $ = (s, r = document) => r.querySelector(s);
const TAGS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid'];
function cameFrom() {
  const q = new URLSearchParams(location.search), now = Object.fromEntries(TAGS.filter(k => q.get(k)).map(k => [k, q.get(k).slice(0, 80)]));
  try { if (Object.keys(now).length && !sessionStorage.getItem('src')) sessionStorage.setItem('src', JSON.stringify(now)); return JSON.parse(sessionStorage.getItem('src') || '{}'); } catch { return now; }
}
cameFrom();
// Meta Pixel for Facebook and Instagram ads, only when the shop owner has added its ID
const track = (...a) => { try { window.fbq?.(...a); } catch { /* blocked */ } };
if (/^\d{8,20}$/.test(settings.site?.pixel || '')) {
  const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments); };
  Object.assign(f, { push: f, loaded: true, version: '2.0', queue: [] }); window._fbq = f;
  const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.append(s);
  track('init', settings.site.pixel);
}
const main = $('#main'), cartEl = $('#cart'), searchEl = $('#search');
const tk = n => '৳' + n.toLocaleString('en-IN');
const was = p => (p.was > p.price ? `<s>${tk(p.was)}</s>` : '');
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const X = icon('<path d="M5 5l14 14M19 5L5 19"/>');

/* ---------- current bike ---------- */
let bike = null; // null on the landing page
const lastBike = () => { try { const b = localStorage.getItem('bike'); return isBike(b) ? b : null; } catch { return null; } };
const setBike = b => { bike = b; try { localStorage.setItem('bike', b); } catch { /* storage blocked */ } };
const full = b => `${SITE.maker} ${BIKES[b].name}`;

/* ---------- pictures ---------- */
const engine = () => import('./cover3d.js'); // loaded only when a page needs it
const flatCover = (el, o, label) => { const t = document.createElement('div'); t.innerHTML = cover(o.design, o.custom, label, o.bike); el.replaceWith(t.firstElementChild); };

// A product picture. Standard text uses the ready-made picture; the customer's own text is drawn in 3D.
function pic(design, custom, label, b) {
  const same = JSON.stringify(cleanCustom(custom)) === JSON.stringify(cleanCustom(findProduct(design).text));
  return same && !pictures.has(design) ? `<img class="cover" src="/img/covers/${b}-${design}.webp" alt="${esc(label)}" width="640" height="800" loading="lazy">`
    : `<canvas class="cover" role="img" aria-label="${esc(label)}" width="480" height="600" data-cover="${esc(JSON.stringify({ design, custom, bike: b }))}"></canvas>`;
}
const photo = (b, colour) => `/img/bikes/${b}-${colour}.webp`;
function colourOf(b) {
  let id; try { id = localStorage.getItem('colour-' + b); } catch { /* storage blocked */ }
  return PHOTOS[b].colours.find(c => c.id === id) || PHOTOS[b].colours[0];
}
const swatches = (b, on, list = PHOTOS[b].colours) => `<div class="sws" role="group" aria-label="Bike colour">${list.map(c => `<button type="button" data-colour="${c.id}" style="--c:${c.hex}" aria-pressed="${c.id === on}" aria-label="${c.name}" title="${c.name}"></button>`).join('')}</div>`;

// Before and after: the bike in its own paint, and the same photo wearing the cover.
function compare(design, custom, b, colour) {
  const P = PHOTOS[b], [x0, y0, x1, y1] = P.box, pc = (v, of) => (v / of * 100).toFixed(3) + '%', src = photo(b, colour.id);
  const rest = Math.round((x0 + x1) / 2 / P.w * 100); // stop over the tank
  return `<div class="cmp" style="aspect-ratio:${P.w}/${P.h};--x:${rest}%" data-rest="${rest}" data-cmp="${esc(JSON.stringify({ design, custom, bike: b }))}">
    <img src="${src}" alt="${BIKES[b].name} in ${colour.name}" width="${P.w}" height="${P.h}" draggable="false">
    <div class="aft"><img src="${src}" alt="" draggable="false"><canvas style="left:${pc(x0, P.w)};top:${pc(y0, P.h)};width:${pc(x1 - x0, P.w)};height:${pc(y1 - y0, P.h)}"></canvas></div>
    <span class="lab">Before</span><span class="lab r">After</span>
    <span class="ln" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 7l-5 5 5 5M15 7l5 5-5 5"/></svg></span>
    <input type="range" min="0" max="100" value="${rest}" aria-label="Slide between the bike before and after the cover"></div>`;
}
const slide = (el, v) => { v = Math.max(0, Math.min(100, v)); el.style.setProperty('--x', v + '%'); $('input', el).value = v; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const reveal = new IntersectionObserver(list => list.forEach(({ isIntersecting, target }) => {
  if (!isIntersecting) return;
  reveal.unobserve(target);
  if (calm.matches) return;
  const t0 = performance.now(), step = t => { if (target.dataset.held || !target.isConnected) return; const k = Math.min(1, (t - t0) / 1100); slide(target, 92 - (92 - target.dataset.rest) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: .4 });
new MutationObserver(() => {
  for (const el of document.querySelectorAll('canvas[data-cover]:not([data-on])')) {
    el.dataset.on = 1;
    const o = JSON.parse(el.dataset.cover);
    engine().then(e => e.still(el, o, 480, 600)).catch(() => flatCover(el, o, el.getAttribute('aria-label')));
  }
  for (const el of document.querySelectorAll('.cmp:not([data-on])')) {
    el.dataset.on = 1;
    engine().then(e => e.onBike($('canvas', el), JSON.parse(el.dataset.cmp))).catch(() => {});
    const move = e => { const r = el.getBoundingClientRect(); slide(el, (e.clientX - r.left) / r.width * 100); };
    el.addEventListener('pointerdown', e => { if (e.button) return; el.dataset.held = 1; el.setPointerCapture(e.pointerId); move(e); });
    el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) move(e); });
    $('input', el).addEventListener('input', e => { el.dataset.held = 1; slide(el, +e.target.value); });
    reveal.observe(el);
  }
}).observe(document.body, { childList: true, subtree: true });

// Runs one drawing at a time and always finishes with the newest request.
function latest(fn) { let busy, next; const run = async v => { if (busy) { next = [v]; return; } busy = true; try { await fn(v); } catch { /* keep the last picture */ } busy = false; if (next) { const [n] = next; next = null; run(n); } }; return run; }
// A cover that can be turned, inside `box`. Falls back to the flat drawing if the device has no 3D.
function turnable(box, o, label) {
  box.innerHTML = '<canvas class="cover turn" role="img" tabindex="0"></canvas>';
  const el = box.firstElementChild;
  let view, flat = false, now = o.custom;
  const name = c => el.setAttribute('aria-label', `${label(c)}. Use the left and right arrow keys to turn it.`);
  name(now);
  engine().then(e => { view = e.viewer(el, { ...o, custom: now }); return view.ready; }).catch(() => { flat = true; box.closest('.d3')?.classList.add('flat'); box.innerHTML = cover(o.design, now, label(now), o.bike); });
  const set = c => { now = c; if (flat) box.innerHTML = cover(o.design, c, label(c), o.bike); else { name(c); view?.update(c); } };
  set.look = v => view?.look(v);
  return set;
}

/* ---------- cart ---------- */
let cart = [];
try {
  cart = JSON.parse(localStorage.getItem('cart') || '[]')
    .map(i => ({ ...i, bike: i.bike ?? 'hunter' })) // carts saved before there were four bikes
    .filter(i => sells(i.bike, i.id) && findProduct(i.id).stock && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 10)
    .map(i => ({ id: i.id, bike: i.bike, qty: i.qty, custom: cleanCustom(i.custom) }));
} catch { cart = []; }

function save() {
  try { localStorage.setItem('cart', JSON.stringify(cart)); } catch { /* storage blocked: cart lasts for this visit */ }
  const q = totals(cart).qty, c = $('.count');
  c.textContent = q;
  c.hidden = !q;
  $('#cartbtn').setAttribute('aria-label', `Cart, ${q} ${q === 1 ? 'item' : 'items'}`);
}

function add(id, custom, qty = 1) {
  custom = cleanCustom(custom);
  const same = cart.find(i => i.id === id && i.bike === bike && JSON.stringify(i.custom) === JSON.stringify(custom));
  if (same) same.qty = Math.min(10, same.qty + qty);
  else cart.push({ id, bike, qty, custom });
  save();
}

const words = c => [c.line1, c.line2].map(s => s.trim()).filter(Boolean).join(' / ');

function line(i, n, edit) {
  const p = findProduct(i.id), price = `<b>${tk(p.price * i.qty)}</b>`;
  return `<div class="li"><div>${pic(i.id, i.custom, p.name, i.bike)}</div><div><h3>${esc(p.name)}</h3>
    <small>For ${full(i.bike)}</small><small>${words(i.custom) ? `Text: ${esc(words(i.custom))}` : 'No text'}</small>
    ${edit
      ? `<div class="r"><div class="qty"><button data-q="${n},-1" aria-label="One fewer ${esc(p.name)}">−</button><output>${i.qty}</output><button data-q="${n},1" aria-label="One more ${esc(p.name)}">+</button></div>${price}</div><button class="lnk" data-rm="${n}">Remove</button>`
      : `<div class="r"><span>Qty ${i.qty}</span>${price}</div>`}</div></div>`;
}

function sum(zone) {
  const t = totals(cart, zone);
  return `<dl class="sum"><dt>Subtotal</dt><dd>${tk(t.subtotal)}</dd>
    ${t.discount ? `<dt>Any ${SITE.offer.minQty} offer</dt><dd>−${tk(t.discount)}</dd>` : ''}
    <dt>Delivery</dt><dd>${zone ? tk(t.delivery) : 'Added at checkout'}</dd>
    <dt class="t">Total</dt><dd class="t">${tk(t.total)}</dd></dl>`;
}

function drawCart() {
  cartEl.innerHTML = `<div class="dh"><h2>Cart</h2><button class="ico" data-close aria-label="Close cart">${X}</button></div>
    <div class="db">${cart.length ? cart.map((i, n) => line(i, n, true)).join('') : '<div class="empty"><p>Your cart is empty.</p><a class="btn" href="/shop">Shop covers</a></div>'}</div>
    ${cart.length ? `<div class="df">${sum()}<a class="btn wide" href="/checkout">Checkout</a></div>` : ''}`;
}
function openCart() { drawCart(); if (!cartEl.open) cartEl.showModal(); }
function cartChanged() { save(); drawCart(); if (location.pathname === '/checkout') checkout(); }

/* ---------- helpers ---------- */
let timer;
function toast(m) {
  const t = $('#toast');
  t.textContent = m;
  t.classList.add('on');
  clearTimeout(timer);
  timer = setTimeout(() => t.classList.remove('on'), 3500);
}

async function post(url, data) {
  let r;
  try { r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); }
  catch { throw new Error('No connection. Check your internet and try again.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.');
  return j;
}

function form(sel, fn) {
  const f = $(sel);
  f.addEventListener('submit', async e => {
    e.preventDefault();
    const b = $('button[type=submit]', f), er = $('.err', f);
    er.textContent = '';
    b.disabled = true;
    try { await fn(Object.fromEntries(new FormData(f)), f); }
    catch (x) { er.textContent = x.message; }
    finally { b.disabled = false; }
  });
}

const card = p => `<article class="card">${p.stock ? (was(p) && '<span class="tag">Sale</span>') : '<span class="tag out">Sold out</span>'}
  <a class="pic" href="/${bike}/product/${p.id}" tabindex="-1" aria-hidden="true">${pic(p.id, p.text, p.name, bike)}</a>
  <div class="meta"><h3><a href="/${bike}/product/${p.id}">${esc(p.name)}</a></h3><div class="price">${tk(p.price)}${was(p)}</div></div>
  <a class="btn" href="/${bike}/product/${p.id}">${p.stock ? 'View and customize' : 'View design'}</a></article>`;

const field = (label, name, attrs = '', hint = '') =>
  `<label class="f"><span>${label}${hint ? `<small>${hint}</small>` : ''}</span><input name="${name}" ${attrs}></label>`;

/* ---------- pages ---------- */
let landingTimer;
function landing() {
  main.innerHTML = `<section class="ask"><h1>Which one do you ride?</h1><p>Choose your ${SITE.maker} to see its covers and put your own words on one.</p></section>
  <div class="bikes">${Object.entries(BIKES).map(([k, b]) => {
    const l = productsFor(k), c = LANDING[k][0];
    return `<article class="bk" data-bike="${k}" style="--c:${c.hex}"><a href="/${k}"><span class="ph"><img class="on" src="/img/landing/${k}-${c.id}.webp" alt="${b.name}"><img alt=""></span>
      <strong>${b.name}</strong><span>${l.length} covers, from ${tk(Math.min(...l.map(x => x.price)))}</span></a>
      <div class="pt">${swatches(k, c.id, LANDING[k])}<span class="cn">${c.name}</span></div></article>`;
  }).join('')}</div>`;

  const paint = async (el, i) => {
    const k = el.dataset.bike, c = LANDING[k][i], [now, next] = [$('img.on', el), $('img:not(.on)', el)];
    el.dataset.i = i;
    next.src = `/img/landing/${k}-${c.id}.webp`;
    try { await next.decode(); } catch { return; }
    if (el.dataset.i !== String(i)) return; // a newer colour was picked meanwhile
    next.alt = now.alt; now.alt = '';
    next.classList.add('on'); now.classList.remove('on');
    el.style.setProperty('--c', c.hex);
    $('.cn', el).textContent = c.name;
    for (const b of el.querySelectorAll('[data-colour]')) b.setAttribute('aria-pressed', b.dataset.colour === c.id);
  };
  const all = [...document.querySelectorAll('.bk')];
  for (const el of all) {
    el.dataset.i = 0;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-colour]'); if (!b) return;
      const k = el.dataset.bike;
      el.dataset.held = 1; // the visitor picked a colour, so stop changing it
      const i = LANDING[k].findIndex(c => c.id === b.dataset.colour), c = LANDING[k][i];
      try { localStorage.setItem('colour-' + k, c.id); } catch { /* storage blocked */ }
      paint(el, i);
    });
  }
  let turn = 0;
  if (!calm.matches) landingTimer = setInterval(() => {
    const el = all[turn++ % all.length];
    if (document.hidden || el.dataset.held || el.matches(':hover, :focus-within')) return;
    paint(el, (+el.dataset.i + 1) % LANDING[el.dataset.bike].length);
  }, 900);
}

// The bike in the customer's colour, whose tank changes softly into the cover and back. Stops changing once the customer takes over.
function morph(box, design, custom, b) {
  const P = PHOTOS[b], [x0, y0, x1, y1] = P.box, c = colourOf(b), pc = (v, of) => (v / of * 100).toFixed(3) + '%';
  box.innerHTML = `<div class="morph" style="aspect-ratio:${P.w}/${P.h};--way:${P.dir < 0 ? 100 : 260}deg"><img src="${photo(b, c.id)}" alt="${BIKES[b].name} in ${esc(c.name)}" width="${P.w}" height="${P.h}">
    <canvas role="img" style="left:${pc(x0, P.w)};top:${pc(y0, P.h)};width:${pc(x1 - x0, P.w)};height:${pc(y1 - y0, P.h)}"></canvas></div>
    <button type="button" class="flip" aria-pressed="false" hidden>With cover</button>`;
  const el = $('.morph', box), pic = $('canvas', el), btn = $('.flip', box);
  let auto = !calm.matches, ready = false, wait;
  const wear = on => { el.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); };
  const loop = on => { clearTimeout(wait); if (!el.isConnected || !auto) return; if (!document.hidden) wear(on); wait = setTimeout(loop, on ? 6000 : 3200, document.hidden ? on : !on); };
  const hold = on => { auto = false; clearTimeout(wait); wear(on); };
  btn.onclick = () => hold(!el.classList.contains('on'));
  const paint = latest(async c => {
    await (await engine()).onBike(pic, { design, custom: c, bike: b });
    pic.setAttribute('aria-label', `The same bike wearing the ${findProduct(design).name} cover, text: ${words(cleanCustom(c)) || 'none'}`);
    if (ready) return;
    ready = true; btn.hidden = false;
    if (auto) wait = setTimeout(loop, 900, true); else wear(true);
  });
  paint(custom);
  return { paint, hold };
}
const SAMPLE = 'YOUR NAME'; // shown on the home page until the customer types their own
function home() {
  const B = BIKES[bike], list = productsFor(bike), top = list[0];
  const marq = [`${B.name} tank covers`, 'Your name on it', 'English or বাংলা', `${list.length} designs`, 'Cash on delivery', 'All over Bangladesh'].join(' • ') + ' • ';
  const others = Object.keys(BIKES).filter(k => k !== bike).map(k => `<a href="/${k}">${BIKES[k].name}</a>`).join(', ');
  const faq = [
    ['Can I put anything on the cover?', `Yes: a name, number, blood group, club or short phrase. Line one takes ${LIMITS.line1} characters and line two takes ${LIMITS.line2}. We may turn down hateful text or brand names you do not own.`],
    ['Will it look exactly like the preview?', 'The preview shows your wording, style, colour and position. Shades can differ slightly from your screen.'],
    ['Which bike does it fit?', `Covers on this page are for the ${full(bike)}. We also have covers for the ${others}.`],
    ['Can I change my text after ordering?', 'Yes, until we confirm the order with you by phone. After that we start making it.'],
    ['How do I pay?', 'Cash on delivery.'],
    ['Do you deliver outside Dhaka?', `Yes. Delivery is ${tk(SITE.delivery.dhaka.fee)} inside Dhaka and ${tk(SITE.delivery.outside.fee)} outside.`],
  ];
  main.innerHTML = `
  <section class="hero" style="--panel:${B.panel}"><div class="wrap"><div>
    <h1>${B.title.join('<br>')}</h1>
    <p>Pick a cover for your ${full(bike)}, type what you want on it, and see it before you order.</p>
    <label for="try">Try your name</label>
    <input id="try" maxlength="${LIMITS.line1}" placeholder="Type here" autocomplete="off">
    <div class="cta"><a class="btn" id="go" href="/${bike}/product/${top.id}">Customize this cover</a><a class="btn line" href="/${bike}/shop">Shop all</a></div>
  </div><div class="stage" id="stage"></div></div></section>
  <div class="marq" aria-hidden="true"><div>${marq.repeat(4)}</div></div>
  <div class="strip"><h2>Latest drops for the ${B.name}</h2></div>
  <div class="grid">${list.map(card).join('')}</div>
  <div>${list.slice(0, 4).map((p, i) => `<section class="show" style="--shade:${p.shade}"><div class="wrap">
      ${compare(p.id, { ...p.text, line1: SAMPLE }, bike, PHOTOS[bike].colours[(i * 3 + 1) % PHOTOS[bike].colours.length])}
      <div class="txt"><h2>${esc(p.headline)}</h2><p>${esc(p.blurb)}</p><div class="cta"><a class="btn" href="/${bike}/product/${p.id}">Customize ${esc(p.name)}</a><a class="btn line" href="/${bike}/shop">View all</a></div></div>
    </div></section>`).join('')}</div>
  <section class="state"><div class="wrap"><h2>Change the look. Keep the paint.</h2>
    <div class="three">
      <div><h3>No respray</h3><p>The cover sits over your tank, so the factory paint underneath stays as it is.</p></div>
      <div><h3>Made with your text</h3><p>Two lines, six lettering styles, eight colours. Write in English or Bangla.</p></div>
      <div><h3>Pay when it arrives</h3><p>Cash on delivery inside and outside Dhaka. We call to confirm your text first.</p></div>
    </div><a class="btn" href="/${bike}/shop">View all ${B.short} covers</a></div></section>
  <section class="wrap faq"><h2>Questions</h2><div>${faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div></section>`;

  const inp = $('#try'), hero = morph($('#stage'), top.id, { ...top.text, place: 'sides', line1: SAMPLE }, bike);
  const draw = () => {
    const v = inp.value, has = v.trim();
    hero.paint({ ...top.text, place: 'sides', line1: has ? v : SAMPLE });
    hero.hold(true); // keep the cover on while they try their name
    $('#go').href = `/${bike}/product/${top.id}` + (has ? '?text=' + encodeURIComponent(v) : '');
  };
  inp.addEventListener('input', draw);
}

function shop() {
  main.innerHTML = `<div class="strip"><h1>All ${BIKES[bike].name} covers</h1></div>
  <form class="wrap tools" id="tools">
    <label><input type="checkbox" name="stock"> In stock only</label>
    <label>From ৳<input type="number" name="lo" min="0" step="500"></label>
    <label>To ৳<input type="number" name="hi" min="0" step="500"></label>
    <button type="reset" class="lnk">Clear</button><span class="n" role="status"></span>
    <label>Sort <select name="sort"><option value="">Featured</option><option value="lo">Price, low to high</option><option value="hi">Price, high to low</option><option value="az">Name, A to Z</option><option value="za">Name, Z to A</option></select></label>
  </form><h2 class="sr">Covers</h2><div class="grid" id="list"></div>`;
  const f = $('#tools');
  const sorts = {
    lo: (a, b) => a.price - b.price, hi: (a, b) => b.price - a.price,
    az: (a, b) => a.name.localeCompare(b.name), za: (a, b) => b.name.localeCompare(a.name),
  };
  const draw = () => {
    const v = Object.fromEntries(new FormData(f));
    let l = productsFor(bike).filter(p => (!v.stock || p.stock) && p.price >= (+v.lo || 0) && p.price <= (+v.hi || Infinity));
    if (v.sort) l = [...l].sort(sorts[v.sort]);
    $('.n', f).textContent = `${l.length} ${l.length === 1 ? 'cover' : 'covers'}`;
    $('#list').innerHTML = l.map(card).join('') || '<p class="empty">No covers match. Clear the filters to see them all.</p>';
  };
  f.addEventListener('input', draw);
  f.addEventListener('submit', e => e.preventDefault());
  f.addEventListener('reset', () => setTimeout(draw));
  draw();
}

function product(id, q) {
  const p = findProduct(id);
  if (!p || !sells(bike, id)) return missing();
  const s = cleanCustom({ ...p.text, line1: q.get('text') ?? p.text.line1 });
  const radios = (name, obj, fn) => `<div class="pick">${Object.entries(obj).map(([k, v]) =>
    `<label><input type="radio" name="${name}" value="${k}" ${s[name] === k ? 'checked' : ''} ${name === 'color' ? `aria-label="${v}"` : ''}>${fn(k, v)}</label>`).join('')}</div>`;
  const colour = colourOf(bike), b = bike;
  main.innerHTML = `<div class="pdp"><div class="see">
    <section class="d3 pane lite" aria-label="The cover in 3D"><div class="tank" id="pv"></div>
      <div class="look" role="group" aria-label="Turn to">${[['angle', 'Angle'], ['top', 'Top'], ['left', 'Left'], ['right', 'Right']].map(([k, v], i) => `<button type="button" data-look="${k}" aria-pressed="${!i}">${v}</button>`).join('')}</div><span class="hint">Drag to turn</span></section>
    <section class="onb pane lite" aria-label="On your bike">${compare(id, s, bike, colour)}<div class="pt">${swatches(bike, colour.id)}<span class="cn">${colour.name}</span></div></section></div>
  <form class="make" id="cz"><section class="cust pane"><h1>${esc(p.name)}</h1><p class="muted">${esc(p.blurb)} For the ${full(bike)}.</p>
    ${field('Your text', 'line1', `placeholder="Name, number or phrase" maxlength="${LIMITS.line1}" autocomplete="off" value="${esc(s.line1)}"`, '<i id="c1"></i>')}
    ${field('Second line (optional)', 'line2', `maxlength="${LIMITS.line2}" autocomplete="off"`, '<i id="c2"></i>')}
    <fieldset class="f"><legend>Lettering</legend>${radios('font', FONTS, (k, v) => `<span style="font-family:${esc(v.css)};font-weight:${v.weight || 400}">${v.label}</span>`)}</fieldset>
    <fieldset class="f"><legend>Colour</legend>${radios('color', COLORS, k => `<span class="sw" style="--c:${k}"></span>`)}</fieldset>
    <fieldset class="f"><legend>Position</legend>${radios('place', PLACES, (k, v) => `<span>${v.label}</span>`)}</fieldset>
    <div class="two">
      <label class="f"><span>Size</span><input type="range" name="size" min="50" max="100" value="${s.size}"></label>
      <label class="f"><span>Tilt</span><input type="range" name="tilt" min="-20" max="20" value="${s.tilt}"></label>
    </div></section>
    <section class="pay pane" aria-label="Price and order"><p class="p">${tk(p.price)}${was(p)}</p><p class="muted">Your text is included. Delivery is ${tk(SITE.delivery.dhaka.fee)} inside Dhaka and ${tk(SITE.delivery.outside.fee)} outside.</p>
    <label class="ok" id="okl"><input type="checkbox" id="chk"><span id="okt"></span></label>
    <div class="bb"><div class="qty"><button type="button" data-n="-1" aria-label="One fewer">−</button><output id="n">1</output><button type="button" data-n="1" aria-label="One more">+</button></div>
      <button class="btn" type="submit" ${p.stock ? '' : 'disabled'}>${p.stock ? 'Add to cart' : 'Sold out'}</button></div>
    ${p.stock ? '<button class="btn wide" type="submit" value="now">Buy it now</button>' : ''}
    <p class="err" role="alert"></p>
    <ul class="facts"><li><b>Made for the ${BIKES[bike].name}</b>The design is laid out around the fuel cap and shape of this tank.</li><li><b>We call you first</b>We confirm your text by phone before we make the cover.</li><li><b>Pay when it arrives</b>Cash on delivery, inside and outside Dhaka.</li><li><b>Follow your order</b><a href="/track">Track it</a> with your order number and mobile number.</li></ul></section>
  </form></div>
  <div class="strip"><h2>You may also like</h2></div>
  <div class="grid">${productsFor(bike).filter(x => x !== p).slice(0, 4).map(card).join('')}</div>
  <div class="more"><a class="btn line" href="/${bike}/shop">View all ${productsFor(bike).length} ${BIKES[bike].name} covers</a></div>`;

  const f = $('#cz'), err = $('.err', f), chk = $('#chk');
  const read = () => cleanCustom(Object.fromEntries(new FormData(f)));
  const show = turnable($('#pv'), { design: id, custom: s, bike, view: 'angle' }, c => `${p.name} cover in 3D, text: ${words(c) || 'none'}`);
  const fit = latest(async c => (await engine()).onBike($('.onb .cmp canvas'), { design: id, custom: c, bike: b }));
  const draw = () => {
    const c = read(), w = words(c);
    show(c); fit(c);
    $('#c1').textContent = `${[...c.line1].length}/${LIMITS.line1}`;
    $('#c2').textContent = `${[...c.line2].length}/${LIMITS.line2}`;
    $('#okt').textContent = `I checked the spelling: ${w}`;
    $('#okl').hidden = !w; // nothing to check on a cover without text
  };
  let qty = 1;
  $('.d3 .look').addEventListener('click', e => {
    const t = e.target.closest('[data-look]'); if (!t) return;
    show.look(t.dataset.look);
    for (const x of document.querySelectorAll('.d3 [data-look]')) x.setAttribute('aria-pressed', x === t);
  });
  for (const x of document.querySelectorAll('[data-n]')) x.addEventListener('click', () => { qty = Math.max(1, Math.min(10, qty + +x.dataset.n)); $('#n').textContent = qty; });
  $('.onb').addEventListener('click', e => {
    const t = e.target.closest('[data-colour]'); if (!t) return;
    const c = PHOTOS[b].colours.find(x => x.id === t.dataset.colour);
    try { localStorage.setItem('colour-' + b, c.id); } catch { /* storage blocked */ }
    const [one, two] = document.querySelectorAll('.onb .cmp img');
    one.src = two.src = photo(b, c.id);
    one.alt = `${BIKES[b].name} in ${c.name}`;
    $('.onb .cn').textContent = c.name;
    for (const x of document.querySelectorAll('.onb [data-colour]')) x.setAttribute('aria-pressed', x === t);
  });
  f.addEventListener('input', e => {
    if (e.target === chk) { err.textContent = ''; return; }
    if (e.target.name === 'line1' || e.target.name === 'line2') chk.checked = false;
    draw();
  });
  f.addEventListener('submit', e => {
    e.preventDefault();
    if (!p.stock) return;
    if (words(read()) && !chk.checked) { err.textContent = 'Tick the box to confirm your text first.'; $('#okl').scrollIntoView({ block: 'center' }); chk.focus({ preventScroll: true }); return; }
    err.textContent = '';
    add(id, read(), qty);
    if (e.submitter?.value === 'now') { history.pushState(null, '', '/checkout'); route(true); } else openCart();
  });
  draw();
}

function checkout() {
  if (!cart.length) {
    main.innerHTML = '<div class="wrap page empty"><h1>Your cart is empty</h1><a class="btn" href="/shop">Shop covers</a></div>';
    return;
  }
  if (!SITE.open) {
    main.innerHTML = `<div class="wrap page prose"><h1>Orders are paused</h1><p>${esc(SITE.closedNote || 'We are not taking orders right now. Please try again later.')}</p><p>Your cart is saved on this device.</p></div>`;
    return;
  }
  main.innerHTML = `<div class="wrap page"><h1>Checkout</h1><div class="co"><form id="co">
    ${field('Name', 'name', 'required maxlength="80" autocomplete="name"')}
    ${field('Mobile number', 'phone', 'required type="tel" autocomplete="tel" placeholder="01712345678"')}
    <label class="f"><span>Delivery area</span><select name="zone">${Object.entries(SITE.delivery).map(([k, v]) => `<option value="${k}">${v.label}, ${tk(v.fee)}</option>`).join('')}</select></label>
    <label class="f"><span>Full address</span><textarea name="address" rows="3" required maxlength="400" autocomplete="street-address"></textarea></label>
    <label class="f"><span>Note<small>Optional</small></span><textarea name="note" rows="2" maxlength="400"></textarea></label>
    <p class="ok">Pay cash on delivery. We call this number to confirm your text before we make the cover.</p>
    <button class="btn wide" type="submit">Place order</button><p class="err" role="alert"></p></form>
    <div class="box">${cart.map((i, n) => line(i, n)).join('')}<div id="sm"></div></div></div></div>`;
  const z = $('#co [name=zone]'), draw = () => { $('#sm').innerHTML = sum(z.value); };
  z.addEventListener('change', draw);
  draw();
  form('#co', async d => {
    const o = await post('/api/orders', { ...d, items: cart, total: totals(cart, d.zone).total });
    track('track', 'Purchase', { value: o.total, currency: 'BDT' });
    cart = [];
    save();
    main.innerHTML = `<div class="wrap page prose"><h1>Order placed</h1><p>Your order number is <b>${esc(o.id)}</b>. Keep it to track your order.</p>
      <p>Total to pay on delivery: <b>${tk(o.total)}</b>. We will call you to confirm your text.</p><p><a class="btn" href="/track?order=${esc(o.id)}">Track order</a></p></div>`;
    scrollTo(0, 0);
    main.focus();
  });
}

const STEPS = { new: 'Order received', confirmed: 'Text confirmed', making: 'Being made', shipped: 'On its way', delivered: 'Delivered' };
function trackOrder() {
  main.innerHTML = `<div class="wrap page prose"><h1>Track order</h1><form id="tr">
    ${field('Order number', 'id', `required maxlength="20" autocomplete="off" value="${esc(new URLSearchParams(location.search).get('order') || '')}"`)}${field('Mobile number', 'phone', 'required type="tel" autocomplete="tel"')}
    <p><button class="btn" type="submit">Check status</button></p><p class="err" role="alert"></p></form><div id="tro" role="status"></div></div>`;
  form('#tr', async d => {
    $('#tro').innerHTML = '';
    const o = await post('/api/track', d), at = Object.keys(STEPS).indexOf(o.status);
    $('#tro').innerHTML = `<h2>${esc(o.id)}</h2><p>Placed ${new Date(o.created).toLocaleDateString('en-GB')}. Total ${tk(o.total)}.</p>
      ${at < 0 ? '<p><b>This order was cancelled.</b></p>' : `<ol class="steps">${Object.values(STEPS).map((s, i) => `<li ${i <= at ? 'class="on"' : ''} ${i === at ? 'aria-current="step"' : ''}>${s}</li>`).join('')}</ol>`}
      ${o.courier || o.tracking ? `<p>Courier: <b>${esc(o.courier || 'to be confirmed')}</b>${o.tracking ? `, tracking number <b>${esc(o.tracking)}</b>` : ''}</p>` : ''}`;
  });
}

const ways = () => [
  SITE.phone && `<a href="tel:${esc(SITE.phone)}">Call ${esc(SITE.phone)}</a>`,
  SITE.whatsapp && `<a href="https://wa.me/${esc(SITE.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>`,
  SITE.email && `<a href="mailto:${esc(SITE.email)}">${esc(SITE.email)}</a>`,
  SITE.facebook && `<a href="https://facebook.com/${esc(SITE.facebook)}" target="_blank" rel="noopener">Facebook</a>`,
  SITE.instagram && `<a href="https://instagram.com/${esc(SITE.instagram)}" target="_blank" rel="noopener">Instagram</a>`,
  SITE.address && `<span>${esc(SITE.address)}</span>`,
].filter(Boolean);
function contact() {
  main.innerHTML = `<div class="wrap page prose"><h1>Contact us</h1>${ways().map(w => `<p>${w}</p>`).join('')}<form id="ct">
    ${field('Name', 'name', 'required maxlength="80" autocomplete="name"')}${field('Phone or email', 'contact', 'required maxlength="120"')}
    <label class="f"><span>Message</span><textarea name="body" rows="5" required maxlength="2000"></textarea></label>
    <p><button class="btn" type="submit">Send message</button></p><p class="err" role="alert"></p></form></div>`;
  form('#ct', async (d, f) => { await post('/api/messages', d); f.reset(); toast('Message sent.'); });
}

/* ---------- prebooking, for ads ---------- */
function prebook() {
  const q = new URLSearchParams(location.search), PB = SITE.prebook || {}, wa = SITE.whatsapp && `https://wa.me/${SITE.whatsapp}`;
  if (!PB.open) {
    main.innerHTML = `<div class="wrap page prose"><h1>Prebooking is closed</h1><p>${esc(SITE.closedNote || 'Thanks for your interest. Prebooking is closed right now.')}</p><p><a class="btn" href="/">See our covers</a>${wa ? ` <a class="btn line" href="${wa}">WhatsApp us</a>` : ''}</p></div>`;
    return;
  }
  let pick = isBike(q.get('bike')) ? q.get('bike') : lastBike();
  const bikeCard = k => { const c = LANDING[k][0]; return `<label class="pbb"><input type="radio" name="bike" value="${k}" ${k === pick ? 'checked' : ''} required><span><img src="/img/landing/${k}-${c.id}.webp" alt="" width="600" height="400" loading="eager"><b>${BIKES[k].name}</b></span></label>`; };
  let want = q.get('design') || '';
  const designs = k => { const has = productsFor(k).some(p => p.id === want); return `<label class="pbd none"><input type="radio" name="design" value="" ${has ? '' : 'checked'}><span><i>?</i><b>Not sure yet</b><small>Help me choose</small></span></label>`
    + productsFor(k).map(p => `<label class="pbd"><input type="radio" name="design" value="${p.id}" ${has && p.id === want ? 'checked' : ''}><span><img src="${pictures.has(p.id) ? esc(p.art) : `/img/covers/${k}-${p.id}.webp`}" alt="" width="320" height="400" loading="lazy"><b>${esc(p.name)}</b><small>${tk(p.price)}</small></span></label>`).join(''); };
  main.innerHTML = `<section class="pbh"><div class="wrap"><p class="kick">Prebooking open</p><h1>Your name on your tank</h1>
    <p>${esc(PB.offer || 'Prebook a custom tank cover now. No payment until it is made.')}</p>${PB.launch ? `<p class="when">Launch: ${esc(PB.launch)}</p>` : ''}</div></section>
  <form class="wrap pb" id="pb" novalidate>
    <fieldset><legend><b>1</b>Your bike</legend><div class="pbbikes">${Object.keys(BIKES).map(bikeCard).join('')}</div></fieldset>
    <fieldset><legend><b>2</b>Pick a design <small>You can change it later</small></legend><div class="pbds" id="pbds">${pick ? designs(pick) : '<p class="muted">Choose your bike first.</p>'}</div></fieldset>
    <fieldset><legend><b>3</b>Your details</legend><div class="pbf">
      ${field('Your name', 'name', 'required maxlength="80" autocomplete="name"')}
      ${field('Mobile number', 'phone', 'required type="tel" inputmode="tel" autocomplete="tel" placeholder="01712345678"', 'We call or WhatsApp this number')}
      <label class="f"><span>Where are you?</span><select name="zone"><option value="">Choose</option>${Object.entries(SITE.delivery).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}</select></label>
      ${field('Text you want on it', 'words', 'maxlength="40" autocomplete="off" placeholder="Optional, like your name"')}</div></fieldset>
    <p class="muted">No payment now. We will contact you to confirm your cover and text before it is made.</p>
    <button class="btn wide" type="submit">Prebook now</button><p class="err" role="alert"></p>
    <ul class="pbw"><li>Made for your exact bike</li><li>Your name or number in English or বাংলা</li><li>Cash on delivery all over Bangladesh</li></ul>
  </form>`;
  const f = $('#pb');
  f.addEventListener('change', e => { if (e.target.name === 'design') want = e.target.value; if (e.target.name === 'bike') { pick = e.target.value; setBike(pick); $('#pbds').innerHTML = designs(pick); } });
  form('#pb', async d => {
    if (!d.bike) throw new Error('Choose your bike.');
    if (!d.name.trim()) throw new Error('Enter your name.');
    const r = await post('/api/prebook', { ...d, source: cameFrom() });
    track('track', 'Lead', { content_category: d.bike, content_name: d.design || 'not chosen' });
    const share = encodeURIComponent(`Custom tank covers for Royal Enfield, with your name on them: ${location.origin}/prebook`);
    main.innerHTML = `<div class="wrap page prose pbok"><h1>${r.again ? 'You are already on the list' : 'You are on the list'}</h1>
      <p>Your prebooking number is <b>${esc(r.id)}</b>.${r.again ? ' We updated it with your new choice.' : ''}</p>
      <p>We will call or WhatsApp <b>${esc(d.phone)}</b> to confirm your cover${PB.launch ? ` before the launch (${esc(PB.launch)})` : ''}. There is nothing to pay now.</p>
      <p><a class="btn" href="/${d.bike}">See the ${BIKES[d.bike].name} covers in 3D</a> <a class="btn line" href="https://wa.me/?text=${share}" target="_blank" rel="noopener">Tell a friend on WhatsApp</a></p>
      ${wa ? `<p>Questions? <a href="${wa}" target="_blank" rel="noopener">Message us on WhatsApp</a>.</p>` : ''}</div>`;
    scrollTo(0, 0); main.focus({ preventScroll: true });
  });
}

function missing() {
  main.innerHTML = '<div class="wrap page prose"><h1>Page not found</h1><p>That page does not exist.</p><p><a class="btn" href="/shop">Shop covers</a></p></div>';
}

/* ---------- frame ---------- */
const notice = !SITE.open ? SITE.closedNote || 'We are not taking orders right now.' : SITE.notice || (SITE.offer.amount ? `Buy any ${SITE.offer.minQty} and get ${tk(SITE.offer.amount)} off` : '');
$('#top').innerHTML = `${notice ? `<section class="ann" aria-label="Notice">${esc(notice)}</section>` : ''}
<header class="bar"><div class="wrap">
  <button class="ico" id="menu" aria-label="Menu" aria-expanded="false">${icon('<path d="M3 6h18M3 12h18M3 18h18"/>')}</button>
  <a class="logo" href="/"><img src="/img/logo-light.webp" alt="MotocaseBD home" width="720" height="182"></a>
  <nav aria-label="Main"></nav>
  <a class="chip" href="/" hidden></a><div class="icons"><button class="ico" id="find" aria-label="Search">${icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>')}</button>
  <button class="ico" id="cartbtn">${icon('<path d="M5 8h14l1 13H4zM8.5 8a3.5 3.5 0 017 0"/>')}<span class="count"></span></button></div>
</div></header>`;
$('#foot').innerHTML = `<div class="wrap"><a class="flogo" href="/" aria-label="MotocaseBD home"><img class="on-dark" src="/img/logo-light.webp" alt="" width="720" height="182"><img class="on-light" src="/img/logo.webp" alt="" width="720" height="182"></a></div><div class="wrap cols">
  <nav aria-label="Policies"><h2>Shop</h2><a href="/about">About us</a><a href="/privacy">Privacy policy</a><a href="/terms">Terms and conditions</a><a href="/returns">Returns and refunds</a><a href="/shipping">Shipping and delivery</a><a href="/track">Track order</a><a href="/contact">Contact us</a></nav>
  <nav aria-label="Bikes"><h2>Covers by bike</h2>${Object.entries(BIKES).map(([k, b]) => `<a href="/${k}">${b.name}</a>`).join('')}</nav>
  ${ways().length ? `<nav aria-label="Contact"><h2>Talk to us</h2>${ways().join('')}</nav>` : ''}<div class="news"><h2>New designs by email</h2><form id="nl"><div class="join"><input type="email" name="email" required aria-label="Email address" placeholder="Email address" autocomplete="email"><button class="btn" type="submit">Join</button></div><p class="err" role="alert"></p></form></div>
</div><div class="wrap fine">© ${new Date().getFullYear()} ${SITE.name}. An independent shop, not affiliated with or endorsed by ${SITE.maker}. Bike names belong to their owner and are used only to show which bike a cover is for. <a href="/credits">Photo credits</a></div>`;
form('#nl', async (d, f) => { await post('/api/subscribe', d); f.reset(); toast('You are on the list.'); });

/* ---------- routing ---------- */
const VIEWS = { '/checkout': checkout, '/track': trackOrder, '/contact': contact, '/prebook': prebook };
function route(moved) {
  clearInterval(landingTimer);
  const u = new URL(location.href);
  let path = u.pathname.replace(/\/$/, '') || '/';
  if (path === '/shop') { // general "shop" links go to the last bike looked at
    const b = lastBike();
    path = b ? `/${b}/shop` : '/';
    history.replaceState(null, '', path);
  }
  const [, a, b, c, extra] = path.split('/');
  if (isBike(a)) setBike(a); else bike = path === '/' ? null : lastBike();

  document.title = metaFor(path).title;
  document.body.classList.toggle('focus', path === '/prebook'); // the ad page keeps people on the form
  track('track', 'PageView');
  $('.bar nav').innerHTML = (bike ? `<a href="/${bike}">Home</a><a href="/${bike}/shop">Shop now</a>` : '')
    + '<a href="/about">About us</a><a href="/contact">Contact us</a><a href="/track">Track order</a>' + (bike ? '<a class="only-m" href="/">Change bike</a>' : '');
  const chip = $('.chip');
  chip.hidden = !bike;
  chip.innerHTML = bike ? `${BIKES[bike].name} <span>Change bike</span>` : '';
  $('#find').hidden = !bike;

  if (path === '/') landing();
  else if (isBike(a) && !b) home();
  else if (isBike(a) && b === 'shop' && !c) shop();
  else if (isBike(a) && b === 'product' && c && !extra) product(c, u.searchParams);
  else if (Object.hasOwn(VIEWS, path)) VIEWS[path]();
  else if (!b && pageOf(a)) { const [title, html] = pageOf(a); main.innerHTML = `<div class="wrap page prose"><h1>${title}</h1>${html}</div>`; }
  else missing();
  for (const l of document.querySelectorAll('.bar nav a')) {
    if (l.pathname === path) l.setAttribute('aria-current', 'page'); else l.removeAttribute('aria-current');
  }
  $('.bar nav').classList.remove('on');
  $('#menu').setAttribute('aria-expanded', 'false');
  for (const d of [cartEl, searchEl]) if (d.open) d.close();
  if (moved) { scrollTo({ top: 0, behavior: 'instant' }); main.focus({ preventScroll: true }); }
}

document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (a && a.origin === location.origin && !a.hash && !a.target && e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) {
    e.preventDefault();
    history.pushState(null, '', a.href);
    route(true);
    return;
  }
  if (e.target === cartEl || e.target === searchEl) { e.target.close(); return; }
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.close !== undefined) b.closest('dialog').close();
  if (b.dataset.q) {
    const [n, d] = b.dataset.q.split(',').map(Number);
    cart[n].qty = Math.min(10, cart[n].qty + d);
    if (cart[n].qty < 1) cart.splice(n, 1);
    cartChanged();
    $(`[data-q="${n},${d}"]`, cartEl)?.focus();
  }
  if (b.dataset.rm) { cart.splice(+b.dataset.rm, 1); cartChanged(); }
});
$('#menu').onclick = () => $('#menu').setAttribute('aria-expanded', $('.bar nav').classList.toggle('on'));
$('#cartbtn').onclick = openCart;
$('#find').onclick = () => {
  searchEl.innerHTML = `<div class="dh"><h2>Search</h2><button class="ico" data-close aria-label="Close search">${X}</button></div>
    <div class="db"><label class="f"><span>Design name</span><input type="search" id="sq" autocomplete="off"></label><div id="sr"></div></div>`;
  const draw = () => {
    const v = $('#sq').value.trim().toLowerCase();
    $('#sr').innerHTML = productsFor(bike).filter(p => `${p.name} ${p.blurb}`.toLowerCase().includes(v))
      .map(p => `<div class="li"><div>${pic(p.id, p.text, p.name, bike)}</div><div><h3><a href="/${bike}/product/${p.id}">${esc(p.name)}</a></h3><p>${tk(p.price)}</p></div></div>`).join('') || '<p class="empty">No designs match that.</p>';
  };
  $('#sq').oninput = draw;
  draw();
  searchEl.showModal();
  $('#sq').focus();
};
addEventListener('popstate', () => route(true));
save();
route();
