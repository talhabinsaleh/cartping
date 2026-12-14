// Turns checkout and order events (from the WooCommerce snippet or Shopify webhooks) into cart rows.
import { Env, Store, randomId } from "./lib";
import { normalizePhone, onOrder, pickLang, type CartStatus, type Lang } from "../shared/core";

export type Checkout = {
  ext_id: string;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  country?: string | null;
  locale?: string | null;
  items?: string | null;
  total?: number | null;
  currency?: string | null;
  cart_url?: string | null;
};

export type Order = {
  ext_id?: string | null; // checkout token / snippet cart id
  phone?: string | null;
  email?: string | null;
  country?: string | null;
  total?: number | null;
};

const clip = (v: unknown, n: number) => (v == null ? null : String(v).trim().slice(0, n) || null);
const email = (v: unknown) => {
  const e = clip(v, 200)?.toLowerCase() ?? null;
  return e && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : null;
};
const amount = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && n >= 0 && n < 1e7 ? n : 0;
};

export async function upsertCheckout(env: Env, store: Store, c: Checkout) {
  const ext = clip(c.ext_id, 120);
  if (!ext) return { ok: false, error: "missing id" };
  const country = clip(c.country, 2)?.toUpperCase() ?? store.default_country;
  const phone = normalizePhone(c.phone, country);
  const lang: Lang = pickLang(c.locale, country, store.default_lang as Lang);
  let url = clip(c.cart_url, 600);
  if (url && !/^https:\/\//.test(url)) url = null;
  const now = new Date().toISOString();

  // New activity only re-arms the timer while nobody has been messaged yet.
  await env.DB.prepare(
    `INSERT INTO carts (id, store_id, ext_id, name, phone, email, lang, country, items, total, currency, cart_url, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?13)
     ON CONFLICT(store_id, ext_id) DO UPDATE SET
       name = COALESCE(?4, name), phone = COALESCE(?5, phone), email = COALESCE(?6, email), lang = ?7,
       country = COALESCE(?8, country), items = COALESCE(?9, items), total = CASE WHEN ?10 > 0 THEN ?10 ELSE total END,
       currency = ?11, cart_url = COALESCE(?12, cart_url),
       updated_at = CASE WHEN status = 'open' THEN ?13 ELSE updated_at END`,
  )
    .bind(
      "c_" + randomId(10),
      store.id,
      ext,
      clip(c.name, 80),
      phone,
      email(c.email),
      lang,
      country,
      clip(c.items, 300),
      amount(c.total),
      (clip(c.currency, 3) || "USD").toUpperCase(),
      url,
      now,
    )
    .run();
  await env.DB.prepare("UPDATE stores SET last_event_at = ? WHERE id = ?").bind(now, store.id).run();
  return { ok: true, hasPhone: !!phone };
}

/** Closes the matching cart: by checkout id first, else the newest open/reminded cart with the same phone or email (last 7 days). */
export async function recordOrder(env: Env, store: Store, o: Order) {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const phone = normalizePhone(o.phone, clip(o.country, 2) ?? store.default_country);
  const mail = email(o.email);
  let cart: { id: string; status: CartStatus } | null = null;

  const ext = clip(o.ext_id, 120);
  if (ext) cart = await env.DB.prepare("SELECT id, status FROM carts WHERE store_id = ? AND ext_id = ?").bind(store.id, ext).first();
  if (!cart && (phone || mail)) {
    cart = await env.DB.prepare(
      `SELECT id, status FROM carts WHERE store_id = ?1 AND updated_at >= ?2 AND status IN ('open','sent','sent2')
       AND ((?3 IS NOT NULL AND phone = ?3) OR (?4 IS NOT NULL AND email = ?4)) ORDER BY updated_at DESC LIMIT 1`,
    )
      .bind(store.id, since, phone, mail)
      .first();
  }
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE stores SET last_event_at = ? WHERE id = ?").bind(now, store.id).run();
  if (!cart) return { ok: true, matched: false };

  const status = onOrder(cart.status);
  await env.DB.prepare("UPDATE carts SET status = ?, closed_at = COALESCE(closed_at, ?), order_total = ? WHERE id = ?")
    .bind(status, now, amount(o.total) || null, cart.id)
    .run();
  return { ok: true, matched: true, status };
}
