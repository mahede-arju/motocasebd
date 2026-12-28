// Realistic covers: a 3D shell per tank shape, lit like a studio product photo, and the same design fitted to the bike photo.
import * as T from '/vendor/three.module.min.js';
import { artSVG, layout, marked } from './art.js';
import { pictures } from './catalog.js';
import { PHOTOS } from './photos.js';

/* ---------- flat design + text ---------- */
const arts = new Map();
const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = no; i.src = src; });
// A design the owner uploaded: as tall as the cover, in the middle, on its side colour. 1800 x 1680 pixels covers everything.
async function uploaded({ art, shade }) {
  const i = await picture(art), c = document.createElement('canvas'), x = c.getContext('2d'), w = 1680 * i.naturalWidth / i.naturalHeight; c.width = 1800; c.height = 1680;
  x.fillStyle = shade; x.fillRect(0, 0, 1800, 1680); x.imageSmoothingQuality = 'high'; x.drawImage(i, 900 - w / 2, 0, w, 1680); return c;
}
// A built-in design as plain pixels. Drawing from the SVG itself makes Firefox redraw all of it for every row in wrap(), which freezes the page.
async function drawn(design, cap, mark) {
  const i = await picture('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(artSVG(design, cap, mark))), c = document.createElement('canvas'); c.width = 1800; c.height = 1680;
  c.getContext('2d').drawImage(i, 0, 0, 1800, 1680); return c;
}
// The design laid round one bike's tank: true to size over the top, running on down the sides, with the emblem moved to where the fuel cap is.
async function wrap(design, bike, mark) {
  const f = FORMS[bike], S = 3, FIT = 2.85, tall = capTall(f), cap = 20 + f.cap * LONG, c = document.createElement('canvas'), x = c.getContext('2d'); // FIT = artwork pixels per unit of tank
  const own = pictures.get(design), img = own ? await uploaded(own) : await drawn(design, [43 * FIT, tall * 3], mark);
  const down = [[0, 0], [20, 60], [cap - tall * 1.1, 525 - tall * 3.3], [cap + tall * 1.1, 525 + tall * 3.3], [540, 1620], [560, 1679]];
  c.width = 400 * S; c.height = 560 * S; x.imageSmoothingQuality = 'high';
  for (let y = 0; y < c.height; y++) { const u = (y + .5) / S, half = Math.min(900, 200 / ARC * slice(f, Math.min(1, Math.max(0, (u - 20) / LONG))).len.at(-1) * FIT); x.drawImage(img, 900 - half, Math.min(1678, Math.max(0, curve(down, u) - .5)), half * 2, 1, 0, y, c.width, 1); }
  return c;
}
function loadArt(design, bike, mark) {
  const k = [design, bike, mark, pictures.get(design)?.art, pictures.get(design)?.shade].join();
  if (!arts.has(k)) { const p = wrap(design, bike, mark); arts.set(k, p); p.catch(() => arts.delete(k)); }
  return arts.get(k);
}
export async function flat(design, custom, bike, scale = 3) {
  const img = await loadArt(design, bike, marked(design, custom)), l = custom ? layout(custom) : { lines: [] };
  const font = size => `${l.weight} ${size}px ${l.font}`;
  if (l.lines.length) await document.fonts.load(font(40), l.lines.map(t => t.s).join('')).catch(() => {});
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  c.width = 400 * scale; c.height = 560 * scale;
  x.drawImage(img, 0, 0, c.width, c.height);
  x.scale(scale, scale);
  Object.assign(x, { textAlign: 'center', lineJoin: 'round', fillStyle: l.color, strokeStyle: l.edge });
  for (const t of l.lines) {
    x.save(); x.translate(t.x, t.y); x.rotate(t.turn * Math.PI / 180); x.scale(1, t.squash); x.font = font(t.size); x.lineWidth = t.size * .07;
    x.strokeText(t.s, 0, t.dy); x.fillText(t.s, 0, t.dy); x.restore();
  }
  return c;
}

/* ---------- 3D shell ---------- */
// Tank shapes, front (0) to tail (1), as parts of the tank length, measured by eye from pictures of the bikes. `top` and `low`
// are the side outline and meet at the nose and tail, `wide` is half the width seen from above, `notch` is the cut for the
// handlebar neck (half width, depth), `dish` the knee recess (start, depth, upper edge). Drawings, not cutting templates.
const FORMS = {
  hunter: { cap: .407, drop: .17, spine: 5, notch: [.129, .1],
    top: [[0, 0.208], [0.005, 0.246], [0.024, 0.289], [0.047, 0.324], [0.077, 0.362], [0.103, 0.383], [0.163, 0.403], [0.193, 0.415], [0.268, 0.429], [0.343, 0.435], [0.388, 0.437], [0.455, 0.432], [0.53, 0.418], [0.605, 0.401], [0.68, 0.376], [0.755, 0.345], [0.83, 0.312], [0.905, 0.268], [0.95, 0.231], [0.977, 0.192], [0.986, 0.138], [0.993, 0.092], [1, 0.065]],
    low: [[0, 0.208], [0.005, 0.165], [0.024, 0.123], [0.047, 0.08], [0.08, 0.042], [0.118, 0.019], [0.163, 0.002], [0.23, 0], [0.493, 0.005], [0.707, 0.005], [0.868, 0.002], [0.92, 0.008], [0.965, 0.026], [0.988, 0.046], [1, 0.065]],
    wide: [[0, .129], [.04, .172], [.083, .207], [.155, .262], [.27, .318], [.414, .341], [.573, .312], [.716, .268], [.875, .216], [.96, .17], [1, .122]],
    dish: [.41, 17, [[.41, .25], [.44, .305], [.48, .33], [.54, .347], [.61, .344], [.69, .325], [.78, .288], [.88, .236], [.96, .165], [1, .1]]] },
  classic: { cap: .38, drop: 0, spine: 0, notch: [.115, .075],
    top: [[0, 0.222], [0.00197, 0.257], [0.0069, 0.293], [0.0207, 0.332], [0.0454, 0.372], [0.073, 0.402], [0.105, 0.425], [0.144, 0.444], [0.203, 0.46], [0.243, 0.467], [0.302, 0.469], [0.361, 0.468], [0.42, 0.464], [0.479, 0.457], [0.519, 0.449], [0.558, 0.438], [0.598, 0.426], [0.637, 0.412], [0.677, 0.396], [0.716, 0.377], [0.755, 0.359], [0.795, 0.335], [0.834, 0.311], [0.874, 0.283], [0.913, 0.25], [0.943, 0.224], [0.966, 0.19], [0.984, 0.155], [0.996, 0.121], [1, 0.0937]],
    low: [[0, 0.222], [0.00197, 0.184], [0.0118, 0.145], [0.0256, 0.111], [0.0454, 0.0819], [0.069, 0.0582], [0.105, 0.0325], [0.144, 0.0158], [0.183, 0.00789], [0.223, 0.00296], [0.282, 0.000592], [0.341, 0], [0.46, 0.000986], [0.538, 0.00296], [0.617, 0.00592], [0.696, 0.00986], [0.775, 0.0128], [0.854, 0.0168], [0.893, 0.0217], [0.933, 0.0316], [0.963, 0.0444], [0.982, 0.0621], [0.994, 0.0799], [1, 0.0937]],
    wide: [[0, .115], [.04, .17], [.1, .235], [.2, .3], [.33, .327], [.46, .315], [.6, .275], [.74, .222], [.87, .17], [.95, .135], [1, .1]] },
  bullet: { cap: .335, drop: 0, spine: 0, notch: [.118, .075],
    top: [[0, 0.235], [0.003, 0.283], [0.017, 0.326], [0.045, 0.37], [0.073, 0.398], [0.117, 0.42], [0.184, 0.443], [0.248, 0.454], [0.303, 0.458], [0.383, 0.452], [0.462, 0.435], [0.542, 0.416], [0.621, 0.394], [0.701, 0.362], [0.78, 0.321], [0.82, 0.295], [0.859, 0.265], [0.899, 0.231], [0.939, 0.189], [0.971, 0.148], [0.988, 0.112], [1, 0.084]],
    low: [[0, 0.235], [0.002, 0.18], [0.014, 0.124], [0.033, 0.084], [0.065, 0.051], [0.105, 0.023], [0.145, 0.013], [0.192, 0.008], [0.303, 0.007], [0.542, 0.007], [0.661, 0.005], [0.74, 0.002], [0.82, 0], [0.883, 0.003], [0.939, 0.017], [0.979, 0.041], [0.994, 0.062], [1, 0.084]],
    wide: [[0, .118], [.04, .178], [.1, .24], [.2, .295], [.34, .315], [.5, .303], [.64, .272], [.78, .225], [.89, .175], [.96, .138], [1, .1]] },
  meteor: { cap: .33, drop: 0, spine: 3, notch: [.118, .08],
    top: [[0, 0.298], [0.00304, 0.336], [0.00912, 0.359], [0.0172, 0.377], [0.0314, 0.397], [0.0496, 0.416], [0.074, 0.443], [0.0942, 0.461], [0.114, 0.474], [0.135, 0.485], [0.165, 0.497], [0.196, 0.505], [0.236, 0.51], [0.287, 0.509], [0.337, 0.504], [0.398, 0.494], [0.439, 0.486], [0.499, 0.469], [0.581, 0.44], [0.662, 0.399], [0.743, 0.355], [0.824, 0.3], [0.884, 0.253], [0.925, 0.218], [0.945, 0.198], [0.966, 0.174], [0.982, 0.15], [0.992, 0.128], [0.998, 0.0993], [1, 0.075]],
    low: [[0, 0.298], [0.00304, 0.257], [0.00709, 0.237], [0.0132, 0.217], [0.0233, 0.184], [0.0334, 0.159], [0.0537, 0.12], [0.074, 0.0871], [0.0942, 0.0628], [0.114, 0.0466], [0.135, 0.0365], [0.165, 0.0274], [0.196, 0.0233], [0.236, 0.0203], [0.287, 0.0162], [0.337, 0.0122], [0.398, 0.00912], [0.54, 0.00405], [0.621, 0.00101], [0.783, 0], [0.864, 0], [0.925, 0.00507], [0.955, 0.0132], [0.976, 0.0243], [0.99, 0.0385], [0.998, 0.0567], [1, 0.075]],
    wide: [[0, .118], [.04, .18], [.1, .25], [.2, .318], [.32, .345], [.46, .332], [.6, .285], [.74, .228], [.87, .172], [.95, .135], [1, .1]] },
};
const LONG = 520, MID = 200, ARC = 185;
const ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function curve(k, x) { // smooth line through the points without overshooting
  let i = 0; while (i < k.length - 2 && x > k[i + 1][0]) i++;
  const d = n => (k[n + 1][1] - k[n][1]) / (k[n + 1][0] - k[n][0]), m = n => { if (n <= 0) return d(0); if (n >= k.length - 1) return d(k.length - 2); const a = d(n - 1), b = d(n); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const [x0, y0] = k[i], [x1, y1] = k[i + 1], h = x1 - x0, t = Math.min(1, Math.max(0, (x - x0) / h)), u = t * t, c = u * t;
  return y0 * (2 * c - 3 * u + 1) + h * m(i) * (c - 2 * u + t) + y1 * (3 * u - 2 * c) + h * m(i + 1) * (c - u);
}
// Same, for an outline that closes with a round end: near 0 and 1 it follows an arc instead of a straight line.
const bend = s => Math.acos(1 - 2 * Math.min(1, Math.max(0, s))) / Math.PI;
const round = (k, s) => curve(k.bent ||= k.map(([x, y]) => [bend(x), y]), bend(s));
// One slice across the tank: points from the crown down to the lower edge, for the right half.
function slice(f, s) {
  const top = round(f.top, s) * LONG, low = round(f.low, s) * LONG, w = round(f.wide, s) * LONG, belly = low + (top - low) * .36, out = [], n = 96,
    full = 1 - .44 * (1 - ease(0, .42, s)) - .3 * ease(.78, 1, s); // squarer shoulders at the nose and tail, rounder in the middle
  for (let i = 0; i <= n; i++) {
    const t = i / n; let x, z;
    if (t < .74) { const a = t / .74 * Math.PI / 2; x = w * Math.sin(a) ** (.88 * full); z = belly + (top - belly) * Math.max(0, Math.cos(a)) ** (.84 * full); }
    else { const k = (t - .74) / .26; x = w * (1 - .13 * k ** 2.2); z = belly + (low - belly) * k; }
    if (f.dish) { // oval recess for the knee, cut into the flank only
      const [from, deep, line] = f.dish, y = z / LONG, bottom = low / LONG, d = s <= from ? 0 : deep * ease(0, .05, curve(line, s) - y) * ease(from, from + .09, s - Math.max(0, line[0][1] - y)) * ease(bottom - .01, bottom + .13, y) * (1 - .85 * ease(.8, 1, s));
      x -= d;
    }
    if (f.spine) z += f.spine * (1 - ease(.115, .15, x / LONG)) * ease(.12, .32, s) * (1 - ease(.7, .95, s)); // raised centre between two crown lines
    out.push([x, z]);
  }
  const len = [0]; for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { out, len, top, low };
}
const shells = new Map();
function shell(bike) {
  if (shells.has(bike)) return shells.get(bike);
  const f = FORMS[bike], NY = 260, NX = 170, lift = LONG * .24, slices = Array.from({ length: NY + 1 }, (_, i) => slice(f, (1 - Math.cos(i / NY * Math.PI)) / 2));
  const mix = (s, read) => { const g = bend(s) * NY, a = Math.min(NY - 1, Math.floor(g)), p = read(slices[a]), r = read(slices[a + 1]); return p.map((v, i) => v + (r[i] - v) * (g - a)); };
  const between = (list, v, get) => { let lo = 0, hi = list.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (get(list[m]) <= v) lo = m; else hi = m; } return [lo, hi, Math.min(1, Math.max(0, (v - get(list[lo])) / ((get(list[hi]) - get(list[lo])) || 1)))]; };
  // position on the shell for a point of the flat design: x runs round the tank, y runs front to tail
  const spot = (u, y) => {
    let s = Math.min(1, Math.max(0, (y - 20) / LONG)); const side = u < MID ? -1 : 1, q = Math.min(1, Math.abs(u - MID) / ARC);
    let [x, z, row] = mix(s, S => { const [lo, hi, k] = between(S.len, q * S.len.at(-1), v => v), a = S.out[lo], b = S.out[hi]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, lo + k]; });
    const [wide, deep] = f.notch, r = x / LONG / wide;
    if (r < 1 && row < 71) { // slide the crown back behind a U-shaped edge
      s += deep * (1 - r * r) ** .8 * (1 - ease(0, .38, s));
      [z] = mix(s, S => { const half = S.out.slice(0, 71), [lo, hi, k] = between(half, x, v => v[0]); return [half[lo][1] + (half[hi][1] - half[lo][1]) * k]; });
    }
    return { x: side * x, z, s };
  };
  const at = (u, y) => { const p = spot(u, y); return [p.x, 260 - p.s * LONG, p.z - lift]; };
  // where that point sits in a side photo of the tank: along it, and down from its top edge
  const photo = (u, y) => { const p = spot(u, y), [top, low] = mix(p.s, S => [S.top, S.low]); return [p.s, top - low < 1 ? .5 : Math.min(1, Math.max(0, (top - p.z) / (top - low)))]; };
  const pos = [], uv = [], idx = [], X = i => MID - ARC + 2 * ARC * i / NX, Y = j => 20 + LONG * (1 - Math.cos(j / NY * Math.PI)) / 2;
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    pos.push(...at(X(i), Y(j))); uv.push(X(i) / 400, 1 - Y(j) / 560);
    if (j < NY && i < NX) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const mesh = (p, t, ix) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (t) g.setAttribute('uv', new T.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  const tube = (p, r) => { const v = []; for (const a of p) { const b = new T.Vector3(...a); if (!v.length || (b.distanceTo(v.at(-1)) > 4 && b.distanceTo(v[0]) > 4)) v.push(b); } return new T.TubeGeometry(new T.CatmullRomCurve3(v, true, 'centripetal'), 600, r, 12, true); }, edge = [], E = 80, end = (i, y) => { const p = at(X(i * NX / E), y); if (Math.abs(p[0]) <= Math.abs(at(X(0), y)[0]) + .01) edge.push(p); }; // skips the tucked-in corners
  for (let i = 0; i <= E; i++) end(i, 20);
  for (let j = 1; j <= E; j++) edge.push(at(MID + ARC, Y(j * NY / E)));
  for (let i = E - 1; i >= 0; i--) end(i, 20 + LONG);
  for (let j = E - 1; j > 0; j--) edge.push(at(MID - ARC, Y(j * NY / E)));
  // chrome filler cap, moulded to the tank: outer ring, groove, raised lid
  const ring = capLine(f, 96), cy = 20 + f.cap * LONG, cp = [], ci = [], steps = [[1.02, -1], [1, 3], [.95, 5.5], [.86, 5.5], [.79, 3], [.75, -1], [.71, -1], [.68, 3], [.63, 6.5], [.56, 8.5], [.42, 10.5], [.28, 11.8], [.14, 12.5], [0, 12.7]];
  steps.forEach(([k, up], r) => ring.forEach(([x, y], i) => { const p = at(MID + (x - MID) * k, cy + (y - cy) * k); cp.push(p[0], p[1], p[2] + up); if (r) { const n = ring.length, a = (r - 1) * n + i, b = (r - 1) * n + (i + 1) % n; ci.push(a, b, a + n, b, b + n, a + n); } }));
  const lid = mesh(cp, null, ci); if (lid.attributes.normal.getZ(5 * 96) < 0) { for (let i = 0; i < ci.length; i += 3) [ci[i], ci[i + 1]] = [ci[i + 1], ci[i]]; lid.setIndex(ci); lid.computeVertexNormals(); }
  // inside of the opening at the handlebar neck, in the tank's own paint
  const wp = [], wu = [], wi = [], R = 4; for (let k = 0; k <= R; k++) for (let i = 0; i <= NX; i++) { const p = at(X(i), 20), t = k / R; wp.push(p[0] * (1 - .16 * t), p[1] - 150 * t, p[2] - 26 * t); wu.push(X(i) / 400, 1 - 60 / 560); if (k < R && i < NX) { const a = k * (NX + 1) + i, b = a + NX + 1; wi.push(a, a + 1, b, a + 1, b + 1, b); } }
  const s = { geo: mesh(pos, uv, idx), neck: mesh(wp, wu, wi), rim: tube(edge, 4.5), lip: tube(ring.map(([x, y]) => at(x, y)), 3), lid, photo, mask: capMask(f) };
  shells.set(bike, s);
  return s;
}
// Teardrop opening for the fuel cap, wide end to the front.
const capTall = f => f.drop ? 58 : 46;
const capLine = (f, n, half = 43 / slice(f, f.cap).len.at(-1) * ARC) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, y = -Math.cos(a), h = capTall(f); return [MID + half * Math.sin(a) * (1 - f.drop * y), 20 + f.cap * LONG + h * y]; });
function capMask(f) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 800; c.height = 1120; x.scale(2, 2);
  x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 560); x.fillStyle = '#000'; x.beginPath(); for (const p of capLine(f, 120)) x.lineTo(...p); x.fill();
  return skin(c, false);
}

