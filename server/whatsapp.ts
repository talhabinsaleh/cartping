// Sends an approved template through the store's own WhatsApp Cloud API number (Meta bills the store, not CartPing).
// Template body must have two variables: {{1}} first name, {{2}} cart link.
export async function sendTemplate(opts: { phoneId: string; token: string; to: string; template: string; lang: string; name: string; link: string }) {
  const res = await fetch(`https://graph.facebook.com/v21.0/${opts.phoneId}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${opts.token}`, "content-type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: opts.to,
      type: "template",
      template: {
        name: opts.template,
        language: { code: opts.lang },
        components: [{ type: "body", parameters: [{ type: "text", text: opts.name }, { type: "text", text: opts.link }] }],
      },
    }),
  });
  if (res.ok) return { ok: true as const };
  const err = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  return { ok: false as const, error: (err.error?.message || `WhatsApp error ${res.status}`).slice(0, 300) };
}
