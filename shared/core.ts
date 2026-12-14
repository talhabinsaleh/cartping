// CartPing core rules. Pure functions, shared by the API (functions/) and the dashboard (src/), unit-tested in core.test.ts.

/* ---------------- phone numbers ---------------- */

// Calling codes for the countries CartPing's stores sell to most. Unknown countries keep the number only if it already has a +.
export const CALLING: Record<string, string> = {
  BD: "880", IN: "91", PK: "92", LK: "94", NP: "977", BR: "55", PT: "351", MX: "52", AR: "54", CO: "57", CL: "56", PE: "51",
  ES: "34", TR: "90", ID: "62", MY: "60", SG: "65", PH: "63", TH: "66", VN: "84", AE: "971", SA: "966", EG: "20", MA: "212",
  NG: "234", KE: "254", ZA: "27", GH: "233", US: "1", CA: "1", GB: "44", IE: "353", DE: "49", FR: "33", IT: "39", NL: "31",
  BE: "32", AU: "61", NZ: "64",
};

/** Returns digits in international form without "+" (what wa.me and the WhatsApp API want), or null if it can't be trusted. */
export function normalizePhone(raw: string | null | undefined, country?: string | null): string | null {
  if (!raw) return null;
  const s = String(raw).trim();
  const plus = s.startsWith("+") || s.startsWith("00");
  let d = s.replace(/\D/g, "");
  if (s.startsWith("00")) d = d.slice(2);
  if (!d) return null;
  if (!plus) {
    const cc = country ? CALLING[country.toUpperCase()] : undefined;
    if (cc && d.startsWith(cc) && d.length > cc.length + 6) {
      // already has the country code, written without +
    } else if (cc) {
      d = cc + d.replace(/^0+/, ""); // local number: drop trunk zero(s)
    } else return null;
  }
  return d.length >= 10 && d.length <= 15 ? d : null; // shortest real mobile with country code is 10 digits (e.g. Singapore)
}

/* ---------------- language + messages ---------------- */

export const LANGS = ["en", "pt", "es", "tr", "id", "fr", "de", "ar", "hi", "bn"] as const;
export type Lang = (typeof LANGS)[number];

const BY_COUNTRY: Record<string, Lang> = {
  BR: "pt", PT: "pt", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es", ES: "es", TR: "tr", ID: "id", FR: "fr", BE: "fr", MA: "fr",
  DE: "de", AE: "ar", SA: "ar", EG: "ar", BD: "bn",
};

/** Shopper's language: checkout locale first, then country, then the store default. */
export function pickLang(locale?: string | null, country?: string | null, fallback: Lang = "en"): Lang {
  const l = (locale || "").slice(0, 2).toLowerCase();
  if ((LANGS as readonly string[]).includes(l)) return l as Lang;
  const c = (country || "").toUpperCase();
  return BY_COUNTRY[c] ?? fallback;
}

type Vars = { name: string; store: string; link: string; code?: string | null };

