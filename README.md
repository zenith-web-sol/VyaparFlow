# VyaparFlow: Smart Wholesale Business Management Platform

A multi-tenant MERN web app for wholesale businesses: stock, customers, suppliers, purchase orders, sales orders with PDF invoices, analytics, staff accounts, live notifications, 16 languages and paid plans (Razorpay test mode). Built as a 7th-semester B.Tech project, milestone by milestone.

## Features
- **Inventory:** categories, products with images, stock ledger (every change recorded), low-stock alerts.
- **Sales and purchasing:** orders with tax, customer credit and payments, suppliers and purchase orders, PDF invoices.
- **Insights:** dashboard and analytics (revenue, profit, best sellers, customer mix, inventory value).
- **Team:** owner and staff roles, activity log, real-time notifications (Socket.IO).
- **Security:** JWT access token in memory plus httpOnly refresh cookie, email two-step verification, forgot password, Google sign-in, every record scoped to one business, server-side validation, rate limiting, money stored as integer paise.
- **Languages and currency:** 16 languages (Arabic and Urdu right-to-left) and live-rate display currency. Only part of the app is translated so far; see "Milestone 15b".
- **Plans:** Starter, Growth and Scale bought through Razorpay (UPI, NetBanking, cards) in test mode, with receipts.

## Tech stack
React + Vite, Tailwind v4, Zustand, React Hook Form + Zod, Recharts · Node, Express, MongoDB (Mongoose), Socket.IO, PDFKit · Vitest + Supertest · Vercel, Render, MongoDB Atlas, Cloudinary, Brevo, Firebase Auth, Razorpay.

## Project layout
```
client/   React app (src/features per module, src/pages, src/lib, src/locales)
server/   Express API (routes > validators > controllers > services > models)
docs/     DEPLOYMENT.md
render.yaml   Render blueprint for the API
```

## Run it locally
See "Run (Milestone 1)" further down for the first-time setup (`server/.env` from `.env.example`, then `npm install` and `npm run dev` in both folders). Useful commands in `server`: `npm test` (slow against Atlas; run one file with `npx vitest run tests/<file>`), `npm run seed`, `npm run verify:data`, `npm run perf`, `npm run check:deploy`, `npm run smoke`.

## Deploy it
Free tiers only, no domain needed: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** (Atlas, Cloudinary, Brevo, Render, Vercel, checks, troubleshooting).

## Known limits (honest list)
- Translations are machine-made and cover only the shell, auth, dashboard, account, settings and navigation. Other pages stay English.
- Currency conversion is for display only; stored amounts and invoices stay in the business currency.
- Razorpay runs in test mode; plans do not auto-renew and there are no webhooks.
- Render's free API sleeps when idle, so the first request after a break is slow.
- Phone OTP login is not built (needs a paid SMS plan).

## Milestone history
- [x] M1 to M14: foundation, auth, landing, app shell, products, stock, customers, suppliers and purchases, orders, analytics, invoices, team and notifications, seed data and hardening
- [x] Login upgrade, M15a (brand, SEO, analytics), M15b (languages, currency), M15c (Razorpay plans), M15d (deployment)

## Milestone 15d: Deployment
- `render.yaml` (Render blueprint), `docs/DEPLOYMENT.md` (step-by-step guide with troubleshooting), `client/vercel.proxy.example.json` (same-origin variant for browsers that block third-party cookies).
- `npm run check:deploy` (lists risky or missing settings without printing secrets) and `npm run smoke -- <api> <site>` (health, CORS, auth check on a live deployment).
- The browser now waits up to 60 seconds for the API, because Render's free plan needs up to a minute to wake. Live notifications can use `VITE_SOCKET_URL` when the API is reached through a Vercel rewrite.
- Node 20 or newer is declared in both `package.json` files.

## Milestone 15a: Brand, SEO, analytics
- **Brand:** the blue is now `#3B82F6` (`--brand`). Buttons in light mode use one step darker (`#2563EB`) because white text on `#3B82F6` is only 3.7:1, below the 4.5:1 accessibility minimum; in dark mode the buttons are exactly `#3B82F6`. New VF shield logo: `public/favicon.svg`, PNG icons, `og-image.png` (link preview), `manifest.webmanifest`; the in-app logo is `LogoMark` in `BrandLogo.jsx`.
- **SEO files** are generated at build time by `vite.config.js` from `VITE_SITE_URL`: `sitemap.xml` and `robots.txt` (the app, login and status pages are kept out of Google). `index.html` has the title, description, canonical link, Open Graph and Twitter tags and JSON-LD. `RouteMeta` sets a title per page and `noindex` on private pages.
- **Analytics:** Vercel Web Analytics and Speed Insights. They report only when deployed on Vercel with both switched on (Project > Analytics > Enable, Speed Insights > Enable). Ids in app URLs are masked before sending.
- **2FA email:** turning two-step verification on or off now emails a confirmation with a "Go to VyaparFlow" button (HTML plus plain-text version).
- **Auth pages** have a "Back to home" link. The fake testimonials were replaced by a "Built so the numbers can be trusted" section that lists only implemented features.

