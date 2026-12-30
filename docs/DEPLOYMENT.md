# Deploying VyaparFlow (free tiers)

Order matters because each step produces an address the next one needs:
**Atlas, Cloudinary, Brevo, Render (API), Vercel (website), then fill the two addresses back in.**
Everything below is free. The sites will be `https://<name>.vercel.app` and `https://<name>.onrender.com`; no domain is needed.

> **Secrets.** Never commit `.env` files (the `.gitignore` already blocks them) and never paste real passwords or keys into chats, issues or screenshots. For production create a **new** Atlas database user and **new** JWT secrets; do not reuse the ones from development.

## 0. Put the code on GitHub
One repository with the `client` and `server` folders. `git init`, commit, push to a new GitHub repo. Check `git status` shows no `.env` files before you commit.

## 1. MongoDB Atlas (database)
1. Database Access > add a database user for production (a new password, "Read and write to any database").
2. Network Access > Add IP address > **Allow access from anywhere (0.0.0.0/0)**. Render's free plan has no fixed address, so this is required. The password and the TLS connection are what protect the database.
3. Connect > Drivers > copy the `mongodb+srv://...` string and put the database name in it: `...mongodb.net/vyaparflow?retryWrites=true&w=majority`. This is `MONGODB_URI`.

## 2. Cloudinary (product images)
Render's free disk is wiped on every deploy, so images must live elsewhere. Create a free Cloudinary account, open the dashboard > API Keys, copy the **API environment variable** (`cloudinary://key:secret@cloud-name`). This is `CLOUDINARY_URL`.

## 3. Brevo (emails: sign-in codes, password reset)
Render's free plan blocks SMTP, so the API sends mail over HTTPS. Create a free Brevo account, then SMTP & API > API keys > generate (`BREVO_API_KEY`), and Senders > add and **verify** the email address you will send from. `MAIL_FROM` must be exactly that address, for example `VyaparFlow <you@gmail.com>`. Mail from a free Gmail address may land in spam; check the spam folder when testing.

## 4. Render (API)
1. Render > New > **Blueprint** > choose your repository. It reads `render.yaml` and asks for the values marked `sync: false`. (Or create a Web Service by hand: root directory `server`, build `npm ci`, start `npm start`, health check `/api/health`, plan Free.)
2. Fill in: `MONGODB_URI`, `CLOUDINARY_URL`, `BREVO_API_KEY`, `MAIL_FROM`, `FIREBASE_PROJECT_ID`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (**test** keys, `rzp_test_...`). `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are generated for you. Put a placeholder in `CLIENT_ORIGINS` and `PUBLIC_API_URL` for now.
3. Deploy. When it is live, note the address, for example `https://vyaparflow-api.onrender.com`. Open `/api/health`: it should say `"database": "connected"`.
4. Set `PUBLIC_API_URL` to that address.

## 5. Vercel (website)
1. Vercel > Add New > Project > import the repository. **Root Directory: `client`**. Framework: Vite (detected).
2. Environment variables:
   - `VITE_API_URL` = `https://vyaparflow-api.onrender.com/api`
   - `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` (from Firebase project settings)
   - `VITE_SITE_URL` = your Vercel address (set after the first deploy, then redeploy)
3. Deploy, then note the address, for example `https://vyaparflow.vercel.app`.
4. Project > Analytics > Enable, and Speed Insights > Enable (optional; shows traffic).

## 6. Connect the two sides
1. Render > Environment: `CLIENT_ORIGINS` = `https://vyaparflow.vercel.app` (exact, `https`, no trailing slash). Save; Render redeploys.
2. Firebase console > Authentication > Settings > **Authorized domains** > add `vyaparflow.vercel.app`. Without this the Google popup says the domain is not authorized.
3. Vercel: set `VITE_SITE_URL` to the same address and redeploy.

## 7. Check it
From your computer (Node 20 or newer):

```
cd server
npm run smoke -- https://vyaparflow-api.onrender.com https://vyaparflow.vercel.app
```

The first call can take up to a minute while Render wakes. It checks the health route, that CORS allows your site and refuses strangers, and that private routes need a login.

To check your settings before or after deploying, put the production values in `server/.env.production` (git-ignored) and run:

```
node --env-file=.env.production src/scripts/check-deploy.js
```

It lists missing or risky settings (images on local disk, no email provider, localhost origins, a live Razorpay key) without printing any secret.

## 8. Demo data in the live database (optional)
From your computer, with the production values in `server/.env.production`:

```
cd server
node --env-file=.env.production src/scripts/seed.js --force-production
```

Run `node --env-file=.env.production src/scripts/sync-indexes.js` once first; it creates the database indexes. Because `CLOUDINARY_URL` is in that file, the demo product pictures go to Cloudinary. Demo login: `owner@demo.vyaparflow.test`. **Its password is written in the public source code**, so anyone can log in to that demo business on your live site. That is fine for a demo (it holds only fake data and is one isolated business), but change the demo password in Account after seeding, or run `seed.js --remove` when you are done presenting.

## 9. Razorpay
Keep **test** keys. Pay from Admin > Billing with the test card or NetBanking (see the README). Live keys would need business verification and are not needed for a student project.

## 10. Keep it awake (optional)
Render's free API sleeps after 15 idle minutes and takes up to a minute to wake. The app waits up to 60 seconds, so it still works, only slowly on the first click. To avoid it, create a free UptimeRobot monitor for `https://vyaparflow-api.onrender.com/api/health` every 5 minutes.

## Troubleshooting

| What you see | Cause and fix |
|---|---|
| "Origin ... not allowed by CORS" in the browser console | `CLIENT_ORIGINS` on Render does not exactly match the address in the browser bar (https, no trailing slash). Preview deployments have other addresses; add them comma-separated. |
| Login works, but a refresh logs you out | The refresh cookie is being blocked as a third-party cookie (Safari, Brave, strict Chrome settings), because Vercel and Render are different sites. Use the same-origin variant below. |
| First click after a break is very slow or says the server took too long | Render is waking. Wait a minute and retry, or use the keep-awake monitor. |
| Product images disappear after a deploy | `CLOUDINARY_URL` is not set on Render. |
| No sign-in code email | `BREVO_API_KEY` missing, `MAIL_FROM` is not a verified sender, or the mail is in spam. Check Render > Logs. |
| Google popup: "unauthorized domain" | Add the Vercel domain in Firebase > Authentication > Settings > Authorized domains. |
| "Payments are not set up" on Billing | Razorpay keys missing on Render. |
| Deploy fails on Render with an env error | The server prints which variable is invalid at startup. Fix it in Render > Environment. |
| Atlas "connection timed out" | Network Access does not include 0.0.0.0/0. |

## Same-origin variant (fixes the logged-out-on-refresh problem)
Instead of calling Render directly, the website forwards `/api` to Render, so the browser treats the cookie as belonging to your own site.

1. Copy `client/vercel.proxy.example.json` over `client/vercel.json` and replace `YOUR-API.onrender.com` with your Render host.
2. In Vercel set `VITE_API_URL` = `/api` and `VITE_SOCKET_URL` = `https://vyaparflow-api.onrender.com` (live notifications use a WebSocket, which Vercel cannot forward).
3. On Render add `TRUST_PROXY_HOPS` = `2` so rate limits still see each visitor's real address.
4. Redeploy. `CLIENT_ORIGINS` stays the same (the socket still needs it).
