import { describe, expect, it } from "vitest";
import { containsLink, fillTiming, freeDomainEmail, MIN_FILL_MS } from "@/lib/security/form-guard";
import { isAllowedSignupEmail } from "@/lib/security/pro-email";

describe("formulaire de démo et de devis : protections", () => {
  const now = 1_800_000_000_000;
  it("distingue l'envoi trop rapide, la page ancienne et l'envoi sans page", () => {
    expect(fillTiming(String(now - 1_000), now)).toBe("too_fast");
    expect(fillTiming(String(now - MIN_FILL_MS), now)).toBe("ok");
    expect(fillTiming(String(now - 60_000), now)).toBe("ok");
    expect(fillTiming(String(now - 2 * 86_400_000), now)).toBe("expired");
    expect(fillTiming(null, now)).toBe("invalid");
    expect(fillTiming("", now)).toBe("invalid");
    expect(fillTiming("abc", now)).toBe("invalid");
  });
  it("repère les liens du spam constaté, pas un texte ordinaire", () => {
    expect(containsLink("Les tarifs ici : https://gopartage.online/fr/sw/shiftscope")).toBe(true);
    expect(containsLink("voir www.exemple.fr")).toBe(true);
    expect(containsLink("voir gopartage.online/fr")).toBe(true);
    expect(containsLink("Nous suivons 3 sites, 40 salariés. Besoin : REACH et prix du PP.")).toBe(false);
    expect(containsLink(null, undefined, "")).toBe(false);
  });
  it("refuse les domaines gratuits utilisés pour le spam", () => {
    expect(freeDomainEmail("alexis.felten4639@probox.my.id")).toBe(true);
    expect(freeDomainEmail("achats@plastiques-touraine.fr")).toBe(false);
  });
  it("la règle de l'adresse professionnelle reste la même qu'à l'inscription", () => {
    expect(isAllowedSignupEmail("prenom.nom@gmail.com")).toBe(false);
    expect(isAllowedSignupEmail("achats@plastiques-touraine.fr")).toBe(true);
  });
});