### Launch checklist (only if you later buy a domain; not needed for the student project)
1. Vercel > Project > Settings > Domains: add the domain. Set `VITE_SITE_URL=https://yourdomain` in Environment Variables and redeploy.
2. Google Search Console: add the domain (DNS TXT verification), then Sitemaps > submit `sitemap.xml`. Then URL Inspection > "Request indexing" for the home page.
3. Share the link in WhatsApp or LinkedIn to check the preview image; fix with the Facebook Sharing Debugger if it looks stale.
4. Create a Google Business Profile only if you have a real business address. Add the site to your LinkedIn, GitHub and portfolio: real links from other sites are what lift ranking.
5. Check speed with PageSpeed Insights; the Speed Insights tab on Vercel shows real visitors.
6. Live (non-test) payments would also need Terms, Privacy and Refund pages and a contact address. Not built, because payments stay in test mode.

## Login upgrade: email codes, forgot password, Google
- **Two-step verification (optional, per user):** Account > Sign-in security > Turn on. After the password, a 6-digit code is emailed (valid 10 minutes, 5 tries, resend after 60 s, single use, stored only as a keyed hash).
- **Forgot password:** `/forgot-password`. The reply is the same for every email, so it cannot be used to find out who has an account. Changing the password logs out every device. People who signed up with Google can also set a password here.
- **Google sign-in (Firebase, free plan):** the browser gets a Google ID token; the server verifies its signature against Google's public keys (no secret needed, only `FIREBASE_PROJECT_ID`), then issues our own session. A Google login skips the email code. An email that already has a password account is never signed in by Google alone: log in with the password and press "Connect Google" in Account.
- **Phone OTP is not built:** Firebase SMS needs a paid plan.

### Setup
1. Firebase console: create a project > Authentication > Sign-in method > enable Google. Project settings > Your apps > add a Web app and copy its config into `client/.env` (`VITE_FIREBASE_*`) and the project id into `server/.env` (`FIREBASE_PROJECT_ID`). `localhost` is an authorized domain by default; add your Vercel domain before deploying.
2. Email: in development no setup is needed, codes are printed in the server console. For production create a free Brevo account, make an API key (`BREVO_API_KEY`) and verify your sender address (`MAIL_FROM`). Render's free plan blocks SMTP, which is why the HTTPS API is used.
3. `cd server && npm test` (includes `login-security.test.js`), `cd client && npm install` (adds `firebase`).

## Milestone 14 follow-up (fix 1)

- **Indexes:** the newest-first lists (orders, purchases, stock history, activity, notifications) sorted in memory because their sort ends in `_id` and the index did not. Indexes now end in `_id`. Run `npm run indexes:sync` once in `server` to build them and drop the old ones.
- **`verify:data`:** a business created before purchase orders existed has no stored counter. That now counts as 0 instead of being reported as a problem.
- **Analytics:** new "Walk-in and regular customers" section (sales, profit, average order, share, visits, repeat customers, credit left), "How customers paid" and "Busiest days of the week".
- **Team page:** card layout with avatar, role and status badges and a separate action row. Buttons gained a `sm` size and `danger` / `success` styles (the old `sm` size did not exist, which is why they looked unfinished).
- **Scrollbars:** slim themed scrollbars everywhere, thinner on phones, with smooth touch scrolling inside tables and menus.
- **Landing page:** new hero (a hand-written day-book page with a "paid" stamp), copy that now matches what is really built, and an "opening your workspace" transition when you press Open app or log in (skipped for visitors who prefer reduced motion). New font: Caveat (Google Fonts).

## Milestone 14: Seed data, security, performance

**Demo data** (run from `server`):
- `npm run seed` creates "Sharma Wholesale Traders": 1 owner, 2 staff, 36 products, 12 customers, 5 suppliers, about 150 orders over 90 days, supplier purchases and payments, customer payments, a few cancelled orders. Everything goes through the real services, then timestamps are moved back so the charts have history.
- Login: `owner@demo.vyaparflow.test`, `amit@demo.vyaparflow.test` or `neha@demo.vyaparflow.test`, password `Demo@12345`.
- `npm run seed -- --reset` replaces the demo business. `--remove` deletes it. It never touches any other business, and refuses to run when `NODE_ENV=production`.
- Bigger set for performance work: `npm run seed -- --reset --orders=2000 --products=1000` (slow: each order is a real transaction).

