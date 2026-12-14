// Shopify notification webhooks (Settings → Notifications → Webhooks): checkout creation/update and order creation.
// Each request is signed with the store's webhook key; unsigned or wrongly signed requests are refused.
import { Env, Store, decrypt, json } from "../../../server/lib";
import { recordOrder, upsertCheckout } from "../../../server/ingest";

type Addr = { first_name?: string; phone?: string; country_code?: string } | null;
type Payload = {
  token?: string;
  checkout_token?: string;
  abandoned_checkout_url?: string;
  phone?: string;
  email?: string;
  customer_locale?: string;
  total_price?: string;
  currency?: string;
  presentment_currency?: string;
  customer?: { first_name?: string; phone?: string } | null;
  shipping_address?: Addr;
  billing_address?: Addr;
  line_items?: { title?: string; quantity?: number }[];
};

async function verify(secret: string, body: string, hmac: string | null) {
  if (!hmac) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  const expected = btoa(String.fromCharCode(...sig));
  if (expected.length !== hmac.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ hmac.charCodeAt(i);
  return diff === 0;
}

export const onRequestPost: PagesFunction<Env, "store"> = async ({ request, env, params }) => {
  const store = await env.DB.prepare("SELECT * FROM stores WHERE id = ?").bind(String(params.store)).first<Store>();
  if (!store) return json({ ok: false, error: "unknown store" }, 404);
  if (!store.shopify_secret_enc) return json({ ok: false, error: "Add your Shopify webhook key in CartPing first" }, 401);

  const body = await request.text();
  const ok = await verify(await decrypt(env.SESSION_SECRET, store.shopify_secret_enc), body, request.headers.get("x-shopify-hmac-sha256"));
  if (!ok) return json({ ok: false, error: "bad signature" }, 401);

  const topic = request.headers.get("x-shopify-topic") || "";
  const p = JSON.parse(body) as Payload;
  const addr = p.shipping_address || p.billing_address;
  const phone = p.phone || p.customer?.phone || addr?.phone || null;

  if (topic.startsWith("orders/")) {
    const r = await recordOrder(env, store, { ext_id: p.checkout_token, phone, email: p.email, country: addr?.country_code, total: Number(p.total_price) });
    return json(r);
  }
  if (topic.startsWith("checkouts/")) {
    const items = (p.line_items || []).map((l) => `${l.quantity ?? 1}× ${l.title ?? "item"}`).join(", ");
    const r = await upsertCheckout(env, store, {
      ext_id: p.token ?? "",
      name: p.customer?.first_name || addr?.first_name || null,
      phone,
      email: p.email,
      country: addr?.country_code,
      locale: p.customer_locale,
      items,
      total: Number(p.total_price),
      currency: p.presentment_currency || p.currency,
      cart_url: p.abandoned_checkout_url,
    });
    return json(r);
  }
  return json({ ok: true, ignored: topic });
};
