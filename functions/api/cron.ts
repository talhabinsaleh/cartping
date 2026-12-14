// Called every 5 minutes by the cartping-cron worker. Sends due reminders for stores in automatic mode.
import { Env, Store, User, decrypt, json, remindedThisMonth } from "../../server/lib";
import { canRemind, due, monthStart, type CartStatus } from "../../shared/core";
import { sendTemplate } from "../../server/whatsapp";

type Cart = { id: string; name: string | null; phone: string; cart_url: string | null; status: CartStatus; updated_at: string; reminded_at: string | null };

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.CRON_KEY || request.headers.get("x-cron-key") !== env.CRON_KEY) return json({ ok: false }, 401);
  const { results: stores } = await env.DB.prepare(
    "SELECT * FROM stores WHERE mode = 'auto' AND wa_phone_id IS NOT NULL AND wa_token_enc IS NOT NULL AND wa_template IS NOT NULL",
  ).all<Store>();

  const since = new Date(Date.now() - 8 * 864e5).toISOString();
  let sent = 0, failed = 0;
  for (const s of stores) {
    const u = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(s.user_id).first<User>();
    if (!u) continue;
    const token = await decrypt(env.SESSION_SECRET, s.wa_token_enc!);
    let used = await remindedThisMonth(env, s.id, monthStart());
    const { results: carts } = await env.DB.prepare(
      "SELECT id, name, phone, cart_url, status, updated_at, reminded_at FROM carts WHERE store_id = ? AND phone IS NOT NULL AND status IN ('open','sent') AND updated_at >= ? LIMIT 200",
    )
      .bind(s.id, since)
      .all<Cart>();

    let budget = 40; // per store per run: keeps one big store from starving the rest
    for (const c of carts) {
      const which = due(c, s);
      if (!which || !c.cart_url || budget <= 0) continue;
      if (which === "first" && !canRemind(u, used).ok) break;
      const r = await sendTemplate({
        phoneId: s.wa_phone_id!,
        token,
        to: c.phone,
        template: s.wa_template!,
        lang: s.wa_template_lang || "en",
        name: (c.name || "").split(/\s+/)[0] || "there",
        link: c.cart_url,
      });
      budget--;
      const now = new Date().toISOString();
      if (r.ok) {
        sent++;
        if (which === "first") {
          used++;
          await env.DB.prepare("UPDATE carts SET status = 'sent', reminded_at = ?, last_error = NULL WHERE id = ?").bind(now, c.id).run();
        } else await env.DB.prepare("UPDATE carts SET status = 'sent2', reminded2_at = ?, last_error = NULL WHERE id = ?").bind(now, c.id).run();
      } else {
        failed++;
        await env.DB.prepare("UPDATE carts SET last_error = ? WHERE id = ?").bind(r.error, c.id).run();
      }
    }
  }
  return json({ ok: true, stores: stores.length, sent, failed });
};