**Checks:**
- `npm run verify:data` proves stock equals its ledger, every ledger row's running total is right, orders add up, and numbering has no gaps. Read-only.
- `npm run perf` shows which index each busy query uses, how many documents it read, and how long dashboard, analytics and list calls take.

**Security changes:**
- Requests containing MongoDB operators (`$ne`, `$where`, keys with dots) are refused with 400 before any route runs.
- Malformed JSON now returns 400 (it returned 500) and oversized bodies return 413.
- Login failures are throttled per IP + email (8 failed attempts in 15 minutes), on top of the existing per-IP limits.
- In production the server refuses to start unless both JWT secrets are 32+ characters and different, and every `CLIENT_ORIGINS` entry is https.
- Socket.IO messages from the browser are capped at 10 KB.

**Performance change:** the name-sorted product, customer and supplier lists used a case-insensitive sort that the old index could not serve, so MongoDB sorted every row in memory on each page view. The indexes now carry the same collation. The old index stays in Atlas harmlessly; remove it from the Atlas "Indexes" tab if you like (`business_1_isActive_1_name_1`).

**Known limits (honest list):** no two-factor login, no email verification or self-service password reset, no persistent account lockout (the throttle resets when the server restarts), a deactivated person is cut off at their very next request (the user is re-read from the database on every call), and `npm audit` has not been run by me. Run it yourself.

## Milestone 13: Team, activity log and live notifications

- **Team** (`/api/team`, owner only): create staff (role is always staff), rename, deactivate/reactivate, reset password. Deactivating or resetting a password revokes all refresh sessions and closes the person's live connection.
- **Activity log** (`/api/activity`, owner only): append-only record written by the `track('action')` middleware after a request succeeds. Filter by area, person and date.
- **Notifications** (`/api/notifications`, `POST /api/notifications/read`): low stock (only when stock crosses the alert level) and "new order" (owner hears about staff sales). Read state is per person.
- **Socket.IO**: connects with the access token in the handshake; rooms `business:<id>` and `business:<id>:owner` are built on the server only.
- Optional email: set `SMTP_URL` and `MAIL_FROM` to send staff a welcome email (never contains the password). Without it, nothing is sent.
- Server tests need `npm install` in `server` (adds `socket.io-client` as a dev dependency).

## Milestone 12: PDF invoices and business settings

No new packages (PDFKit was already in `server/package.json`). Every order has a "Download invoice" button (owner and staff) that streams an A4 PDF made with PDFKit: business details, "Tax invoice" heading when a GSTIN is set, bill-to block, item table with tax per line, subtotal, tax, total, amount in words (lakh/crore), paid vs on-credit, notes, and a CANCELLED watermark for cancelled orders. Multi-page when there are many items. Cost prices never appear. The PDF is built on the server from the saved order, scoped to your business. Settings (owner only) edits business name, phone, email, GSTIN, address, tax name and default tax rate, invoice prefix and a footer note; the prefix and tax rate apply to NEW orders only, and the counter is never editable or reset.

Known limits: the PDF uses the built-in Helvetica font, so only English letters print, and money is written "Rs. 1,180.00" because that font has no rupee sign. To print other scripts such as Hindi product names, set `INVOICE_FONT_REGULAR` and `INVOICE_FONT_BOLD` in `server/.env` to a TrueType font file that has them (see `.env.example`). Invoices use the business and customer details as they are today (they are not frozen at the time of sale).

Run `npm test` in `server` (new: business and invoice tests).

## Milestone 11: Dashboard and analytics

No new packages (Recharts was already in `client/package.json`; run `npm install` in `client` if the chart fails to load). The dashboard (everyone) shows today's and this month's sales, what customers owe, low stock, recent orders and a 7-day chart; the owner also sees profit, what you owe suppliers and stock value, and staff never receive those numbers (the server leaves them out). Analytics (owner only) has presets and custom date ranges (up to 366 days; ranges over 92 days are grouped by month), sales, profit, margin, tax collected, paid at the counter vs sold on credit, best-selling products and top customers. Definitions: sales = order totals with tax; profit = line subtotals minus quantity x the cost price saved on each order line (tax excluded), so later cost changes never rewrite history; cancelled orders are never counted. "Today" and day grouping use your browser's time zone (sent as `tz`, default Asia/Kolkata). Every chart has a "View as table" button with the same figures.