// Texture with its smaller copies made here: some Intel graphics now and then fail to make them, which leaves holes in the tank.
function skin(canvas, colour = true) {
  const t = new T.CanvasTexture(canvas); t.mipmaps = [canvas];
  for (let c = canvas; c.width > 1 || c.height > 1;) { const d = document.createElement('canvas'); d.width = Math.max(1, c.width >> 1); d.height = Math.max(1, c.height >> 1); d.getContext('2d').drawImage(c, 0, 0, d.width, d.height); t.mipmaps.push(c = d); }
  t.generateMipmaps = false;
  if (colour) { t.colorSpace = T.SRGBColorSpace; t.anisotropy = gl.capabilities.getMaxAnisotropy(); }
  return t;
}
let gl, scene, cam, group, paint, inside, trim, metal, wall;
function setup() {
  if (gl) return;
  gl = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  gl.toneMapping = T.NeutralToneMapping; gl.toneMappingExposure = 1;
  scene = new T.Scene();
  // studio: grey room with softboxes that show up as the reflections
  const room = new T.Scene(), box = (w, h, x, y, z, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  room.add(new T.Mesh(new T.SphereGeometry(40, 32, 16), new T.MeshBasicMaterial({ color: new T.Color(.34, .35, .37), side: T.BackSide })));
  box(3, 22, -23, 3, 9, 8); box(3, 18, 19, 2, 9, 6); box(18, 5, 0, 20, 12, 6); box(24, 3, 0, -18, 10, 1.2); box(9, 9, 6, 9, 24, 1.6);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(room, .015).texture; pm.dispose();
  const key = new T.DirectionalLight(0xffffff, 1.5); key.position.set(-500, 700, 900); scene.add(key);
  cam = new T.PerspectiveCamera(22, .8, 100, 5000); cam.position.set(0, 0, 1660);
  paint = new T.MeshPhysicalMaterial({ roughness: .42, metalness: 0, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: .85, alphaTest: .5 });
  metal = new T.MeshPhysicalMaterial({ color: 0xf2f4f6, metalness: 1, roughness: .1, envMapIntensity: 2.1 });
  inside = new T.MeshStandardMaterial({ color: 0x17181a, roughness: .95, side: T.BackSide, envMapIntensity: .4, alphaTest: .5 });
  trim = new T.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: .5, clearcoat: .3, envMapIntensity: .8 });
  wall = new T.MeshStandardMaterial({ color: 0x8a8a8a, roughness: .7, side: T.DoubleSide, envMapIntensity: .5 });
  group = new T.Group(); scene.add(group);
}
export const REST = { x: -.2, y: -.62, z: .12 };
export const VIEWS = { angle: REST, turn: { x: -.82, y: 0, z: .62 }, top: { x: -.04, y: 0, z: 0 }, left: { x: -1.5, y: 0, z: Math.PI / 2 }, right: { x: -1.5, y: 0, z: -Math.PI / 2 } };

