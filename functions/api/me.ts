// The signed-in account, its store settings (secrets never leave the server) and this month's usage.
import { Env, currentUser, json, remindedThisMonth, storeFor } from "../../server/lib";
import { canRemind, monthStart } from "../../shared/core";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const u = await currentUser(env, request);
  if (!u) return json({ signedIn: false });
  const s = await storeFor(env, u.id);
  if (!s) return json({ signedIn: false });
  const used = await remindedThisMonth(env, s.id, monthStart());
  const { shopify_secret_enc, wa_token_enc, ...store } = s;
  return json({
    signedIn: true,
    user: { email: u.email, name: u.name, picture: u.picture, plan: u.plan, paidUntil: u.paid_until },
    store: { ...store, hasShopifySecret: !!shopify_secret_enc, hasWaToken: !!wa_token_enc },
    usage: { used, ...canRemind(u, used) },
  });
};
