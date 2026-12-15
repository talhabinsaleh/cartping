"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { site, waMe } from "@/lib/site";
import { LANGS, message, money, waLink, type Lang } from "../../../shared/core";

type Store = {
  id: string; name: string; url: string | null; platform: "woocommerce" | "shopify" | "other"; default_lang: string; default_country: string | null;
  delay_min: number; second_nudge: number; second_after_h: number; discount_code: string | null; mode: "manual" | "auto";
  wa_phone_id: string | null; wa_template: string | null; wa_template_lang: string | null; last_event_at: string | null;
  hasShopifySecret: boolean; hasWaToken: boolean;
};
type Me = {
  signedIn: boolean;
  user?: { email: string; name: string | null; plan: string; paidUntil: string | null };
  store?: Store;
  usage?: { used: number; ok: boolean; reason: string; left: number | null };
};
type Cart = {
  id: string; name: string | null; phone: string | null; email: string | null; lang: string; country: string | null; items: string | null; total: number;
  currency: string; cart_url: string | null; status: string; updated_at: string; reminded_at: string | null; order_total: number | null; last_error: string | null;
  due: "first" | "second" | null;
};
type Stats = { carts: number; withPhone: number; reminded: number; recovered: number; recoveredValue: number; ordered: number };

/* ---------- demo data ---------- */
const ago = (m: number) => new Date(Date.now() - m * 60000).toISOString();
const DEMO_STORE: Store = {
  id: "cp_demo", name: "Loja Linho", url: "https://loja-linho.example", platform: "woocommerce", default_lang: "pt", default_country: "BR", delay_min: 45,
  second_nudge: 1, second_after_h: 24, discount_code: "VOLTA10", mode: "manual", wa_phone_id: null, wa_template: null, wa_template_lang: "pt_BR",
  last_event_at: ago(3), hasShopifySecret: false, hasWaToken: false,
};
const DEMO_CARTS: Cart[] = [
  { id: "d1", name: "Ana", phone: "5511987654321", email: null, lang: "pt", country: "BR", items: "1× Vestido de linho", total: 84, currency: "USD", cart_url: "https://loja-linho.example/checkout/", status: "open", updated_at: ago(52), reminded_at: null, order_total: null, last_error: null, due: "first" },
  { id: "d2", name: "Mehmet", phone: "905321234567", email: null, lang: "tr", country: "TR", items: "1× Leather sneakers", total: 112, currency: "USD", cart_url: "https://loja-linho.example/checkout/", status: "open", updated_at: ago(70), reminded_at: null, order_total: null, last_error: null, due: "first" },
  { id: "d3", name: "Priya", phone: "919812345678", email: null, lang: "en", country: "IN", items: "1× Cotton kurta set", total: 46, currency: "USD", cart_url: "https://loja-linho.example/checkout/", status: "sent", updated_at: ago(1600), reminded_at: ago(1500), order_total: null, last_error: null, due: "second" },
  { id: "d4", name: "Lucía", phone: "5215512345678", email: null, lang: "es", country: "MX", items: "2× Linen shirt", total: 128, currency: "USD", cart_url: "https://loja-linho.example/checkout/", status: "recovered", updated_at: ago(900), reminded_at: ago(850), order_total: 128, last_error: null, due: null },
  { id: "d5", name: "Rafi", phone: "8801712345678", email: null, lang: "bn", country: "BD", items: "1× Panjabi", total: 39, currency: "USD", cart_url: "https://loja-linho.example/checkout/", status: "open", updated_at: ago(12), reminded_at: null, order_total: null, last_error: null, due: null },
  { id: "d6", name: "João", phone: null, email: "joao@example.com", lang: "pt", country: "BR", items: "1× Saia midi", total: 59, currency: "USD", cart_url: null, status: "ordered", updated_at: ago(300), reminded_at: null, order_total: 59, last_error: null, due: null },
];
const demoStats = (c: Cart[]): Stats => ({
  carts: c.length, withPhone: c.filter((x) => x.phone).length, reminded: c.filter((x) => x.reminded_at).length,
  recovered: c.filter((x) => x.status === "recovered").length, recoveredValue: c.filter((x) => x.status === "recovered").reduce((a, x) => a + (x.order_total || x.total), 0),
  ordered: c.filter((x) => x.status === "ordered").length,
});

