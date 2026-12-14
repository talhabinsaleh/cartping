// Save store settings. Secrets (Shopify signing key, WhatsApp token) are encrypted and never sent back.
import { Env, currentUser, encrypt, json, storeFor } from "../../server/lib";
import { LANGS } from "../../shared/core";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v: unknown, min: number, max: number, d: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d;
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(env, request);
  if (!u) return json({ ok: false, error: "Please sign in." }, 401);
  const s = await storeFor(env, u.id);
  if (!s) return json({ ok: false, error: "No store" }, 404);
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;

  let url = str(b.url, 200) || null;
  if (url && !/^https?:\/\//.test(url)) url = "https://" + url;
  if (url) url = url.replace(/\/+$/, "");
  const platform = ["woocommerce", "shopify", "other"].includes(String(b.platform)) ? String(b.platform) : s.platform;
  const lang = (LANGS as readonly string[]).includes(String(b.default_lang)) ? String(b.default_lang) : s.default_lang;
  const country = /^[A-Za-z]{2}$/.test(String(b.default_country)) ? String(b.default_country).toUpperCase() : null;
  const mode = b.mode === "auto" ? "auto" : "manual";
  const code = str(b.discount_code, 40).replace(/[^\w-]/g, "") || null;

  // only replace secrets when a new value was typed
  const shopifySecret = str(b.shopify_secret, 200);
  const waToken = str(b.wa_token, 1000);
  const shopifyEnc = shopifySecret ? await encrypt(env.SESSION_SECRET, shopifySecret) : s.shopify_secret_enc;
  const waEnc = waToken ? await encrypt(env.SESSION_SECRET, waToken) : s.wa_token_enc;

  await env.DB.prepare(
    `UPDATE stores SET name = ?, url = ?, platform = ?, default_lang = ?, default_country = ?, delay_min = ?, second_nudge = ?, second_after_h = ?,
     discount_code = ?, mode = ?, wa_phone_id = ?, wa_template = ?, wa_template_lang = ?, shopify_secret_enc = ?, wa_token_enc = ? WHERE id = ?`,
  )
    .bind(
      str(b.name, 80) || s.name,
      url,
      platform,
      lang,
      country,
      int(b.delay_min, 15, 24 * 60, s.delay_min),
      b.second_nudge ? 1 : 0,
      int(b.second_after_h, 6, 72, s.second_after_h),
      code,
      mode,
      str(b.wa_phone_id, 40).replace(/\D/g, "") || null,
      str(b.wa_template, 80).replace(/[^a-z0-9_]/g, "") || null,
      str(b.wa_template_lang, 10).replace(/[^A-Za-z_]/g, "") || "en",
      shopifyEnc,
      waEnc,
      s.id,
    )
    .run();
  return json({ ok: true });
};
