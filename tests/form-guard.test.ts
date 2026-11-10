import { describe, expect, it } from "vitest";
import { containsLink, freeDomainEmail, humanTiming, MIN_FILL_MS } from "@/lib/security/form-guard";
import { isAllowedSignupEmail } from "@/lib/security/pro-email";

describe("formulaire de démo et de devis : protections", () => {
  const now = 1_800_000_000_000;
  it("refuse un envoi trop rapide, sans jeton ou périmé", () => {
    expect(humanTiming(now - 1_000, now)).toBe(false);
    expect(humanTiming(now - MIN_FILL_MS, now)).toBe(true);
    expect(humanTiming(now - 60_000, now)).toBe(true);
    expect(humanTiming(now - 2 * 86_400_000, now)).toBe(false);
    expect(humanTiming(undefined, now)).toBe(false);
    expect(humanTiming("abc", now)).toBe(false);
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
