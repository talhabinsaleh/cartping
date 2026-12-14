// Google redirects here. Exchange the code, create or update the user, start a session.
import { Env, createSession, cookie, getCookie, googleToken, idTokenPayload, randomId } from "../../../server/lib";

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const fail = (why: string) => Response.redirect(`${url.origin}/?error=${encodeURIComponent(why)}`, 302);

  if (url.searchParams.get("error")) return fail("Google sign-in was cancelled.");
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || state !== getCookie(request, "cp_state")) return fail("Sign-in expired. Please try again.");

  let tokens;
  try {
    tokens = await googleToken(env, { code: code, grant_type: "authorization_code", redirect_uri: `${url.origin}/api/auth/callback` });
  } catch (e) {
    return fail((e as Error).message);
  }

  const p = idTokenPayload(String(tokens.id_token));
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO users (id, email, name, picture, last_seen) VALUES (?1, ?2, ?3, ?4, ?5)
     ON CONFLICT(id) DO UPDATE SET email = ?2, name = ?3, picture = ?4, last_seen = ?5`,
  )
    .bind(p.sub, p.email, p.name ?? null, p.picture ?? null, now)
    .run();
  // every account gets its store on first sign-in; the id doubles as the public key in the snippet
  await env.DB.prepare("INSERT OR IGNORE INTO stores (id, user_id) VALUES (?, ?)").bind("cp_" + randomId(12), p.sub).run();

  const headers = new Headers({ location: `${url.origin}/app` });
  headers.append("set-cookie", await createSession(env, p.sub));
  headers.append("set-cookie", cookie("cp_state", "", 0));
  return new Response(null, { status: 302, headers });
};
