import { describe, expect, it } from "vitest";
import { canRemind, due, message, normalizePhone, onOrder, pickLang, waLink } from "./core";

describe("normalizePhone", () => {
  it("keeps international numbers", () => {
    expect(normalizePhone("+55 11 98765-4321")).toBe("5511987654321");
    expect(normalizePhone("0044 7700 900123")).toBe("447700900123");
  });
  it("adds the country code to local numbers and drops the trunk zero", () => {
    expect(normalizePhone("01712-345678", "BD")).toBe("8801712345678");
    expect(normalizePhone("(11) 98765-4321", "BR")).toBe("5511987654321");
    expect(normalizePhone("0532 123 45 67", "TR")).toBe("905321234567");
  });
  it("doesn't double the country code", () => {
    expect(normalizePhone("8801712345678", "BD")).toBe("8801712345678");
  });
  it("rejects what it can't trust", () => {
    expect(normalizePhone("12345", "BD")).toBeNull();
    expect(normalizePhone("98765432", null)).toBeNull();
    expect(normalizePhone("", "BR")).toBeNull();
  });
});

describe("pickLang", () => {
  it("prefers the checkout locale, then country, then the store default", () => {
    expect(pickLang("pt-BR", "US")).toBe("pt");
    expect(pickLang(null, "MX")).toBe("es");
    expect(pickLang("xx", "ZZ", "tr")).toBe("tr");
  });
});

describe("message", () => {
  const v = { name: "Ana Souza", store: "Loja Linho", link: "https://x.co/c/1", code: "VOLTA10" };
  it("uses the first name and the shopper's language", () => {
    expect(message("pt", "first", v)).toBe("Oi Ana! Você deixou itens no carrinho da Loja Linho. Estão guardados aqui: https://x.co/c/1");
  });
  it("puts the code in the second message, or falls back without one", () => {
    expect(message("en", "second", v)).toContain("VOLTA10");
    expect(message("en", "second", { ...v, code: null })).not.toContain("code");
  });
  it("builds a wa.me link", () => {
    expect(waLink("5511987654321", "Oi & tchau")).toBe("https://wa.me/5511987654321?text=Oi%20%26%20tchau");
  });
});

describe("due", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const store = { delay_min: 45, second_nudge: 1, second_after_h: 24 };
  const ago = (min: number) => new Date(now.getTime() - min * 60000).toISOString();

  it("waits for the delay, then the first message is due", () => {
    expect(due({ status: "open", updated_at: ago(30), reminded_at: null }, store, now)).toBeNull();
    expect(due({ status: "open", updated_at: ago(50), reminded_at: null }, store, now)).toBe("first");
  });
  it("ignores carts older than a week", () => {
    expect(due({ status: "open", updated_at: ago(8 * 24 * 60), reminded_at: null }, store, now)).toBeNull();
  });
  it("sends the second nudge 24 h after the first, only if enabled", () => {
    expect(due({ status: "sent", updated_at: ago(2000), reminded_at: ago(23 * 60) }, store, now)).toBeNull();
    expect(due({ status: "sent", updated_at: ago(2000), reminded_at: ago(25 * 60) }, store, now)).toBe("second");
    expect(due({ status: "sent", updated_at: ago(2000), reminded_at: ago(25 * 60) }, { ...store, second_nudge: 0 }, now)).toBeNull();
  });
  it("never messages finished carts", () => {
    for (const s of ["recovered", "ordered", "optout", "sent2"] as const) expect(due({ status: s, updated_at: ago(60), reminded_at: ago(2000) }, store, now)).toBeNull();
  });
});

describe("onOrder", () => {
  it("counts a sale as recovered only after a reminder", () => {
    expect(onOrder("sent")).toBe("recovered");
    expect(onOrder("sent2")).toBe("recovered");
    expect(onOrder("open")).toBe("ordered");
    expect(onOrder("optout")).toBe("optout");
  });
});

describe("canRemind", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  it("gives 25 free reminders a month", () => {
    expect(canRemind({ plan: "free", paid_until: null }, 24, now)).toMatchObject({ ok: true, left: 1 });
    expect(canRemind({ plan: "free", paid_until: null }, 25, now)).toMatchObject({ ok: false, reason: "limit" });
  });
  it("is unlimited while paid, and falls back to free after", () => {
    expect(canRemind({ plan: "active", paid_until: "2027-01-15T00:00:00Z" }, 500, now).ok).toBe(true);
    expect(canRemind({ plan: "active", paid_until: "2026-12-01T00:00:00Z" }, 30, now)).toMatchObject({ ok: false, reason: "limit" });
  });
  it("blocks disabled stores", () => {
    expect(canRemind({ plan: "disabled", paid_until: null }, 0, now).ok).toBe(false);
  });
});
