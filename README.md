# CartPing

Win back abandoned carts on WhatsApp. When a shopper types their phone number at checkout and leaves, CartPing sends a short, friendly WhatsApp message in their own language with a link back to their cart. Orders that follow a reminder are counted as recovered.

Live: https://cartping.pages.dev · Demo: https://cartping.pages.dev/app?demo=1 · Part of [Talha Labs](https://talha-labs.pages.dev).

## How it works

- **Shopify**: three notification webhooks (checkout creation, checkout update, order creation) to `/api/shopify/<store-id>`, verified with the shop's webhook signing key (HMAC-SHA256).
- **WooCommerce / any shop**: one script, `public/cp.js`. On a WooCommerce checkout it captures the billing fields after the phone is typed; the thank-you page closes the cart. Other shops call `CartPing.checkout({...})` and `CartPing.order({...})`.
- **Sending**
  - *One tap* (free, no setup): the dashboard lists due carts and opens `wa.me` with the message already written.
  - *Automatic*: the shop's own WhatsApp Cloud API number sends an approved template (`{{1}}` first name, `{{2}}` cart link). A Cloudflare cron worker (`cron/`) calls `/api/cron` every 5 minutes. Meta bills the shop directly.
- Messages in 10 languages (en, pt, es, tr, id, fr, de, ar, hi, bn), picked from the checkout locale, then country, then the shop default.
- First message after 45 min (configurable), optional second nudge with a discount code after 24 h; carts older than 7 days are never messaged.
- Free plan: 25 reminded carts a month. Paid plans are switched on by an admin at `/admin`.

| Part | Tech |
|---|---|
| Frontend | Next.js 16 static export, Tailwind v4 |
| API | Cloudflare Pages Functions (`functions/`) |
| Database | Cloudflare D1 (`migrations/`) |
| Scheduler | Cloudflare Worker cron (`cron/`) |
| Auth | Google sign-in (openid, email, profile) |

```
shared/core.ts        phone normalisation, language, messages, timing, plan rules (unit-tested)
server/ingest.ts      checkout + order events -> carts
server/whatsapp.ts    WhatsApp Cloud API template sender
functions/api/        auth, me, store, carts, collect, shopify/[store], cron, admin/users
public/cp.js          the shop snippet
```

## Run and deploy

```bash
npm install
npm test             # unit tests
npm run deploy       # next build + wrangler pages deploy
cd cron && npx wrangler deploy
```

Secrets (Pages project `cartping`): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `ADMIN_KEY`, `CRON_KEY`. The cron worker needs the same `CRON_KEY`.

## License

MIT