// Draws the cover, or, with `before`, the bare tank to the left of the slider and the cover to the right of it.
function draw(target, bike, tex, turn, w, h, before, cut = 0) {
  setup();
  const s = shell(bike), x = Math.round(w * cut);
  gl.setPixelRatio(1); gl.setSize(w, h, false); cam.aspect = w / h; cam.position.z = (cam.aspect > 1 ? 1560 : 1780) * Math.max(1, .8 / cam.aspect); cam.updateProjectionMatrix();
  group.rotation.set(turn.x, turn.y, turn.z);
  gl.setScissorTest(!!before);
  const pass = (map, bare, from, wide) => {
    if (wide <= 0) return;
    group.clear();
    paint.map = map; paint.alphaMap = bare ? null : s.mask; inside.alphaMap = bare ? null : s.mask; paint.needsUpdate = inside.needsUpdate = true;
    group.add(new T.Mesh(s.geo, paint), new T.Mesh(s.geo, inside));
    if (bare) { wall.map = map; wall.needsUpdate = true; group.add(new T.Mesh(s.lid, metal), new T.Mesh(s.neck, wall)); } else group.add(new T.Mesh(s.rim, trim), new T.Mesh(s.lip, trim));
    if (before) gl.setScissor(from, 0, wide, h);
    gl.render(scene, cam);
  };
  if (before) pass(before, true, 0, x);
  pass(tex, false, x, w - x);
  target.width = w; target.height = h;
  target.getContext('2d').drawImage(gl.domElement, 0, 0);
}
const CROWN = { 'black-gold': '#cf8d5e', 'standard-black': '#d2b566', 'standard-maroon': '#dcae64' }; // Bullet colours with lines on top
// Factory paint of one bike colour, wrapped from the crown down both sides.
async function factory(bike, colour) {
  setup();
  const i = new Image(); i.src = `/img/bikes/${bike}-${colour}-paint.webp`; await i.decode();
  const c = document.createElement('canvas'), a = document.createElement('canvas'), W = 1600, H = 1120, U = 1280, V = 640; a.width = U; a.height = V * 2; c.width = W; c.height = H;
  const ax = a.getContext('2d', { willReadFrequently: true }), cx = c.getContext('2d'); ax.drawImage(i, 0, 0, U, V * 2);
  const src = ax.getImageData(0, 0, U, V * 2).data, out = cx.createImageData(W, H), { photo } = shell(bike), N = 8, GW = W / N + 1, half = W / 2, grid = [];
  for (let y = 0; y <= H; y += N) for (let x = 0; x <= W; x += N) grid.push(photo(x / 4, y / 2));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const gx = x / N | 0, gy = y / N | 0, fx = x / N - gx, fy = y / N - gy, g = gy * GW + gx, o = (y * W + x) * 4;
    const [u, v] = [0, 1].map(i => (grid[g][i] * (1 - fx) + grid[g + 1][i] * fx) * (1 - fy) + (grid[g + GW][i] * (1 - fx) + grid[g + GW + 1][i] * fx) * fy);
    const px = u * (U - 1), py = v * (V - 1), x0 = Math.min(U - 2, px | 0), y0 = Math.min(V - 2, py | 0), a = px - x0, b = py - y0, k = ((y0 + (x < half ? 0 : V)) * U + x0) * 4;
    for (let c = 0; c < 3; c++) out.data[o + c] = (src[k + c] * (1 - a) + src[k + 4 + c] * a) * (1 - b) + (src[k + U * 4 + c] * (1 - a) + src[k + U * 4 + 4 + c] * a) * b;
    out.data[o + 3] = 255;
  }
  cx.putImageData(out, 0, 0);
  if (CROWN[colour]) { // double line over the top of the tank, round the filler cap
    cx.setTransform(W / 400, 0, 0, H / 560, 0, 0); cx.strokeStyle = CROWN[colour];
    for (const [half, front, thick] of [[43, 121, 2.7], [36.5, 129, 1.3]]) { cx.lineWidth = thick; cx.beginPath(); cx.moveTo(MID - half, 560); cx.lineTo(MID - half, 205); cx.bezierCurveTo(MID - half, 150, MID - half * .62, front, MID, front); cx.bezierCurveTo(MID + half * .62, front, MID + half, 150, MID + half, 205); cx.lineTo(MID + half, 560); cx.stroke(); }
  }
  return skin(c);
}
async function texture(design, custom, bike) {
  setup();
  return skin(await flat(design, custom, bike));
}

