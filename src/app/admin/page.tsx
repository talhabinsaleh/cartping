"use client";

import { useState } from "react";
import { Logo } from "@/components/Logo";

type U = {
  id: string; email: string; name: string | null; plan: string; paid_until: string | null; created_at: string; last_seen: string | null;
  store_name: string | null; store_url: string | null; platform: string | null; mode: string | null; last_event_at: string | null; used: number; recovered: number;
};
const day = (s: string | null) => (s ? new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z").toLocaleDateString() : "–");

export default function Admin() {
  const [key, setKey] = useState("");
  const [users, setUsers] = useState<U[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load(e?: React.FormEvent) {
    e?.preventDefault();
    const r = await fetch("/api/admin/users", { headers: { "x-admin-key": key }, cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return setError(j.error || "Could not load");
    setError("");
    setUsers(j.users);
  }
  async function act(id: string, action: string, months?: number) {
    setBusy(true);
    await fetch("/api/admin/users", { method: "POST", headers: { "x-admin-key": key, "content-type": "application/json" }, body: JSON.stringify({ id, action, months }) });
    await load();
    setBusy(false);
  }

  return (
    <div className="min-h-screen">
      <header className="border-b rule"><div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-4"><Logo /><span className="font-mono text-xs uppercase tracking-widest text-muted">admin</span></div></header>
      <main className="mx-auto max-w-6xl px-5 py-10">
        <h1 className="font-display text-4xl font-medium">Shops</h1>
        {!users ? (
          <form onSubmit={load} className="mt-6 flex max-w-md gap-2">
            <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="Admin password" className="flex-1 border-2 border-ink bg-card px-4 py-3" />
            <button className="bg-ink px-5 font-semibold text-paper">Open</button>
          </form>
        ) : (
          <>
            <p className="mt-2 text-muted">{users.length} shops · {users.filter((u) => u.plan === "active").length} paying · {users.filter((u) => u.used >= 25 && u.plan !== "active").length} at the free limit</p>
            <div className="mt-6 overflow-x-auto border-2 border-ink bg-card">
              <table className="w-full min-w-[1000px] text-left text-[15px]">
                <thead className="border-b-2 border-ink font-mono text-xs uppercase tracking-wider text-muted">
                  <tr><th className="p-3">Owner</th><th>Shop</th><th>Plan</th><th>This month</th><th>Last cart</th><th>Joined</th><th className="pr-3">Actions</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-b rule last:border-0">
                      <td className="p-3"><b>{u.name || "–"}</b><br /><a className="text-sm text-muted underline" href={`mailto:${u.email}`}>{u.email}</a></td>
                      <td>{u.store_name}<br /><span className="text-sm text-muted">{u.platform} · {u.mode}{u.store_url ? ` · ${u.store_url.replace(/^https?:\/\//, "")}` : ""}</span></td>
                      <td className={u.plan === "active" ? "font-semibold text-brand" : u.plan === "disabled" ? "text-marker" : ""}>{u.plan}{u.paid_until ? ` · until ${day(u.paid_until)}` : ""}</td>
                      <td>{u.used} reminded<br /><span className="text-sm text-muted">{u.recovered} recovered (all time)</span></td>
                      <td>{day(u.last_event_at)}</td>
                      <td>{day(u.created_at)}</td>
                      <td className="space-x-1 whitespace-nowrap pr-3">
                        <button disabled={busy} onClick={() => act(u.id, "activate", 1)} className="bg-brand px-2.5 py-1 text-xs font-semibold text-paper">+1 month</button>
                        <button disabled={busy} onClick={() => act(u.id, "activate", 12)} className="bg-ink px-2.5 py-1 text-xs font-semibold text-paper">+1 year</button>
                        <button disabled={busy} onClick={() => act(u.id, "free")} className="border border-ink px-2.5 py-1 text-xs font-semibold">Free</button>
                        <button disabled={busy} onClick={() => act(u.id, "disable")} className="border border-marker px-2.5 py-1 text-xs font-semibold text-marker">Disable</button>
                      </td>
                    </tr>
                  ))}
                  {users.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted">No shops yet.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
        {error && <p className="mt-3 text-marker">{error}</p>}
      </main>
    </div>
  );
}
