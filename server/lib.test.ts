import { describe, expect, it } from "vitest";
import { decrypt, encrypt, idTokenPayload } from "./lib";

describe("token encryption", () => {
  it("round-trips and uses a fresh IV each time", async () => {
    const a = await encrypt("secret-1", "1//refresh-token");
    const b = await encrypt("secret-1", "1//refresh-token");
    expect(a).not.toBe(b);
    expect(await decrypt("secret-1", a)).toBe("1//refresh-token");
    await expect(decrypt("wrong-secret", a)).rejects.toThrow();
  });
});

describe("idTokenPayload", () => {
  it("reads the Google id_token payload", () => {
    const payload = Buffer.from(JSON.stringify({ sub: "123", email: "a@b.co", name: "Añ" })).toString("base64url");
    expect(idTokenPayload(`x.${payload}.y`)).toMatchObject({ sub: "123", email: "a@b.co", name: "Añ" });
  });
});