Run `npm test` in `server` (new: analytics tests).

## Milestone 10: Sales orders and customer payments

No new packages. Staff and owner can both make sales and record customer payments; only the owner can cancel an order, and staff never see cost prices. Creating an order is ONE database transaction: stock goes down (guarded so it can never go below zero, even with many orders at once), a "sale" row is written to the stock ledger, the unpaid part is added to the customer's balance (blocked if it would pass their credit limit), and the order number (INV-000001, from the business invoice prefix) is issued. If any step fails, nothing is saved. Prices, tax and totals are always taken from the product records on the server; the browser only says which products and how many. Each order keeps a copy of the selling price and cost price at the time, for the profit reports in M11. Walk-in customers must pay in full. Cancelling (owner) puts the stock back and removes the unpaid part from the customer's balance; it is refused if the customer has since paid some of it off. Money paid at the counter is not refunded by the system. Later customer payments are recorded on the customer (they cannot exceed what is owed).

Run `npm test` in `server` (new: orders tests).

## Milestone 9: Suppliers and purchase orders

No new packages. Purchasing is owner-only (API, sidebar and routes). A supplier's balance is what YOU owe them: it starts at the opening balance, goes up when a purchase order is received, and goes down only through recorded payments (never above what you owe). Purchase orders go ordered -> received or cancelled. Receiving runs in one transaction: stock goes up, a "purchase" row is added to the stock ledger, and the supplier balance rises by the total; double-clicks or two tabs cannot receive twice. Tax comes from each product's rate on the server. Receiving does not change a product's cost price, and it cannot be undone.

Run `npm test` in `server` (new: orderMath, suppliers, purchases tests).

## Milestone 8: Customers

No new packages. Staff can add and edit customers (they serve people at the counter); only the owner can set credit limits and opening balances, and only the owner can archive. A customer's balance (money they owe you) starts at the opening balance and from then on changes only through orders and payments (M10), never by editing the customer. The customer page has a "Purchase history" section that stays empty until orders exist.

## Milestone 7: Stock adjustments, ledger, DataTable

No new packages. Every change to stock now writes a row to the stock ledger (`StockMovement`) in the same database transaction as the stock change; rows are never edited or deleted. Removing stock uses one conditional update, so two simultaneous removals can never take stock below zero (there is a test for exactly that). The owner adjusts stock; everyone can read the history. New page: Stock history (`/app/stock`). `DataTable`, `Pagination` and `useApiList` are reusable for the next modules.

Products you created in M6 with stock have no ledger row yet. Run this once from `server` to add an "opening stock" row for each:
```
npm run backfill:stock
```

## Milestone 6: Categories, products, image upload

New server package: `cd server && npm install` (adds `cloudinary`). New endpoints: `/api/categories` and `/api/products` (list, create, edit, archive/restore, image upload/remove). Owners manage the catalogue; staff can only read it and never see cost prices.

