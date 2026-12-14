// Public endpoint for the store snippet (cp.js). Body is sent as text/plain to avoid CORS preflights.
import { Env, Store, cors, json } from "../../server/lib";
import { recordOrder, upsertCheckout } from "../../server/ingest";

export const onRequestOptions: PagesFunction<Env> = async () => new Response(null, { status: 204, headers: cors });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const raw = await request.text();
  if (raw.length > 8000) return json({ ok: false, error: "too large" }, 413, cors);
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "bad json" }, 400, cors);
  }
  const store = await env.DB.prepare("SELECT * FROM stores WHERE id = ?").bind(String(b.store ?? "")).first<Store>();
  if (!store) return json({ ok: false, error: "unknown store" }, 404, cors);

  const s = (k: string) => (b[k] == null ? null : String(b[k]));
  const n = (k: string) => (b[k] == null ? null : Number(b[k]));
  const res =
    b.type === "order"
      ? await recordOrder(env, store, { ext_id: s("ext_id"), phone: s("phone"), email: s("email"), country: s("country"), total: n("total") })
      : await upsertCheckout(env, store, {
          ext_id: s("ext_id") ?? "",
          name: s("name"),
          phone: s("phone"),
          email: s("email"),
          country: s("country"),
          locale: s("locale"),
          items: s("items"),
          total: n("total"),
          currency: s("currency"),
          cart_url: s("cart_url"),
        });
  return json(res, res.ok ? 200 : 400, cors);
};