let queue = Promise.resolve();
/** Draw one cover into a canvas. */
export function still(target, { design, custom, bike, turn = REST }, w = 560, h = 700) {
  const job = queue.then(async () => { const t = await texture(design, custom, bike); draw(target, bike, t, turn, w, h); t.dispose(); });
  queue = job.catch(() => {});
  return job;
}

/** A cover the customer can turn by dragging or with the arrow keys. */
export function viewer(target, opts) {
  let o = opts, tex, bare, cut = .5, want, turn = { ...(opts.colour ? VIEWS.turn : REST) }, busy = false, again = false, frame = 0;
  const size = () => { const r = target.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1); return [Math.max(2, Math.round(r.width * k)), Math.max(2, Math.round(r.height * k))]; };
  const paintNow = () => { frame = 0; if (tex && target.isConnected) draw(target, o.bike, tex, turn, ...size(), bare, cut); };
  const ask = () => { frame ||= requestAnimationFrame(paintNow); };
  const refresh = async () => {
    if (busy) { again = true; return; }
    busy = true;
    try { do { again = false; const t = await texture(o.design, o.custom, o.bike); tex?.dispose(); tex = t; paintNow(); } while (again); } finally { busy = false; }
  };
  const clamp = (v, a) => Math.max(-a, Math.min(a, v));
  let from = null;
  target.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY, turn.x, o.colour ? turn.z : turn.y]; target.setPointerCapture(e.pointerId); });
  target.addEventListener('pointermove', e => { if (!from) return; if (o.colour) turn.z = from[3] + (e.clientX - from[0]) * .01; else turn.y = clamp(from[3] + (e.clientX - from[0]) * .009, 1.35); turn.x = Math.max(-1.62, Math.min(o.colour ? 0 : .7, from[2] + (e.clientY - from[1]) * .006)); ask(); });
  for (const n of ['pointerup', 'pointercancel']) target.addEventListener(n, () => { from = null; });
  target.addEventListener('keydown', e => { const d = { ArrowLeft: -.15, ArrowRight: .15 }[e.key]; if (d) { e.preventDefault(); if (o.colour) turn.z += d; else turn.y = clamp(turn.y + d, 1.35); ask(); } });
  const watch = new ResizeObserver(() => { if (target.isConnected) ask(); else watch.disconnect(); });
  watch.observe(target);
  const stock = async colour => { want = colour; const t = await factory(o.bike, colour); if (want !== colour) { t.dispose(); return; } bare?.dispose(); bare = t; ask(); };
  return { ready: Promise.all([refresh(), o.colour ? stock(o.colour) : 0]), stock, wipe(v) { cut = v; ask(); }, look(name) { turn = { ...VIEWS[name] }; ask(); }, update(custom) { o = { ...o, custom }; return refresh(); } };
}

