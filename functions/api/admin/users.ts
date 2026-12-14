// Admin: list accounts with their store and usage, and change plans. Needs header x-admin-key.
import { Env, isAdmin, json, type User } from "../../../server/lib";
import { canRemind, monthStart } from "../../../shared/core";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!isAdmin(env, request)) return json({ ok: false, error: "Wrong admin key" }, 401);
  const { results } = await env.DB.prepare(
    `SELECT u.*, s.name AS store_name, s.url AS store_url, s.platform, s.mode, s.last_event_at,
       (SELECT COUNT(*) FROM carts c WHERE c.store_id = s.id AND c.reminded_at >= ?1) AS used,
       (SELECT COUNT(*) FROM carts c WHERE c.store_id = s.id AND c.status = 'recovered') AS recovered
     FROM users u LEFT JOIN stores s ON s.user_id = u.id ORDER BY u.created_at DESC LIMIT 1000`,
  )
    .bind(monthStart())
    .all<User & { used: number; recovered: number }>();
  return json({ ok: true, users: results.map((u) => ({ ...u, can: canRemind(u, u.used) })) });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!isAdmin(env, request)) return json({ ok: false, error: "Wrong admin key" }, 401);
  const b = (await request.json().catch(() => ({}))) as { id?: string; action?: string; months?: number };
  const u = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(String(b.id)).first<User>();
  if (!u) return json({ ok: false, error: "User not found" }, 404);
  if (b.action === "activate") {
    const months = Math.min(Math.max(Number(b.months) || 1, 1), 24);
    const base = u.plan === "active" && u.paid_until && new Date(u.paid_until) > new Date() ? new Date(u.paid_until) : new Date();
    base.setUTCMonth(base.getUTCMonth() + months);
    await env.DB.prepare("UPDATE users SET plan = 'active', paid_until = ? WHERE id = ?").bind(base.toISOString(), u.id).run();
  } else if (b.action === "free") {
    await env.DB.prepare("UPDATE users SET plan = 'free', paid_until = NULL WHERE id = ?").bind(u.id).run();
  } else if (b.action === "disable") {
    await env.DB.prepare("UPDATE users SET plan = 'disabled' WHERE id = ?").bind(u.id).run();
    await env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(u.id).run();
  } else return json({ ok: false, error: "Unknown action" }, 400);
  return json({ ok: true });
};