const STATUS: Record<string, { label: string; cls: string }> = {
  open: { label: "Waiting", cls: "text-muted" },
  sent: { label: "Reminded", cls: "text-[#1d6fb8]" },
  sent2: { label: "Reminded twice", cls: "text-[#1d6fb8]" },
  recovered: { label: "Recovered", cls: "text-brand font-semibold" },
  ordered: { label: "Bought (no reminder)", cls: "text-muted" },
  optout: { label: "Opted out", cls: "text-marker" },
};
const since = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};

export default function AppPage() {
  const router = useRouter();
  const [demo, setDemo] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [carts, setCarts] = useState<Cart[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [tab, setTab] = useState<"carts" | "setup" | "settings">("carts");
  const [filter, setFilter] = useState<"due" | "all" | "recovered">("due");
  const [error, setError] = useState("");

  const loadCarts = useCallback(async () => {
    const r = await fetch("/api/carts", { cache: "no-store" });
    const j = await r.json();
    if (j.ok) {
      setCarts(j.carts);
      setStats(j.stats);
    }
  }, []);
  const loadMe = useCallback(async () => {
    const m: Me = await fetch("/api/me", { cache: "no-store" }).then((r) => r.json());
    if (!m.signedIn) return router.replace("/");
    setMe(m);
    if (!m.store?.last_event_at) setTab("setup");
  }, [router]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("demo")) {
      /* eslint-disable react-hooks/set-state-in-effect -- demo mode is decided once from the URL */
      setDemo(true);
      setMe({ signedIn: true, user: { email: "demo@cartping.app", name: "Demo shop", plan: "free", paidUntil: null }, store: DEMO_STORE, usage: { used: 2, ok: true, reason: "free", left: 23 } });
      setCarts(DEMO_CARTS);
      setStats(demoStats(DEMO_CARTS));
      /* eslint-enable react-hooks/set-state-in-effect */
      return;
    }
    (async () => {
      try {
        await loadMe();
        await loadCarts();
      } catch {
        setError("Could not reach CartPing. Please refresh.");
      }
    })();
  }, [loadMe, loadCarts]);

  // refresh the list every minute so new carts show up
  useEffect(() => {
    if (demo || !me) return;
    const t = setInterval(loadCarts, 60000);
    return () => clearInterval(t);
  }, [demo, me, loadCarts]);

  async function act(c: Cart, action: "sent" | "sent2" | "optout" | "delete") {
    if (demo) {
      const now = new Date().toISOString();
      const next = carts.map((x) =>
        x.id !== c.id ? x : action === "sent" ? { ...x, status: "sent", reminded_at: now, due: null } : action === "sent2" ? { ...x, status: "sent2", due: null } : action === "optout" ? { ...x, status: "optout", due: null } : x,
      ).filter((x) => !(action === "delete" && x.id === c.id));
      setCarts(next);
      setStats(demoStats(next));
      return;
    }
    const r = await fetch("/api/carts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: c.id, action }) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) setError(j.error === "limit" ? "You've used your 25 free reminders this month. Upgrade for unlimited." : j.error || "Something went wrong.");
    await Promise.all([loadCarts(), loadMe()]);
  }

  function sendNow(c: Cart) {
    if (!c.phone || !me?.store) return;
    const s = me.store;
    const text = message((c.lang as Lang) || "en", c.due === "second" ? "second" : "first", {
      name: c.name || "",
      store: s.name,
      link: c.cart_url || s.url || "",
      code: s.discount_code,
    });
    window.open(waLink(c.phone, text), "_blank", "noopener");
    act(c, c.due === "second" ? "sent2" : "sent");
  }

  const shown = useMemo(
    () => carts.filter((c) => (filter === "due" ? !!c.due : filter === "recovered" ? c.status === "recovered" : true)),
    [carts, filter],
  );

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/");
  }

  if (!me || !me.store) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 text-muted">
        {error || (<><span className="spin h-5 w-5 rounded-full border-2 border-brand border-t-transparent" /> Loading your shop…</>)}
      </div>
    );
  }
  const s = me.store;
  const paid = me.user?.plan === "active";

  return (
    <div className="min-h-screen">
      <header className="border-b rule">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Logo />
          <div className="flex items-center gap-5 text-[15px] text-muted">
            <span className="hidden sm:inline">{me.user?.email}</span>
            {demo ? <Link href="/" className="hover:text-ink">Exit demo</Link> : <button onClick={logout} className="hover:text-ink">Sign out</button>}
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-6 px-5">
          {(["carts", "setup", "settings"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`border-b-2 pb-3 text-[15px] capitalize ${tab === t ? "border-ink font-semibold" : "border-transparent text-muted hover:text-ink"}`}>
              {t === "carts" ? "Carts" : t === "setup" ? "Connect shop" : "Messages & settings"}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8">
        {demo && (
          <p className="mb-6 border-l-4 border-brand bg-card px-4 py-3 text-[15px]">
            <b>Demo shop</b> with made-up carts. Press a WhatsApp button to see the message it writes. <a href="/api/auth/google" className="font-semibold underline">Sign in with Google</a> to connect your own shop.
          </p>
        )}
        {!paid && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-2 border-ink bg-card px-4 py-3 text-[15px]">
            <span>Free plan: <b>{me.usage?.used ?? 0} of 25</b> reminders used this month.</span>
            <a href={waMe(`Hi Talha, I'd like CartPing unlimited (${site.price}) for ${me.user?.email}`)} className="font-semibold underline decoration-brand decoration-2 underline-offset-4">
              Unlimited for {site.price} →
            </a>
          </div>
        )}
        {error && <p className="mb-6 border-l-4 border-marker bg-card px-4 py-3 text-[15px]">{error}</p>}

        {tab === "carts" && stats && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Carts (30 days)" value={String(stats.carts)} sub={`${stats.withPhone} with a WhatsApp number`} />
              <Stat label="Reminded" value={String(stats.reminded)} sub={`${carts.filter((c) => c.due).length} waiting for a message now`} />
              <Stat label="Recovered" value={String(stats.recovered)} sub={stats.reminded ? `${Math.round((stats.recovered / stats.reminded) * 100)}% of reminded carts` : "—"} />
              <div className="bg-brand p-5 text-paper">
                <p className="text-sm text-paper/80">Money back</p>
                <p className="mt-1 font-display text-3xl font-medium">{money(stats.recoveredValue, carts[0]?.currency || "USD")}</p>
                <p className="mt-1 text-sm text-paper/80">from orders after a reminder</p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                {([["due", "Send now"], ["all", "All carts"], ["recovered", "Recovered"]] as const).map(([f, l]) => (
                  <button key={f} onClick={() => setFilter(f)} className={`px-3.5 py-1.5 text-[15px] ${filter === f ? "bg-ink text-paper" : "border border-line hover:border-ink"}`}>
                    {l}{f === "due" ? ` (${carts.filter((c) => c.due).length})` : ""}
                  </button>
                ))}
              </div>
              <p className="text-sm text-muted">{s.mode === "auto" ? "Automatic mode: due carts are sent every 5 minutes." : "One-tap mode: press the button, WhatsApp opens with the message ready."}</p>
            </div>

            <div className="mt-4 overflow-x-auto border-2 border-ink bg-card">
              <table className="w-full min-w-[820px] text-left text-[15px]">
                <thead className="border-b-2 border-ink font-mono text-xs uppercase tracking-wider text-muted">
                  <tr><th className="p-3">Shopper</th><th>Cart</th><th>Left</th><th>Status</th><th className="pr-3 text-right">Action</th></tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.id} className="border-b rule align-top last:border-0">
                      <td className="p-3">
                        <b>{c.name || "No name"}</b> <span className="font-mono text-xs uppercase text-muted">{c.lang}</span>
                        <br /><span className="text-sm text-muted">{c.phone ? `+${c.phone}` : c.email || "no phone yet"}</span>
                      </td>
                      <td className="py-3 pr-3">
                        <span className="font-semibold">{money(c.order_total || c.total, c.currency)}</span>
                        <br /><span className="text-sm text-muted">{c.items || "—"}</span>
                      </td>
                      <td className="py-3 pr-3 text-sm text-muted">{since(c.updated_at)}</td>
                      <td className={`py-3 pr-3 text-sm ${STATUS[c.status]?.cls}`}>
                        {STATUS[c.status]?.label}
                        {c.last_error && <span className="block text-marker" title={c.last_error}>send failed</span>}
                      </td>
                      <td className="py-3 pr-3 text-right">
                        {c.due && c.phone && s.mode === "manual" && (
                          <button onClick={() => sendNow(c)} className="whitespace-nowrap bg-wa px-3 py-1.5 text-sm font-semibold text-ink hover:brightness-95">
                            {c.due === "second" ? "Send 2nd nudge" : "Send on WhatsApp"}
                          </button>
                        )}
                        {c.due && s.mode === "auto" && <span className="text-sm text-muted">sending soon</span>}
                        {["open", "sent"].includes(c.status) && (
                          <button onClick={() => act(c, "optout")} className="ml-3 text-sm text-muted underline hover:text-marker">opt out</button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {shown.length === 0 && (
                    <tr><td colSpan={5} className="p-10 text-center text-muted">
                      {filter === "due" ? `Nothing to send right now. Carts become due ${s.delay_min} minutes after the shopper leaves.` : "No carts yet. Check “Connect shop” to start collecting them."}
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === "setup" && <Setup store={s} demo={demo} />}
        {tab === "settings" && <Settings store={s} demo={demo} onSaved={loadMe} />}
      </main>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="border-2 border-ink bg-card p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-3xl font-medium">{value}</p>
      <p className="mt-1 text-sm text-muted">{sub}</p>
    </div>
  );
}

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="mt-2 flex items-stretch border-2 border-ink bg-white">
      <code className="flex-1 overflow-x-auto whitespace-nowrap px-3 py-2.5 font-mono text-[13px]">{text}</code>
      <button onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }} className="border-l-2 border-ink px-3 text-sm font-semibold hover:bg-paper-2">
        {done ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function Setup({ store, demo }: { store: Store; demo: boolean }) {
  const [platform, setPlatform] = useState(store.platform);
  const base = typeof window !== "undefined" ? window.location.origin : site.url;
  const hook = `${base}/api/shopify/${store.id}`;
  const snippet = `<script src="${base}/cp.js" data-store="${store.id}" data-currency="USD" defer></script>`;
  return (
    <div className="grid gap-10 md:grid-cols-[1fr_300px]">
      <div>
        <h2 className="font-display text-3xl font-medium">Connect your shop</h2>
        <div className="mt-4 flex gap-2">
          {(["shopify", "woocommerce", "other"] as const).map((p) => (
            <button key={p} onClick={() => setPlatform(p)} className={`px-3.5 py-1.5 text-[15px] ${platform === p ? "bg-ink text-paper" : "border border-line hover:border-ink"}`}>
              {p === "shopify" ? "Shopify" : p === "woocommerce" ? "WooCommerce" : "Other shop"}
            </button>
          ))}
        </div>

        {platform === "shopify" && (
          <ol className="mt-6 space-y-6 text-[15px] leading-relaxed">
            <li><b>1.</b> In Shopify admin open <b>Settings → Notifications → Webhooks</b> and press <b>Create webhook</b>.</li>
            <li>
              <b>2.</b> Create three webhooks, all with format <b>JSON</b> and this URL:
              <Copy text={hook} />
              <span className="mt-2 block text-muted">Events: <b>Checkout creation</b>, <b>Checkout update</b>, <b>Order creation</b>.</span>
            </li>
            <li>
              <b>3.</b> Under the list Shopify shows <i>&quot;Your webhooks will be signed with …&quot;</i>. Copy that key into <b>Messages &amp; settings → Shopify webhook key</b>, so CartPing only accepts real events from your shop.
            </li>
            <li><b>4.</b> Shopify asks for a phone number at checkout only if you turn it on: <b>Settings → Checkout → Customer contact → Phone number: optional or required</b>.</li>
          </ol>
        )}
        {platform === "woocommerce" && (
          <ol className="mt-6 space-y-6 text-[15px] leading-relaxed">
            <li>
              <b>1.</b> Add this one line to your site, on every page (for example with the free <i>WPCode</i> plugin → Header &amp; Footer → Footer):
              <Copy text={snippet} />
              <span className="mt-2 block text-muted">Change <code>USD</code> to your shop&apos;s currency if needed.</span>
            </li>
            <li><b>2.</b> That&apos;s it. When a shopper types their phone at checkout and leaves, the cart shows up here. When they finish, the thank-you page closes it.</li>
            <li><b>3.</b> Test it: open your checkout in a private window, type a name and phone, wait a few seconds and come back to the Carts tab.</li>
          </ol>
        )}
        {platform === "other" && (
          <ol className="mt-6 space-y-6 text-[15px] leading-relaxed">
            <li><b>1.</b> Add the script to your site:<Copy text={snippet} /></li>
            <li>
              <b>2.</b> When the shopper has typed a phone number at checkout, call:
              <Copy text={`CartPing.checkout({ name, phone, email, country: "BR", items: "1× Dress", total: 84, cart_url: "https://yourshop.com/checkout" })`} />
            </li>
            <li><b>3.</b> On the order-complete page call:<Copy text={`CartPing.order({ phone, email, total: 84 })`} /></li>
          </ol>
        )}
      </div>
      <aside className="self-start border-2 border-ink bg-card p-5 text-[15px]">
        <p className="font-mono text-xs uppercase tracking-widest text-muted">Status</p>
        <p className="mt-2 font-semibold">{store.last_event_at ? `Connected · last event ${since(store.last_event_at)}` : "Waiting for the first cart"}</p>
        <p className="mt-4 text-muted">Stuck? Send me your shop link and I&apos;ll set it up with you, free.</p>
        <a href={waMe(`Hi Talha, please help me connect CartPing (${store.id})`)} className="mt-3 inline-block bg-ink px-4 py-2 font-semibold text-paper hover:bg-brand">
          {demo ? "Ask for help" : "Help me connect"}
        </a>
      </aside>
    </div>
  );
}

function L({ t, children, hint }: { t: string; children: React.ReactNode; hint?: string }) {
  return <label className="grid gap-1 text-sm font-medium">{t}{children}{hint && <span className="font-normal text-muted">{hint}</span>}</label>;
}

function Settings({ store, demo, onSaved }: { store: Store; demo: boolean; onSaved: () => void }) {
  const [f, setF] = useState({ ...store, shopify_secret: "", wa_token: "" });
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const set = (k: string, v: string | number) => setF((x) => ({ ...x, [k]: v }));
  const preview = message((f.default_lang as Lang) || "en", "first", { name: "Ana", store: f.name, link: (f.url || "https://yourshop.com") + "/checkout" });
  const preview2 = message((f.default_lang as Lang) || "en", "second", { name: "Ana", store: f.name, link: (f.url || "https://yourshop.com") + "/checkout", code: f.discount_code });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setState("saving");
    if (!demo) await fetch("/api/store", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    setState("saved");
    setF((x) => ({ ...x, shopify_secret: "", wa_token: "" }));
    if (!demo) onSaved();
    setTimeout(() => setState("idle"), 2000);
  }
  const input = "w-full border-0 border-b-2 border-line bg-transparent px-0 py-2 outline-none focus:border-ink";

  return (
    <form onSubmit={save} className="grid gap-10 md:grid-cols-[1fr_340px]">
      <div className="space-y-10">
        <section className="grid gap-5 sm:grid-cols-2">
          <h2 className="font-display text-2xl font-medium sm:col-span-2">Your shop</h2>
          <L t="Shop name (used in messages)"><input className={input} value={f.name} onChange={(e) => set("name", e.target.value)} /></L>
          <L t="Shop website"><input className={input} value={f.url ?? ""} onChange={(e) => set("url", e.target.value)} placeholder="https://yourshop.com" /></L>
          <L t="Platform">
            <select className={input} value={f.platform} onChange={(e) => set("platform", e.target.value)}>
              <option value="shopify">Shopify</option><option value="woocommerce">WooCommerce</option><option value="other">Other</option>
            </select>
          </L>
          <L t="Main country" hint="Used to fix phone numbers typed without a country code.">
            <input className={input} value={f.default_country ?? ""} maxLength={2} onChange={(e) => set("default_country", e.target.value.toUpperCase())} placeholder="BR" />
          </L>
          {f.platform === "shopify" && (
            <L t="Shopify webhook key" hint={store.hasShopifySecret ? "Saved. Paste a new one only to replace it." : "From Settings → Notifications → Webhooks."}>
              <input className={input} type="password" value={f.shopify_secret} onChange={(e) => set("shopify_secret", e.target.value)} placeholder={store.hasShopifySecret ? "••••••••" : ""} />
            </L>
          )}
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          <h2 className="font-display text-2xl font-medium sm:col-span-2">Messages</h2>
          <L t="Default language" hint="Shoppers get their own language when CartPing can tell.">
            <select className={input} value={f.default_lang} onChange={(e) => set("default_lang", e.target.value)}>
              {LANGS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </L>
          <L t="First message after (minutes)"><input className={input} type="number" min={15} max={1440} value={f.delay_min} onChange={(e) => set("delay_min", Number(e.target.value))} /></L>
          <L t="Second nudge">
            <select className={input} value={f.second_nudge} onChange={(e) => set("second_nudge", Number(e.target.value))}>
              <option value={1}>Yes, {f.second_after_h} h after the first</option><option value={0}>No second message</option>
            </select>
          </L>
          <L t="Discount code for the second nudge" hint="Create it in your shop first. Leave empty for no code."><input className={input} value={f.discount_code ?? ""} onChange={(e) => set("discount_code", e.target.value)} placeholder="COMEBACK10" /></L>
        </section>

        <section className="grid gap-5 sm:grid-cols-2">
          <h2 className="font-display text-2xl font-medium sm:col-span-2">How to send</h2>
          <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
            {([["manual", "One tap (free)", "You press send in your own WhatsApp. No setup."], ["auto", "Automatic", "Your WhatsApp Business API number sends for you."]] as const).map(([m, t, h]) => (
              <label key={m} className={`cursor-pointer border-2 p-3 ${f.mode === m ? "border-ink bg-card" : "border-line"}`}>
                <input type="radio" className="sr-only" checked={f.mode === m} onChange={() => set("mode", m)} />
                <span className="block font-semibold">{t}</span><span className="block text-sm text-muted">{h}</span>
              </label>
            ))}
          </div>
          {f.mode === "auto" && (
            <>
              <L t="Phone number ID" hint="Meta → WhatsApp → API setup."><input className={input} value={f.wa_phone_id ?? ""} onChange={(e) => set("wa_phone_id", e.target.value)} /></L>
              <L t="Permanent access token" hint={store.hasWaToken ? "Saved. Paste a new one only to replace it." : "A system-user token with whatsapp_business_messaging."}>
                <input className={input} type="password" value={f.wa_token} onChange={(e) => set("wa_token", e.target.value)} placeholder={store.hasWaToken ? "••••••••" : ""} />
              </L>
              <L t="Approved template name" hint="Body with {{1}} = first name and {{2}} = cart link."><input className={input} value={f.wa_template ?? ""} onChange={(e) => set("wa_template", e.target.value)} placeholder="cart_reminder" /></L>
              <L t="Template language code"><input className={input} value={f.wa_template_lang ?? ""} onChange={(e) => set("wa_template_lang", e.target.value)} placeholder="pt_BR" /></L>
            </>
          )}
        </section>
        <button disabled={state === "saving"} className="bg-ink px-6 py-3 font-semibold text-paper hover:bg-brand disabled:opacity-60">
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓" : "Save settings"}
        </button>
      </div>

      <aside className="self-start">
        <p className="font-mono text-xs uppercase tracking-widest text-muted">Preview</p>
        <div className="mt-3 rounded-[30px] border-[6px] border-ink bg-[#e9e3da] p-3">
          <div className="rounded-lg bg-[#075e54] px-3 py-2 text-sm font-semibold text-white">{f.name}</div>
          <div className="mt-3 space-y-2 text-[14px]">
            <div className="max-w-[90%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">{preview}</div>
            {f.second_nudge ? <div className="max-w-[90%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">{preview2}</div> : null}
          </div>
        </div>
        <p className="mt-3 text-sm text-muted">Messages are short on purpose: one friendly line and the link.</p>
      </aside>
    </form>
  );
}
