import Link from "next/link";
import { site } from "@/lib/site";
import { Logo } from "@/components/Logo";
import { SignInError } from "@/components/SignInError";
import { message } from "../../shared/core";

const sample = message("pt", "first", { name: "Ana", store: "Loja Linho", link: "loja-linho.com/checkout" });

export default function Home() {
  return (
    <div className="min-h-screen">
      <header className="border-b rule">
        <div className="mx-auto flex max-w-5xl items-baseline justify-between px-5 py-5">
          <Logo />
          <a href={site.productUrl} className="text-[15px] text-muted hover:text-ink">by {site.by}</a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5">
        <section className="grid items-center gap-12 py-14 md:grid-cols-[1.2fr_1fr]">
          <div className="fade-up">
            <p className="font-hand text-2xl text-brand">for shops whose customers live on WhatsApp</p>
            <h1 className="mt-3 font-display text-[2.6rem] font-medium leading-[1.08] tracking-tight md:text-[3.3rem]">
              Most shoppers leave their cart. <span className="hi">A WhatsApp message</span> brings a lot of them back.
            </h1>
            <p className="mt-6 max-w-xl text-[17px] leading-relaxed text-ink-2">
              CartPing notices when someone types their phone number at checkout and doesn&apos;t finish. 45 minutes later they get a short, friendly message in
              their own language with a link back to their cart. You see every sale that comes back.
            </p>
            <SignInError />
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href="/api/auth/google" className="bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-brand">Sign in with Google, free</a>
              <Link href="/app?demo=1" className="font-semibold underline decoration-brand decoration-2 underline-offset-4">Look around the demo</Link>
            </div>
            <p className="mt-3 text-[15px] text-muted">Free for 25 reminded carts every month. Then {site.price}, unlimited.</p>
          </div>

          <div className="mx-auto w-full max-w-[300px] rotate-[1.5deg] rounded-[34px] border-[7px] border-ink bg-[#e9e3da] p-3 shadow-[0_14px_40px_rgba(28,26,22,0.18)]">
            <div className="rounded-xl bg-[#075e54] px-3 py-2 text-sm font-semibold text-white">Loja Linho</div>
            <div className="mt-3 space-y-2 text-[14px]">
              <div className="max-w-[88%] rounded-xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">{sample}</div>
              <div className="ml-auto max-w-[70%] rounded-xl rounded-tr-sm bg-[#d9fdd3] px-3 py-2 shadow-sm">Esqueci! Obrigada 😊</div>
            </div>
            <p className="mt-4 text-center font-hand text-lg text-ink-2">sent in the shopper&apos;s language</p>
          </div>
        </section>

        <section className="grid gap-10 border-t rule py-14 md:grid-cols-[240px_1fr]">
          <h2 className="font-display text-3xl font-medium">How it works</h2>
          <ol className="space-y-6">
            {[
              ["Connect your shop", "Shopify: paste three webhook links in your notification settings. WooCommerce or any other shop: add one line of script. No app review, no plugin store."],
              ["Someone leaves at checkout", "Once they've typed a phone number, CartPing keeps the cart. If they finish paying, nothing happens."],
              ["They get a message", "After 45 minutes (you choose), a short WhatsApp message with their cart link, in Portuguese, Spanish, Turkish, Bangla and six more. An optional second nudge with your discount code a day later."],
              ["You see the money that came back", "Orders that follow a reminder are counted as recovered, with the amount."],
            ].map(([t, b], i) => (
              <li key={t} className="grid grid-cols-[40px_1fr] gap-3">
                <span className="font-display text-3xl italic text-brand">{i + 1}</span>
                <span>
                  <span className="block text-lg font-semibold">{t}</span>
                  <span className="mt-1 block leading-relaxed text-ink-2">{b}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="grid gap-10 border-t rule py-14 md:grid-cols-[240px_1fr]">
          <h2 className="font-display text-3xl font-medium">Two ways to send</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="border-2 border-ink bg-card p-6">
              <p className="font-mono text-xs uppercase tracking-widest text-muted">One tap · free to start</p>
              <p className="mt-2 font-display text-xl font-medium">From your own phone</p>
              <p className="mt-2 leading-relaxed text-ink-2">
                CartPing lists who to message and writes it for you. Tap, WhatsApp opens with the text ready, press send. Works with any WhatsApp, no setup.
              </p>
            </div>
            <div className="border-2 border-ink bg-card p-6">
              <p className="font-mono text-xs uppercase tracking-widest text-muted">Automatic</p>
              <p className="mt-2 font-display text-xl font-medium">Through the WhatsApp Business API</p>
              <p className="mt-2 leading-relaxed text-ink-2">
                Connect your own WhatsApp Business number and CartPing sends every reminder for you, around the clock. Meta bills its message fee to your account, not
                through us.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t rule py-14">
          <div className="border-2 border-ink bg-card p-8 md:p-10">
            <p className="max-w-2xl font-display text-2xl leading-snug md:text-3xl">Questions before you connect your shop? Message me, I set it up with you.</p>
            <p className="mt-3 font-hand text-2xl text-brand">— Talha, who built CartPing</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent("Hi Talha, I have a question about CartPing")}`} className="bg-ink px-5 py-3 font-semibold text-paper hover:bg-brand">WhatsApp</a>
              <a href={`mailto:${site.email}?subject=CartPing`} className="border-2 border-ink px-5 py-2.5 font-semibold hover:bg-ink hover:text-paper">Email</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t rule py-8 text-center font-mono text-xs text-muted">
        © 2026 <a href={site.byUrl} className="hover:text-ink">{site.by}</a> · <Link href="/privacy" className="hover:text-ink">Privacy</Link> · <a href={`mailto:${site.email}`} className="hover:text-ink">Contact</a>
      </footer>
    </div>
  );
}
