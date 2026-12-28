# MotocaseBD

Online shop for Royal Enfield 350 tank covers with the customer's own text. Visitors pick their bike, turn the
tank in 3D, slide between factory paint and cover, type their text in English or Bangla, and pay cash on delivery.

Node and its built-in SQLite only: no packages to install, no build step. Needs Node 22.13 or newer.

## Start

    npm start

On Windows, double-click `start.bat`. The shop is at http://localhost:3000 and the admin panel at http://localhost:3000/admin.

The first time, the window shows a **temporary admin password**. Sign in with it and choose your own under Account.
Forgot it? Run `npm run reset-password`, then restart.

## Admin panel

| Page | What it does |
| --- | --- |
| Overview | Orders to work on, orders and money by month, most ordered covers |
| Orders | Search, status, 3D pictures of each cover, text and address corrections, courier and tracking, notes, history, printing, Excel download |
| Designs | Names, prices, stock, which bikes, order on the page, uploading new designs |
| Messages, Mailing list | Contact form messages and email sign-ups |
| Shop settings | Contact details, offer, delivery fees, colours, top bar, pausing orders, Telegram alerts |
| Pages | About, shipping, returns, terms and privacy text |
| Account | Password, backup download |

## Prebooking and ads

`/prebook` is a page made for ads: the customer picks a bike, a design if they like, adds their name and mobile number, and pays nothing.
Prebookings appear in the admin panel under Prebookings, with call and WhatsApp buttons, a note and status for each, and an Excel download.

- **Links for ads:** Prebookings, "Make a link for an ad". Choose the bike, design and campaign name, and paste the link into the ad. The bike and design are
  already chosen when the page opens, and each prebooking records the campaign it came from, so you can see which ad works.
- **Meta Pixel:** paste its ID under Shop settings to let Facebook and Instagram optimise ads for prebookings and orders. Empty means no tracking.
- **Offer and launch date** on the page, and opening or closing prebooking, are under Shop settings.
- Ads need the shop online at a public HTTPS address first (see Going live).

## Settings for the server

Optional. Copy `.env.example` to `.env`, or set them where you host the shop.

| Name | Meaning |
| --- | --- |
| `PORT` | Port to listen on, 3000 if unset |
| `DATA_DIR` | Where orders and uploads are kept, `data` if unset |
| `SITE_URL` | Public address, like `https://motocasebd.com`. Used for Google and link previews |
| `ADMIN_PASSWORD` | Fixes the admin password. If set, it cannot be changed in the panel |
| `TRUST_PROXY` | Set to `1` only behind a reverse proxy you control that sets `X-Forwarded-For` and `X-Forwarded-Proto` |

## Going live

The host must run Node all the time and **keep files on disk**. Vercel, Netlify and GitHub Pages do not fit. A small VPS,
or a container host with a persistent volume, does. Serve it over HTTPS.

    docker build -t motocasebd .
    docker run -d --restart unless-stopped -p 3000:3000 -v motocase-data:/data -e SITE_URL=https://motocasebd.com motocasebd
    docker logs <container>      # shows the temporary password

Run one copy only, because the data is one SQLite file. `/api/health` answers when the shop is up.

**Backups:** the shop copies its database to `data/backups` once a day and keeps 14. Copy the whole data folder
somewhere else as well. It holds customers' names, phone numbers and addresses, so never commit or share it.

## Before selling

- Get written permission for the Royal Enfield name, lettering and photos in `public/img/landing`.
- Several cover designs resemble Marvel and DC characters. Get a licence or change them.
- Keep the photo credits page: the CC BY-SA 4.0 licence of the photos in `public/img/bikes` requires it.
- Check the prices, delivery fees and policy pages.

## Code

- `server.js`: pages, files, orders and sign-in. `admin-api.js`: everything behind the sign-in. `store.js`: database, password, backups.
- `public/catalog.js`: starting prices and designs. What the owner changes in the panel is stored in the database and laid on top.
- `public/app.js`: the shop. `public/admin.js`: the admin panel. `public/pages.js`: standard policy text. `public/meta.js`: titles and link previews.
- `public/cover3d.js`: 3D tanks and the cover on the bike photo. `public/designs.js`: the eight built-in designs as SVG.
- `public/img/bikes`: bike photos in each colour, and one light map per tank. `public/img/covers`: ready-made product pictures.
- `public/vendor`: three.js (MIT licence).
- `public/fonts/mc-royal.woff`: the Royal lettering. Ten of its letters are traced from Royal Enfield's lettering, so check you may use it before selling.

`npm test` starts the real server with an empty data folder and checks orders, prices, sign-in and the admin panel's API.

`e2e/shop.mjs` clicks through the whole shop and admin panel in a real browser. GitHub runs it in Chromium, Firefox and WebKit
(Safari's engine) on every push, and builds the container. To run it yourself: `npm i --no-save playwright`,
`npx playwright install chromium`, `node e2e/shop.mjs chromium`.