/* ---------- cover on the bike photo ---------- */
const lights = new Map();
function light(bike) {
  if (!lights.has(bike)) lights.set(bike, (async () => { const i = new Image(); i.src = `/img/bikes/${bike}-light.png`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height); })());
  return lights.get(bike);
}
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= .04045 ? i / 255 / 12.92 : ((i / 255 + .055) / 1.055) ** 2.4));
const GAM = Uint8ClampedArray.from({ length: 4097 }, (_, i) => { const v = i / 4096; return 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) + .5; });
export async function onBike(target, { design, custom, bike }) {
  const S = 2, [L, art] = await Promise.all([light(bike), flat(design, custom, bike, S)]), P = PHOTOS[bike]; // bikes facing left show the left side of the cover
  const A = art.getContext('2d').getImageData(0, 0, art.width, art.height).data, aw = art.width, { width: W, height: H } = L, out = new ImageData(W, H);
  for (let x = 0; x < W; x++) {
    const f0 = x / (W - 1), ay = 24 + 512 * (P.dir < 0 ? f0 : 1 - f0), row = Math.min(559 * S, Math.round(ay * S)) * aw, top = P.top[x], tall = Math.max(1, P.bot[x] - top);
    for (let y = 0; y < H; y++) {
      const i = (y * W + x) * 4, m = L.data[i + 2];
      if (!m) continue;
      const v = Math.min(1, Math.max(0, (y - top) / tall)), d = L.data[i] / 255 * 1.12, s = L.data[i + 1] / 510 * 1.25, edge = v > .955 ? .06 : 1, rgb = [0, 0, 0];
      for (const step of [-.375, -.125, .125, .375]) { // four looks per pixel, for smooth edges along the top
        const vv = Math.min(1, Math.max(0, (y + step - top) / tall)), ax = (MID + (P.dir < 0 ? -1 : 1) * (ARC - 3) * Math.acos(1 - vv) / (Math.PI / 2)) * S, x0 = ax | 0, f = ax - x0, j = (row + x0) * 4;
        for (let k = 0; k < 3; k++) rgb[k] += (LIN[A[j + k]] * (1 - f) + LIN[A[j + 4 + k]] * f) / 4;
      }
      for (let k = 0; k < 3; k++) out.data[i + k] = GAM[Math.min(4096, Math.max(0, (rgb[k] * edge * d + s * (edge < 1 ? .4 : 1)) * 4096)) | 0];
      out.data[i + 3] = m;
    }
  }
  target.width = W; target.height = H;
  target.getContext('2d').putImageData(out, 0, 0);
}
