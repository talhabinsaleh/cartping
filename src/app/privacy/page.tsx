import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      <Logo />
      <h1 className="mt-8 font-display text-4xl font-medium">Privacy</h1>
      <div className="mt-6 space-y-4 leading-relaxed text-ink-2">
        <p>CartPing is made by {site.by}. When a shop owner signs in with Google we receive their name, email address and profile picture.</p>
        <p>
          For each shop, CartPing stores the checkouts its customers start: first name, phone number, email, country, a short list of items, the total and the cart link.
          This is used only to send that shop&apos;s cart reminders and to count recovered orders. Carts older than 30 days are hidden and can be deleted at any time.
        </p>
        <p>
          Shop owners are responsible for having their customers&apos; permission to contact them on WhatsApp, and for honouring opt-outs (the dashboard has an opt-out button for
          every cart). WhatsApp Business tokens and Shopify webhook keys are stored encrypted.
        </p>
        <p>We don&apos;t sell or share data. To delete a shop and all its carts, or to ask anything, email <a className="underline" href={`mailto:${site.email}`}>{site.email}</a>.</p>
      </div>
    </div>
  );
}
