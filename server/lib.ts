// Shared helpers for the Cloudflare Pages Functions in /functions.

export interface Env {
  DB: D1Database;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
  SESSION_SECRET: string;
  ADMIN_KEY: string;
  CRON_KEY: string;
}

export type User = {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  plan: "free" | "active" | "disabled";
  paid_until: string | null;
  created_at: string;
  last_seen: string | null;
};

export type Store = {
  id: string;
  user_id: string;
  name: string;
  url: string | null;
  platform: "woocommerce" | "shopify" | "other";
  shopify_secret_enc: string | null;
  default_lang: string;
  default_country: string | null;
  delay_min: number;
  second_nudge: number;
  second_after_h: number;
  discount_code: string | null;
  mode: "manual" | "auto";
  wa_phone_id: string | null;
  wa_token_enc: string | null;
  wa_template: string | null;
  wa_template_lang: string | null;
  last_event_at: string | null;
  created_at: string;
};

export const SCOPES = ["openid", "email", "profile"];
const SESSION_DAYS = 30;

export const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });

export function getCookie(request: Request, name: string): string | null {
  const raw = request.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export const cookie = (name: string, value: string, maxAgeSec: number) =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSec}`;

export const randomId = (bytes = 24) => {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/* ---------- encryption for stored refresh tokens ---------- */
async function key(secret: string) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function encrypt(secret: string, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await key(secret), new TextEncoder().encode(text)));
  return `${b64(iv)}.${b64(ct)}`;
}
export async function decrypt(secret: string, enc: string) {
  const [iv, ct] = enc.split(".");
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await key(secret), unb64(ct));
  return new TextDecoder().decode(pt);
}

/* ---------- sessions ---------- */
export async function createSession(env: Env, userId: string) {
  const id = randomId();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await env.DB.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").bind(id, userId, expires).run();
  return cookie("cp_session", id, SESSION_DAYS * 86400);
}

export async function currentUser(env: Env, request: Request): Promise<User | null> {
  const sid = getCookie(request, "cp_session");
  if (!sid) return null;
  const user = await env.DB.prepare(
    "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires_at > ?",
  )
    .bind(sid, new Date().toISOString())
    .first<User>();
  return user ?? null;
}

/* ---------- store ---------- */
export async function storeFor(env: Env, userId: string): Promise<Store | null> {
  return (await env.DB.prepare("SELECT * FROM stores WHERE user_id = ?").bind(userId).first<Store>()) ?? null;
}

export async function remindedThisMonth(env: Env, storeId: string, since: string): Promise<number> {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM carts WHERE store_id = ? AND reminded_at >= ?").bind(storeId, since).first<{ n: number }>();
  return r?.n ?? 0;
}

export const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

/* ---------- Google ---------- */
export async function googleToken(env: Env, body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, ...body }),
  });
  const data = (await res.json()) as Record<string, string | number>;
  if (!res.ok) throw new Error(String(data.error_description || data.error || "Google token error"));
  return data;
}

/** Reads the payload of a Google id_token. It comes straight from Google's token endpoint over TLS, so no signature check is needed. */
export function idTokenPayload(idToken: string): { sub: string; email: string; name?: string; picture?: string } {
  const part = idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part), (c) => c.charCodeAt(0))));
}

export const isAdmin = (env: Env, request: Request) => !!env.ADMIN_KEY && request.headers.get("x-admin-key") === env.ADMIN_KEY;