// {name} {store} {link} {code}. Short, friendly, no pressure — this is what gets read on WhatsApp.
export const TEMPLATES: Record<Lang, { first: string; second: string }> = {
  en: {
    first: "Hi {name}! You left something in your cart at {store}. It's saved for you here: {link}",
    second: "Hi {name}, your cart at {store} is still waiting. Use code {code} for a little discount: {link}",
  },
  pt: {
    first: "Oi {name}! Você deixou itens no carrinho da {store}. Estão guardados aqui: {link}",
    second: "Oi {name}, seu carrinho na {store} ainda está esperando. Use o cupom {code} para um desconto: {link}",
  },
  es: {
    first: "¡Hola {name}! Dejaste algo en tu carrito de {store}. Lo guardamos aquí: {link}",
    second: "Hola {name}, tu carrito en {store} te sigue esperando. Usa el código {code} para un descuento: {link}",
  },
  tr: {
    first: "Merhaba {name}! {store} sepetinizde ürünler kaldı. Sizin için burada: {link}",
    second: "Merhaba {name}, {store} sepetiniz hâlâ bekliyor. {code} koduyla küçük bir indirim: {link}",
  },
  id: {
    first: "Hai {name}! Ada barang yang tertinggal di keranjang {store}. Masih tersimpan di sini: {link}",
    second: "Hai {name}, keranjang Anda di {store} masih menunggu. Pakai kode {code} untuk diskon: {link}",
  },
  fr: {
    first: "Bonjour {name} ! Vous avez laissé des articles dans votre panier {store}. Ils vous attendent ici : {link}",
    second: "Bonjour {name}, votre panier {store} vous attend toujours. Code {code} pour une petite remise : {link}",
  },
  de: {
    first: "Hallo {name}! In deinem Warenkorb bei {store} liegt noch etwas. Hier geht's weiter: {link}",
    second: "Hallo {name}, dein Warenkorb bei {store} wartet noch. Mit dem Code {code} gibt's einen kleinen Rabatt: {link}",
  },
  ar: {
    first: "مرحبًا {name}! تركت منتجات في سلتك في {store}. ما زالت محفوظة هنا: {link}",
    second: "مرحبًا {name}، سلتك في {store} ما زالت بانتظارك. استخدم الكود {code} لخصم بسيط: {link}",
  },
  hi: {
    first: "नमस्ते {name}! {store} पर आपकी कार्ट में कुछ सामान रह गया है। यहाँ से पूरा करें: {link}",
    second: "नमस्ते {name}, {store} पर आपकी कार्ट अब भी इंतज़ार कर रही है। कोड {code} से छोटी छूट पाएं: {link}",
  },
  bn: {
    first: "হ্যালো {name}! {store}-এ আপনার কার্টে কিছু পণ্য রয়ে গেছে। এখানে সংরক্ষিত আছে: {link}",
    second: "হ্যালো {name}, {store}-এ আপনার কার্ট এখনও অপেক্ষা করছে। কোড {code} দিয়ে ছোট একটি ছাড় নিন: {link}",
  },
};

export function message(lang: Lang, which: "first" | "second", v: Vars): string {
  const t = TEMPLATES[lang] ?? TEMPLATES.en;
  // a second message without a discount code falls back to the gentle first one
  const tpl = which === "second" && v.code ? t.second : t.first;
  const name = (v.name || "").trim().split(/\s+/)[0] || "there";
  return tpl.replace("{name}", name).replace("{store}", v.store).replace("{link}", v.link).replace("{code}", v.code ?? "");
}

export const waLink = (phone: string, text: string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;

/* ---------------- cart lifecycle ---------------- */

export type CartStatus = "open" | "sent" | "sent2" | "recovered" | "ordered" | "optout";

export type CartTiming = {
  status: CartStatus;
  updated_at: string; // last activity on the checkout
  reminded_at: string | null;
};

export type StoreTiming = { delay_min: number; second_nudge: number; second_after_h: number };

/** Which message (if any) is due now. Only carts with a phone get here. */
export function due(c: CartTiming, s: StoreTiming, now = new Date()): "first" | "second" | null {
  const age = (iso: string) => (now.getTime() - new Date(iso).getTime()) / 60000;
  if (c.status === "open") {
    const a = age(c.updated_at);
    // too old to be relevant (a week) — don't message people about long-forgotten carts
    return a >= s.delay_min && a <= 7 * 24 * 60 ? "first" : null;
  }
  if (c.status === "sent" && s.second_nudge && c.reminded_at) {
    return age(c.reminded_at) >= s.second_after_h * 60 && age(c.reminded_at) <= 7 * 24 * 60 ? "second" : null;
  }
  return null;
}

/** When an order arrives: a cart that was reminded becomes "recovered" (we earned it); one that wasn't is just "ordered". */
export function onOrder(status: CartStatus): CartStatus {
  if (status === "sent" || status === "sent2") return "recovered";
  if (status === "recovered" || status === "optout") return status;
  return "ordered";
}

/* ---------------- plan ---------------- */

export const FREE_REMINDERS = 25;

export type Plan = { plan: "free" | "active" | "disabled"; paid_until: string | null };

/** Free plan: 25 reminded carts per calendar month. Paid: unlimited until paid_until. */
export function canRemind(p: Plan, remindedThisMonth: number, now = new Date()) {
  if (p.plan === "disabled") return { ok: false, reason: "disabled" as const, left: 0 };
  if (p.plan === "active" && (!p.paid_until || new Date(p.paid_until) > now)) return { ok: true, reason: "paid" as const, left: Infinity };
  const left = Math.max(0, FREE_REMINDERS - remindedThisMonth);
  return { ok: left > 0, reason: left > 0 ? ("free" as const) : ("limit" as const), left };
}

export const monthStart = (now = new Date()) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

/* ---------------- money ---------------- */

export function money(amount: number, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${Math.round(amount)} ${currency}`;
  }
}
