import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "@/lib/security/redirect";
import { buildCsp } from "@/lib/security/csp";
import { passwordSchema } from "@/lib/security/password";
import { hardenCookie } from "@/lib/security/cookies";

describe("redirections (anti redirection ouverte)", () => {
  it.each(["/alertes/123", "/alertes?statut=nouveau", "/fournisseurs/abc#evenements"])("accepte le chemin interne %s", (p) => {
    expect(safeRedirectPath(p)).toBe(p);
  });

  it.each([
    "https://site-pirate.example/connexion",
    "//site-pirate.example",
    "/\\site-pirate.example",
    "/\\/site-pirate.example",
    "javascript:alert(1)",
    "alertes",
    "/%0d%0aSet-Cookie:x=1".replace("%0d%0a", "\r\n"),
    "",
    null,
    42,
  ])("refuse %s", (p) => {
    expect(safeRedirectPath(p)).toBe("/tableau-de-bord");
  });
});

describe("politique CSP", () => {
  const prod = buildCsp("abc123", false);
  it("n'autorise que les scripts portant le nonce", () => {
    expect(prod).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(prod).not.toContain("unsafe-eval");
    expect(prod).not.toMatch(/script-src[^;]*unsafe-inline/);
  });
  it("interdit l'intégration dans un cadre et les objets", () => {
    expect(prod).toContain("frame-ancestors 'none'");
    expect(prod).toContain("object-src 'none'");
    expect(prod).toContain("form-action 'self'");
    expect(prod).toContain("upgrade-insecure-requests");
  });
  it("le mode développement reste utilisable sans affaiblir la production", () => {
    expect(buildCsp("n", true)).toContain("'unsafe-eval'");
    expect(buildCsp("n", true)).not.toContain("upgrade-insecure-requests");
  });
});

describe("politique de mot de passe", () => {
  it.each(["Court1A", "toutenminuscules123", "TOUTENMAJUSCULES123", "SansChiffresIci", "MonMotdepasse2026", "Azerty123456789", "AAAAAAAAAAAAAA"])(
    "refuse %s",
    (p) => expect(passwordSchema.safeParse(p).success).toBe(false),
  );
  it("accepte un mot de passe robuste", () => {
    expect(passwordSchema.safeParse("Voilier-Bleu-Granit-47").success).toBe(true);
  });
});

describe("cookies de session", () => {
  it("sont httpOnly et SameSite=Lax", () => {
    const c = hardenCookie({ maxAge: 3600 });
    expect(c).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/", maxAge: 3600 });
  });
});
