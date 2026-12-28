// Text of the policy pages. The owner's own version, written in the admin panel, takes the place of these.
import { SITE, BIKES } from './catalog.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tk = n => '৳' + n.toLocaleString('en-IN');
const CREDITS = [
  ['Hunter 350', 'Pintu dasaundhi', 'https://commons.wikimedia.org/wiki/File:Hunter_350_side_view_India_Model.png', 'CC BY-SA 4.0'],
  ['Classic 350', 'Billyinthedarbies', 'https://commons.wikimedia.org/wiki/File:2022Classic350.jpg', 'CC BY-SA 4.0'],
  ['Bullet 350', 'Thomas Good', 'https://commons.wikimedia.org/wiki/File:2024_Royal_Enfield_Bullet_350_Black_Gold.jpg', 'CC BY-SA 4.0'],
  ['Meteor 350', 'UliBe43', 'https://commons.wikimedia.org/wiki/File:Royal_Enfield_Meteor_2021-3.jpg', 'CC0 1.0'],
];
const LICENCES = { 'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/', 'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/' };
export const PAGE_IDS = ['about', 'shipping', 'returns', 'terms', 'privacy']; // the owner can rewrite these; the photo credits must stay
const standard = () => ({
  credits: ['Photo credits', `<p>The bike photos on the home, shop and product pages of each bike come from Wikimedia Commons. We removed the backgrounds and some items on the bikes, and repainted them to show other colours and our covers. The changed photos are shared under the same licence as each original.</p>
    ${CREDITS.map(([n, by, url, l]) => `<p><b>${n}</b>: <a href="${url}">photo by ${by}</a>, <a href="${LICENCES[l]}">${l}</a></p>`).join('')}
    <p>Paint colours are close matches made on screen. The factory paint and graphics on your bike will look different.</p>`],
  about: ['About us', `<p>${SITE.name} makes tank covers for the ${SITE.maker} ${Object.values(BIKES).map(b => b.short).join(', ').replace(/, (\w+)$/, ' and $1')} with the rider's own words on them.</p>
    <p>Choose your bike and one of our designs, add a name, number or phrase in English or Bangla, and check it in the live preview. We confirm the text with you by phone, then make the cover.</p><p><a class="btn" href="/shop">Shop covers</a></p>`],
  privacy: ['Privacy policy', `<p>We collect what you type at checkout: name, mobile number, address, order note and cover text. We use it to confirm, make and deliver your order, and share your delivery details with the courier.</p>
    <p>If you join the mailing list we keep your email address until you ask us to remove it. Your cart is stored in your own browser.</p>${SITE.pixel ? '<p>We use the Meta Pixel to measure our Facebook and Instagram ads. It tells Meta which of our pages you visit and when you prebook or order, linked to your Meta account if you are signed in.</p>' : ''}<p>If you prebook, we keep your name, mobile number, bike, design and the ad that brought you here, to contact you about your cover.</p><p>To see or delete your details, use the <a href="/contact">contact page</a>.</p>`],
  terms: ['Terms and conditions', `<p>Prices are in Bangladeshi taka. An order is accepted once we confirm it with you by phone.</p>
    <p>You are responsible for the spelling you approve and for having the right to use the words you submit. We can decline hateful, unlawful or trademarked text.</p>`],
  returns: ['Returns and refunds', `<p>Check the parcel when it arrives. If the cover is damaged, or the text differs from what you confirmed, contact us within 3 days with photos and we will replace it or refund you.</p>
    <p>Covers with custom text are made for one person, so we cannot take them back for a change of mind.</p>`],
  shipping: ['Shipping and delivery', `<p>We deliver across Bangladesh. Delivery costs ${tk(SITE.delivery.dhaka.fee)} inside Dhaka and ${tk(SITE.delivery.outside.fee)} outside.</p>
    <p>Work starts after we confirm your text by phone. We give you the expected delivery date on that call.</p>`],
});
const plain = t => t.split(/\n\s*\n/).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
// [title, html] of a page, or undefined
export function pageOf(id) {
  const all = standard(); if (!Object.hasOwn(all, id)) return;
  return [all[id][0], PAGE_IDS.includes(id) && SITE.pages[id] ? plain(SITE.pages[id]) : all[id][1]];
}
