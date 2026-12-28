// Title, description and picture of every page. The server puts them in the page for search engines and link previews; the browser uses the titles.
import { SITE, BIKES, isBike, sells, findProduct, productsFor } from './catalog.js';
import { PAGE_IDS, pageOf } from './pages.js';

const PLAIN = { checkout: 'Checkout', track: 'Track order', contact: 'Contact us' };
export function metaFor(pathname) {
  const [, a = '', b, c, more] = (pathname.replace(/\/$/, '') || '/').split('/'), B = isBike(a) ? BIKES[a] : null;
  const image = B ? cardOf(productsFor(a)[0], a) : '/img/landing/hunter-rebel-blue.webp', end = ` | ${SITE.name}`;
  const page = (title, description, extra) => ({ found: true, title: title + end, description, image, ...extra });
  const about = `Tank covers for the ${SITE.maker} Hunter, Classic, Bullet and Meteor with your own name, number or words on them. Delivery across Bangladesh, cash on delivery.`;
  if (!a) return { found: true, title: `${SITE.name} | Custom tank covers for ${SITE.maker}`, description: about, image };
  if (a === 'shop' && !b) return page('Shop covers', about);
  if (B && !b) return page(`${B.name} tank covers with your text`, `${productsFor(a).length} tank cover designs for the ${SITE.maker} ${B.name}. Add your name or number, see it in 3D, pay cash on delivery anywhere in Bangladesh.`);
  if (B && b === 'shop' && !c) return page(`All ${B.name} tank covers`, `Every tank cover design for the ${SITE.maker} ${B.name}, with prices. Cash on delivery across Bangladesh.`);
  if (B && b === 'product' && sells(a, c) && !more) { const p = findProduct(c); return page(`${p.name} for ${B.name}`, `${p.blurb} For the ${SITE.maker} ${B.name}. Add your own text and see it in 3D.`, { image: cardOf(p, a), product: p }); }
  if (a === 'prebook' && !b) return page('Prebook your custom tank cover', `${SITE.prebook?.offer || ''} ${about}`.trim(), { image: '/img/share-prebook.jpg' });
  if (!b && Object.hasOwn(PLAIN, a)) return page(PLAIN[a], about);
  const text = !b && pageOf(a);
  if (text) return page(text[0], about);
  return { found: false, title: 'Page not found' + end, description: about, image };
}
export const cardOf = (p, bike) => p.art || `/img/covers/${bike}-${p.id}.webp`;
export const sitePaths = () => ['/', ...Object.keys(BIKES).flatMap(b => [`/${b}`, `/${b}/shop`, ...BIKES[b].designs.map(d => `/${b}/product/${d}`)]), ...PAGE_IDS.map(p => '/' + p), '/prebook', '/contact', '/track', '/credits'];
