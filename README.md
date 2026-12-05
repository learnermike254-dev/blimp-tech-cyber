# Blimp Technologies website

Static site (HTML/CSS/vanilla JS) on Vercel, with one serverless function that saves bookings to Supabase.

```
index.html  styles.css  script.js     the website
api/book.js                           POST /api/book -> inserts into Supabase
supabase/schema.sql                   creates the bookings table
vercel.json                           security headers
.env.example                          the two secrets Vercel needs
```

## 1. Set up Supabase (5 minutes)
1. Create a project at supabase.com (pick a region close to Kenya, e.g. Europe/Frankfurt or Cape Town if offered).
2. Dashboard > **SQL Editor** > New query > paste `supabase/schema.sql` > **Run**.
3. Dashboard > **Project Settings > API**. Copy the **Project URL** and the **service_role** secret key.

## 2. Deploy to Vercel
**Option A: Git (recommended)**
1. Put this folder in a GitHub repo (do not commit any real `.env`).
2. vercel.com > Add New > Project > import the repo. Framework preset: **Other**. No build command, no output directory.
3. Before deploying, add the Environment Variables: `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Then Deploy.

**Option B: CLI**
```
npm i -g vercel
vercel            # first deploy, answer the prompts
vercel env add SUPABASE_URL
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel --prod
```

## 3. Test
Open your Vercel URL, submit the booking form, then check Supabase > **Table Editor > bookings**. A new row should appear. If it doesn't, Vercel > Project > Logs shows the error.

## 4. After going live
- Update `canonical`, `og:url` and JSON-LD `url` in `index.html` to your real domain, and optionally set `ALLOWED_ORIGIN`.
- Add your domain in Vercel > Settings > Domains.
- Turn on **Vercel Firewall rate limiting** for `/api/book` if you get spam.
- The `status` column (new / contacted / done / cancelled) and `notes` are for you to manage in the Table Editor.

## How the form behaves
On submit the browser (1) opens WhatsApp or email with the prefilled message, and (2) quietly sends the same details to `/api/book`. If saving fails, the visitor is not affected because WhatsApp still opens. Opening `index.html` from your computer skips saving.

## Free business email (Cloudflare Email Routing + Gmail)
1. Buy your domain at any registrar. Create a free Cloudflare account, **Add a site**, pick the Free plan, and change the domain's nameservers at the registrar to the two Cloudflare gives you.
2. Cloudflare > your domain > **Email > Email Routing > Get started**. Create a custom address `info@yourdomain` and set the destination to your Gmail. Confirm the verification email. Click the button that adds the MX and SPF records for you.
3. **Website DNS:** add the records Vercel shows under Project > Settings > Domains, and set them to **DNS only** (grey cloud). Vercel recommends this over the orange-cloud proxy.
4. **Reply as info@yourdomain:** Google Account > Security > turn on 2-Step Verification > App passwords > create one. In Gmail > Settings > Accounts and Import > **Send mail as > Add another email address**: enter `info@yourdomain`, SMTP server `smtp.gmail.com`, port 587, TLS, username = your full Gmail address, password = the app password. Gmail emails a confirmation code to info@, which Cloudflare forwards to the same inbox.
5. **Deliverability:** you may only have ONE SPF record. Edit the existing `v=spf1 ...` TXT record to also include Gmail: `v=spf1 include:_spf.mx.cloudflare.net include:_spf.google.com ~all`. Optionally add a TXT record `_dmarc` with `v=DMARC1; p=none; rua=mailto:info@yourdomain`.
6. The site currently uses `blimptechcyber@gmail.com`. To change it, update the two `mailto:` links in `index.html`, `CONFIG.email` in `script.js`, and the `email` field in the JSON-LD.

## Cloudflare Turnstile (free spam check on the form)
1. Cloudflare dashboard > **Turnstile > Add widget**. Add your domain. Pick *Managed*.
2. Paste the **Site key** into `script.js` as `CONFIG.turnstileSiteKey`.
3. In Vercel, add the **Secret key** as the environment variable `TURNSTILE_SECRET_KEY`, then redeploy.
4. The form then shows the check, and `/api/book` rejects any save without a valid token. If a visitor's browser blocks the check, the form still opens WhatsApp or email, it just won't be saved.

## WhatsApp number
Change it once, in `script.js` > `CONFIG.whatsappNumber` (international format, digits only, e.g. `254769282033`). Every WhatsApp button and link on the page is filled in from it. The `href` values in `index.html` are only a fallback for visitors with JavaScript off.

## Editable prices via Google Sheet (no code edits)
1. Create a Google Sheet with three columns: `group`, `item`, `price`.
   - `group` = the card title exactly as shown: `Printing & copies`, `Typing & CVs`, `Applications & bookings`, or `Design & branding`. A group name that doesn't match an existing card creates a NEW price card automatically (appended at the end, sheet casing preserved, no "Most requested" badge).
   - `item` = what the service is (e.g. `CV redesign / update`).
   - `price` = free text shown on the right (e.g. `from KES 300`, `KES 500`, `POA`).
   Quote any field containing a comma. Rows for a group replace that card's whole list, in sheet order.
2. File > Share > **Publish to web** > pick the sheet/tab > **CSV** > Publish. Copy the URL (looks like `https://docs.google.com/spreadsheets/d/e/.../pub?output=csv`).
3. Paste it into `script.js` > `CONFIG.pricesCsvUrl` and redeploy.
4. To change a price later: edit the sheet, then File > Share > Publish to web > republish (or just edit the already-published sheet — changes go live within minutes; the site fetches with `cache: no-store`).

If the sheet can't be reached (offline, unpublished, `file://`), the prices hardcoded in `index.html` are shown instead, so the site never breaks.

## Security headers
`vercel.json` sets a Content-Security-Policy, HSTS and other headers. The CSP only allows scripts from your own site and Cloudflare Turnstile. If you later add another script (analytics, a chat widget), add its domain to `script-src` and `connect-src`.

## Privacy
Bookings contain names and phone numbers, so keep the service-role key secret, keep RLS enabled, and delete old rows you no longer need. The form tells visitors their request is saved.
