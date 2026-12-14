// Dashboard: list carts and record one-tap sends / opt-outs.
import { Env, currentUser, json, remindedThisMonth, storeFor } from "../../server/lib";
import { canRemind, due, monthStart, type CartStatus } from "../../shared/core";

type Row = {
  id: string; name: string | null; phone: string | null; email: string | null; lang: string; country: string | null; items: string | null;
  total: number; currency: string; cart_url: string | null; status: CartStatus; created_at: string; updated_at: string;
  reminded_at: string | null; reminded2_at: string | null; closed_at: string | null; order_total: number | null; last_error: string | null;
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(env, request);
  if (!u) return json({ ok: false, error: "Please sign in." }, 401);
  const s = await storeFor(env, u.id);
  if (!s) return json({ ok: false, error: "No store" }, 404);
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { results } = await env.DB.prepare("SELECT * FROM carts WHERE store_id = ? AND updated_at >= ? ORDER BY updated_at DESC LIMIT 500")
    .bind(s.id, since)
    .all<Row>();
  const carts = results.map((c) => ({ ...c, due: c.phone ? due(c, s) : null }));
  const sum = (f: (c: Row) => boolean, v: (c: Row) => number = () => 1) => carts.filter(f).reduce((a, c) => a + v(c), 0);
  return json({
    ok: true,
    carts,
    stats: {
      carts: carts.length,
      withPhone: sum((c) => !!c.phone),
      reminded: sum((c) => !!c.reminded_at),
      recovered: sum((c) => c.status === "recovered"),
      recoveredValue: sum((c) => c.status === "recovered", (c) => c.order_total || c.total),
      ordered: sum((c) => c.status === "ordered"),
    },
  });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(env, request);
  if (!u) return json({ ok: false, error: "Please sign in." }, 401);
  const s = await storeFor(env, u.id);
  if (!s) return json({ ok: false, error: "No store" }, 404);
  const b = (await request.json().catch(() => ({}))) as { id?: string; action?: string };
  const cart = await env.DB.prepare("SELECT id, status FROM carts WHERE id = ? AND store_id = ?").bind(String(b.id), s.id).first<{ id: string; status: CartStatus }>();
  if (!cart) return json({ ok: false, error: "Cart not found" }, 404);
  const now = new Date().toISOString();

  if (b.action === "sent" || b.action === "sent2") {
    if (b.action === "sent") {
      const used = await remindedThisMonth(env, s.id, monthStart());
      const can = canRemind(u, used);
      if (!can.ok) return json({ ok: false, error: can.reason }, 402);
      await env.DB.prepare("UPDATE carts SET status = 'sent', reminded_at = ? WHERE id = ? AND status = 'open'").bind(now, cart.id).run();
    } else {
      await env.DB.prepare("UPDATE carts SET status = 'sent2', reminded2_at = ? WHERE id = ? AND status = 'sent'").bind(now, cart.id).run();
    }
  } else if (b.action === "optout") {
    await env.DB.prepare("UPDATE carts SET status = 'optout', closed_at = ? WHERE id = ?").bind(now, cart.id).run();
  } else if (b.action === "delete") {
    await env.DB.prepare("DELETE FROM carts WHERE id = ?").bind(cart.id).run();
  } else return json({ ok: false, error: "Unknown action" }, 400);
  return json({ ok: true });
};
