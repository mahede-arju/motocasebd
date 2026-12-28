// What the shop starts with. The owner changes prices, stock, offers, contact details and designs in the admin panel;
// those changes are kept in the database and laid over these values by applySettings, on the server and in the browser.

export const THEMES = { asphalt: 'Dark and yellow', green: 'Green and red', red: 'White and red' };
export const SITE = {
  name: 'MotocaseBD', maker: 'Royal Enfield', theme: 'asphalt',
  phone: '', whatsapp: '', email: '', instagram: '', facebook: '', address: '', // hidden on the site while empty
  notice: '',                  // text for the bar at the top; the offer is shown when this is empty
  open: true, closedNote: '',  // open: false stops new orders
  prebook: { open: true, offer: 'Prebook now and get ৳500 off when we launch.', launch: '' }, // the /prebook page for ads
  pixel: '',                    // Meta Pixel ID for Facebook and Instagram ads; empty means no tracking
  offer: { minQty: 2, amount: 1500 }, // once per order; amount 0 turns it off
  delivery: { dhaka: { label: 'Inside Dhaka', fee: 80 }, outside: { label: 'Outside Dhaka', fee: 150 } },
  pages: {},
};

// One site per bike, at /hunter, /classic, /bullet and /meteor.
// designs = what is sold for that bike, in order. The first one is the bike's main design.
export const BIKES = {
  hunter:  { short: 'Hunter',  name: 'Hunter 350',  panel: '#ffc800', ink: '#111', title: ['Your Hunter.', 'Your words.'],
    designs: ['trickster-horns', 'gamma-claw', 'thunder-strike', 'crimson-spider', 'arc-reactor', 'night-wings', 'panther-claw', 'symbiote-spider'] },
  classic: { short: 'Classic', name: 'Classic 350', panel: '#8fb39b', ink: '#111', title: ['Your Classic.', 'Your name.'],
    designs: ['night-wings', 'arc-reactor', 'trickster-horns', 'symbiote-spider', 'thunder-strike', 'crimson-spider', 'gamma-claw', 'panther-claw'] },
  bullet:  { short: 'Bullet',  name: 'Bullet 350',  panel: '#8a1c22', ink: '#fff', title: ['Your Bullet.', 'Signed by you.'],
    designs: ['arc-reactor', 'symbiote-spider', 'night-wings', 'trickster-horns', 'crimson-spider', 'thunder-strike', 'panther-claw', 'gamma-claw'] },
  meteor:  { short: 'Meteor',  name: 'Meteor 350',  panel: '#4a58c9', ink: '#fff', title: ['Your Meteor.', 'Your story.'],
    designs: ['thunder-strike', 'panther-claw', 'crimson-spider', 'night-wings', 'gamma-claw', 'arc-reactor', 'symbiote-spider', 'trickster-horns'] },
};

// text = how the text tool starts for that design. line1 is empty, so covers show the artwork alone until the customer types.
export const PRODUCTS = [
  { id: 'arc-reactor', shade: '#5f0a10', name: 'Arc Reactor', price: 5999, was: 7500, stock: true,
    blurb: 'Deep red and gold panels with a glowing blue ring around the fuel cap.',
    headline: 'Power on', text: { line1: '', color: '#ffe14d', font: 'royal', place: 'sides' } },
  { id: 'crimson-spider', shade: '#5c0a10', name: 'Crimson Spider', price: 5999, was: 7500, stock: true,
    blurb: 'A black spider over red webbing, with its legs running down both sides.',
    headline: 'Eight legs, two wheels', text: { line1: '', color: '#ffffff', font: 'royal', place: 'sides' } },
  { id: 'gamma-claw', shade: '#1d4a14', name: 'Gamma Claw', price: 5499, was: 6999, stock: true,
    blurb: 'Three black claw marks edged in purple, torn through bright green.',
    headline: 'Leave a mark', text: { line1: '', color: '#ffffff', font: 'royal', place: 'sides' } },
  { id: 'night-wings', shade: '#30343b', name: 'Night Wings', price: 5499, was: 6999, stock: true,
    blurb: 'Steel-grey wings spread around the cap on gloss black.',
    headline: 'Made for the night shift', text: { line1: '', color: '#ffe14d', font: 'royal', place: 'sides' } },
  { id: 'panther-claw', shade: '#2b1a5c', name: 'Panther Claw', price: 5499, was: 6999, stock: true,
    blurb: 'Glowing violet slashes over a dark honeycomb pattern.',
    headline: 'Quiet, then quick', text: { line1: '', color: '#ffffff', font: 'royal', place: 'sides' } },
  { id: 'symbiote-spider', shade: '#26282c', name: 'Symbiote Spider', price: 5999, was: 7500, stock: true,
    blurb: 'The spider in white on solid black. High contrast from every side.',
    headline: 'The dark one', text: { line1: '', color: '#ffffff', font: 'royal', place: 'sides' } },
  { id: 'thunder-strike', shade: '#14294d', name: 'Thunder Strike', price: 5499, was: 6999, stock: true,
    blurb: 'One bright bolt, nose to tail, on midnight blue.',
    headline: 'Struck once', text: { line1: '', color: '#ffffff', font: 'royal', place: 'sides' } },
  { id: 'trickster-horns', shade: '#0a3f2a', name: 'Trickster Horns', price: 5999, was: 7500, stock: true,
    blurb: 'Gold horns curling out of the fuel cap on deep green.',
    headline: 'Up to no good', text: { line1: '', color: '#ffe14d', font: 'royal', place: 'sides' } },
];