Images: in development leave `CLOUDINARY_URL` unset and they are saved in `server/uploads` and served by the API. For production create a free Cloudinary account and set `CLOUDINARY_URL` on Render (Render's free disk is erased on every deploy, so local files would vanish). Prices are integer paise; the form takes rupees and converts. Stock is set once as "opening stock" and is changed only by adjustments and orders (next milestones).

## Milestone 5: App shell

Logged-in layout: collapsible sidebar (remembered), mobile drawer, page search (Ctrl/Cmd+K or `/`), notification panel (empty until the notifications milestone), profile menu with log out. Modules not built yet show a "Not available yet" page; owner-only pages redirect staff to `/app`. No new packages.
**Delete `client/src/pages/app/AppHome.jsx`** (replaced by `DashboardPage.jsx` and `AccountPage.jsx`).

## Milestone 4: Landing page

`/` is now the landing page; the old status page moved to `/status`. No new packages (GSAP, Lenis and Motion were already installed in M1).
Pricing and testimonials are clearly labelled sample content. The animations respect "reduce motion" in your OS settings: to test it on Windows, turn off Settings > Accessibility > Visual effects > Animation effects, then reload.

## Milestone 3: Auth frontend

Pages: `/` (status), `/login`, `/register`, `/app` (protected). No new packages.
Use `localhost` for both the site and the API (`http://localhost:5173` and `VITE_API_URL=http://localhost:5000/api`). Mixing `localhost` with `127.0.0.1` makes the browser treat them as different sites and the refresh cookie is not sent.

To watch the silent token refresh work, temporarily set `JWT_ACCESS_EXPIRES=20s` in `server/.env`, restart the server, log in, wait 25 seconds, click "Verify with server" on `/app`, and look at the Network tab: one 401, one `/auth/refresh`, then a 200. Set it back to `15m` afterwards.

## Milestone 2: Auth API

Extra dev dependency (for the in-memory test database):
```
cd server
npm i -D mongodb-memory-server
npm test        # first run downloads a MongoDB binary (~100 MB) and can take a few minutes
```

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | /api/auth/register | none | Create business + owner, returns access token, sets refresh cookie |
| POST | /api/auth/login | none | Returns access token, sets refresh cookie |
| POST | /api/auth/refresh | cookie | Rotates refresh token, returns new access token |
| POST | /api/auth/logout | cookie | Revokes session, clears cookie |
| GET | /api/auth/me | Bearer | Current user + business |

Middleware for later milestones: `protect` (login required) and `authorize('owner')` (role check) from `src/middleware/auth.js`. The tenant id is always `req.user.business`.

## Run (Milestone 1)

### 1. Server
```
cd server
cp .env.example .env      # then edit .env (see below)
npm install
npm test                  # runs the foundation tests (no database needed)
npm run dev               # http://localhost:5000/api/health
```
Edit `.env`: paste your Atlas connection string into `MONGODB_URI` and generate two different secrets for `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`:
```
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```
In Atlas, also add your IP under Network Access, and make sure the database user has read/write access.

### 2. Client
```
cd client
cp .env.example .env
npm install
npm run dev               # http://localhost:5173
```
You should see the "System status" page with API and Database both green.

### Optional: shadcn/ui components
`components.json` is already configured. Add components when needed, e.g.:
```
npx shadcn@latest add button card input
```

## Milestone 15b: Languages and currency

- 16 languages (English, Hindi, Bengali, Marathi, Gujarati, Tamil, Telugu, Urdu, Spanish, French, German, Portuguese, Russian, Chinese, Japanese, Arabic). Arabic and Urdu switch the page to right-to-left.
- The English sentence is the key: `t('Text {{var}}', vars)`; unknown sentences fall back to English. Translations live in `client/src/locales/<code>.js`. Run `npm run i18n:check` (add `--list`) to see missing strings.
- Translated this round: shell, login/register/2FA/forgot password, dashboard, account, settings, navigation, validation messages. Other pages remain English until converted.
- Translations are machine-generated; get a native speaker to review before showing them publicly.
- Currency: choose "Show amounts in" under Account or Settings. Amounts are converted for display only, using `GET /api/rates` (open.er-api.com, cached 6 hours). Stored amounts, price inputs and invoices stay in the business currency.
- No domain: leave `VITE_SITE_URL` empty locally; set it to the `*.vercel.app` URL after deploying.
- Server test: `cd server && npx vitest run tests/rates.test.js`.

## Milestone 15c: Plans and Razorpay (test mode)

- Plans live in `server/src/constants/plans.js` (Starter free, Growth ₹999/mo, Scale ₹2499/mo; yearly is paid once for 12 months at 20% off). The server decides every price.
- Flow: `POST /api/billing/checkout` creates a Razorpay order for the server-known amount -> the browser opens Razorpay Checkout (UPI, NetBanking, cards) -> `POST /api/billing/verify` recomputes the HMAC-SHA256 signature with the secret key and only then activates the plan. Verifying twice changes nothing.
- Each payment buys one period; nothing renews automatically (no Razorpay Subscriptions or webhooks in this version). When the period ends the business falls back to Starter.
- Limits enforced by the server: Starter 100 products and 2 active staff; Growth 5 staff; Scale unlimited.
- Billing page: Admin > Billing (owner only), with receipts as PDFs.
- Setup: create a Razorpay account, switch to Test mode, generate API keys, put `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `server/.env`, restart the server.
- Test payments: UPI `success@razorpay`; Indian test card `4386 2894 0766 0153` (the 4111 card is international and is refused) with any future expiry and CVV; NetBanking: pick a test bank and choose Success.
- Test: `cd server && npx vitest run tests/billing.test.js`.

### Demo product pictures

`npm run seed` now attaches an illustrated picture to each demo product (files in `server/src/seed/images`, named by SKU). To add them to an existing demo business without reseeding: `cd server && npm run seed:images`. To use your own photos, save them in `server/src/seed/images` named by SKU (`RICE-BAS-25.jpg`, `.jpeg`, `.webp` or `.png`; a photo beats the `.png` tile), then run `npm run seed:images -- --replace`. The shipped pictures are generated artwork, not photos, and go through the normal upload path (local `uploads/` folder, or Cloudinary if `CLOUDINARY_URL` is set).
