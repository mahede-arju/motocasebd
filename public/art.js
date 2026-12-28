// Original cover artwork, drawn as SVG so the customer's text is part of the picture.
import { FONTS, PLACES, cleanCustom, pictures } from './catalog.js';
import { shapes, markPlace } from './designs.js';

// Tank outline and fuel cap per bike. These are drawings, not cutting templates.
export const TANKS = {
  hunter: {
    body: 'M130 28Q200 12 270 28C332 58 372 140 368 230C362 340 304 436 264 512Q250 540 200 542Q150 540 136 512C96 436 38 340 32 230C28 140 68 58 130 28Z',
    cap: 'M200 118C232 118 246 142 244 172C242 206 224 232 200 232C176 232 158 206 156 172C154 142 168 118 200 118Z', half: [136, 175] },
  classic: {
    body: 'M126 34Q200 8 274 34C348 66 388 152 380 246C370 346 322 424 284 496Q262 536 200 538Q138 536 116 496C78 424 30 346 20 246C12 152 52 66 126 34Z',
    cap: 'M200 128C228 128 246 148 246 174S228 220 200 220S154 200 154 174S172 128 200 128Z', half: [142, 142] },
  bullet: {
    body: 'M112 28Q200 14 288 28C338 48 360 118 360 216C360 330 336 430 300 504Q278 544 200 546Q122 544 100 504C64 430 40 330 40 216C40 118 62 48 112 28Z',
    cap: 'M200 132C224 132 240 150 240 174S224 216 200 216S160 198 160 174S176 132 200 132Z', half: [124, 128] },
  meteor: {
    body: 'M140 30Q200 10 260 30C344 48 392 120 386 208C378 316 296 414 252 510Q238 546 200 548Q162 546 148 510C104 414 22 316 14 208C8 120 56 48 140 30Z',
    cap: 'M200 120C230 120 248 142 248 170C248 200 226 226 200 226S152 200 152 170C152 142 170 120 200 120Z', half: [148, 162] },
};
let n = 0;
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Where each line of text goes, in drawing units. Used by the flat drawing and the 3D cover, so they always match.
export function layout(custom) {
  const c = cleanCustom(custom), p = PLACES[c.place], f = FONTS[c.font];
  const wide = c.font === 'pacifico' ? 2 : 1.5; // W, M and emoji take more room than other characters
  const units = s => [...s].reduce((n, ch) => n + (/[WMwm@%]|\p{Extended_Pictographic}/u.test(ch) && !/\d/.test(ch) ? wide : 1), 0);
  const fit = (s, max, width) => Math.min(max, width / Math.max(1, units(s) * f.w));
  const s1 = c.line1 ? fit(c.line1, p.max, p.width) * c.size / 100 : 0;
  const s2 = c.line2 ? fit(c.line2, p.max * .36, p.width * .82) * Math.max(.75, c.size / 100) : 0;
  const lift = s1 && s2 && c.place !== 'middle' && c.place !== 'low' ? s2 * (p.sides ? .7 : 1.45) : 0; // keep line two clear of the cap or edge
  const y1 = s1 * .36 - lift, y2 = s1 ? y1 + s2 * 1.35 : s2 * .36;
  const spots = p.sides ? [[74, 90], [326, -90]] : [[200, 0]];
  const dark = c.color === '#111111';
  return { font: f.css, weight: f.weight || 400, space: f.space || 0, gap: f.gap || 0, color: c.color, edge: dark ? 'rgba(255,255,255,.85)' : 'rgba(0,0,0,.55)',
    lines: spots.flatMap(([x, turn]) => [[c.line1, s1, y1], [c.line2, s2, y2]].filter(l => l[0]).map(([s, size, dy]) => ({ s, size, dy, x, y: p.y, turn: turn + c.tilt, squash: p.sides ? .62 : 1 }))) };
}
const lettering = c => { const l = layout(c); return l.lines.map(t => `<text transform="translate(${t.x} ${t.y}) rotate(${t.turn}) scale(1 ${t.squash})" y="${t.dy.toFixed(1)}" font-size="${t.size.toFixed(1)}" text-anchor="middle" font-weight="${l.weight}" letter-spacing="${(t.size * l.space).toFixed(2)}" word-spacing="${(t.size * l.gap).toFixed(2)}" font-family="${l.font}" fill="${l.color}" stroke="${l.edge}" stroke-width="${(t.size * .07).toFixed(1)}" stroke-linejoin="round" paint-order="stroke">${esc(t.s)}</text>`).join(''); };

// The design carries the Royal Enfield lettering unless the customer's own text goes in that spot.
export const marked = (design, custom) => { const c = cleanCustom(custom); return !(c.line1.trim() || c.line2.trim()) || c.place !== markPlace(design); };
// The design alone, flat, for use as a 3D texture. It is wider than the cover, so it can run down the sides.
export const artSVG = (design, cap, mark) => `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1680" viewBox="-300 0 1800 1680">${shapes(design, 't', cap, mark)}</svg>`;

export function cover(design, custom, label = '', bike = 'hunter') {
  const id = ++n, c = cleanCustom(custom), { body, cap, half } = TANKS[bike] || TANKS.hunter;
  return `<svg class="cover" viewBox="0 0 400 560" role="img" aria-label="${esc(label || 'Tank cover')}">
    <defs><clipPath id="b${id}"><path d="${body}"/></clipPath>
      <linearGradient id="h${id}"><stop stop-opacity=".6"/><stop offset=".2" stop-opacity=".06"/><stop offset=".5" stop-opacity="0"/><stop offset=".8" stop-opacity=".08"/><stop offset="1" stop-opacity=".62"/></linearGradient>
      <linearGradient id="v${id}" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".38"/><stop offset=".22" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-opacity="0"/><stop offset="1" stop-opacity=".45"/></linearGradient>
      <linearGradient id="g${id}" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <g clip-path="url(#b${id})">${pictures.has(design) ? `<rect width="400" height="560" fill="${esc(pictures.get(design).shade)}"/><image href="${esc(pictures.get(design).art)}" x="-200" width="800" height="560"/>` : `<g transform="scale(.33333)">${shapes(design, 'd' + id, half, marked(design, custom))}</g>`}${custom ? lettering(c) : ''}
      <rect width="400" height="560" fill="url(#h${id})"/><rect width="400" height="560" fill="url(#v${id})"/>
      <path d="M92 92C62 142 56 214 74 288C82 214 88 146 122 86Z" fill="url(#g${id})"/><path d="M318 104C340 150 344 200 336 252C328 200 318 150 300 112Z" fill="url(#g${id})" opacity=".55"/></g>
    <path d="${body}" fill="none" stroke="#0c0c0d" stroke-width="9"/><path d="${body}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.5"/>
    <path class="cap" d="${cap}" stroke="#0c0c0d" stroke-width="7"/></svg>`;
}
