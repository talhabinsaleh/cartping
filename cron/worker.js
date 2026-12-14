// cartping-cron: every 5 minutes, asks the CartPing API to send due WhatsApp reminders (automatic mode stores).
export default {
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      fetch(env.TARGET, { method: "POST", headers: { "x-cron-key": env.CRON_KEY } }).then(async (r) => console.log(r.status, await r.text())),
    );
  },
  async fetch() {
    return new Response("cartping-cron is running", { status: 200 });
  },
};