// w = rough width of one character relative to font size, used to keep text on the cover. space and gap = extra room between letters and between words.
// Royal: MotocaseBD Royal (public/fonts). R, O, Y, A, L, E, N, F, I and D are traced from the Royal Enfield lettering;
// the other letters and the numbers were drawn to match. "Ro", "ld" and a word-starting E join up as in that lettering.
export const FONTS = {
  royal:    { label: 'Royal',   css: "'MotocaseBD Royal','Cinzel Decorative','Baloo Da 2',serif", w: 0.78 },
  anton:    { label: 'Block',   css: "'Anton','Baloo Da 2',sans-serif", w: 0.52 },
  bebas:    { label: 'Tall',    css: "'Bebas Neue','Baloo Da 2',sans-serif", w: 0.44 },
  blackops: { label: 'Stencil', css: "'Black Ops One','Baloo Da 2',sans-serif", w: 0.7 },
  marker:   { label: 'Marker',  css: "'Permanent Marker','Baloo Da 2',cursive", w: 0.7 },
  pacifico: { label: 'Script',  css: "'Pacifico','Baloo Da 2',cursive", w: 0.62 },
  baloo:    { label: 'বাংলা',    css: "'Baloo Da 2',sans-serif", w: 0.66, weight: 700 },
};
export const COLORS = { '#ffffff': 'White', '#111111': 'Black', '#ce1111': 'Red', '#ffe14d': 'Yellow',
  '#f6edd6': 'Cream', '#1fa35b': 'Green', '#c9ced6': 'Silver', '#1f6fff': 'Blue' };
export const PLACES = {
  top:    { label: 'Above cap', y: 92,  width: 110, max: 34 },
  middle: { label: 'Below cap', y: 345, width: 140, max: 56 },
  low:    { label: 'Tail',      y: 452, width: 104, max: 40 },
  sides:  { label: 'Both sides', y: 250, width: 236, max: 70, sides: true },
};
export const LIMITS = { line1: 14, line2: 22 };

const cleanLine = (v, max) =>
  [...String(v ?? '').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '')].slice(0, max).join('');

export function cleanCustom(c = {}) {
  c = c && typeof c === 'object' ? c : {};
  const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d);
  return {
    line1: cleanLine(c.line1, LIMITS.line1),
    line2: cleanLine(c.line2, LIMITS.line2),
    font: Object.hasOwn(FONTS, c.font) ? c.font : 'anton',
    color: Object.hasOwn(COLORS, c.color) ? c.color : '#ffffff',
    place: Object.hasOwn(PLACES, c.place) ? c.place : 'middle',
    size: num(c.size, 50, 100, 100),
    tilt: num(c.tilt, -20, 20, 0),
  };
}

/* ---------- the owner's changes ---------- */
const START = structuredClone({ SITE, BIKES, PRODUCTS });
export const isBuiltIn = id => START.PRODUCTS.some(p => p.id === id);
export const pictures = new Map(); // designs the owner uploaded: id to { art, shade }
export function applySettings({ site = {}, products = {}, bikes = {}, pages = {} } = {}) {
  const base = structuredClone(START), { fees = {}, ...rest } = site;
  Object.assign(SITE, base.SITE, rest, { pages });
  for (const k in SITE.delivery) if (Number.isInteger(fees[k])) SITE.delivery[k].fee = fees[k];
  PRODUCTS.splice(0, PRODUCTS.length, ...base.PRODUCTS.map(p => ({ ...p, ...products[p.id] })));
  for (const [id, p] of Object.entries(products)) if (p.art) { PRODUCTS.push({ id, ...p }); pictures.set(id, { art: p.art, shade: p.shade }); }
  for (const k in BIKES) BIKES[k].designs = (bikes[k] || base.BIKES[k].designs).filter(findProduct);
}

export const findProduct = id => PRODUCTS.find(p => p.id === id);
export const isBike = b => typeof b === 'string' && Object.hasOwn(BIKES, b);
export const sells = (bike, id) => isBike(bike) && BIKES[bike].designs.includes(id);
export const productsFor = bike => BIKES[bike].designs.map(findProduct);

export function totals(items, zone) {
  const qty = items.reduce((n, i) => n + i.qty, 0);
  const subtotal = items.reduce((n, i) => n + i.qty * findProduct(i.id).price, 0);
  const discount = qty >= SITE.offer.minQty ? Math.min(SITE.offer.amount, subtotal) : 0;
  const delivery = zone && Object.hasOwn(SITE.delivery, zone) ? SITE.delivery[zone].fee : 0;
  return { qty, subtotal, discount, delivery, total: subtotal - discount + delivery };
}
