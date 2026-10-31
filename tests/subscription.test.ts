import { describe, expect, it } from "vitest";
import { subscriptionState, TRIAL_DAYS } from "@/lib/subscription";

const NOW = new Date("2026-10-31T12:00:00Z");
const inDays = (d: number) => new Date(NOW.getTime() + d * 86_400_000).toISOString();

describe("essai gratuit de 30 jours", () => {
  it("jours restants arrondis au jour supérieur, accès ouvert pendant l'essai", () => {
    expect(TRIAL_DAYS).toBe(30);
    expect(subscriptionState("essai", inDays(30), NOW)).toMatchObject({ status: "essai", active: true, daysLeft: 30 });
    expect(subscriptionState("essai", inDays(6.2), NOW)).toMatchObject({ active: true, daysLeft: 7 });
    expect(subscriptionState("essai", inDays(0.1), NOW)).toMatchObject({ active: true, daysLeft: 1 });
  });

  it("échéance dépassée : expiré même avant le passage de la tâche nocturne", () => {
    expect(subscriptionState("essai", inDays(-0.01), NOW)).toMatchObject({ status: "expire", active: false, daysLeft: 0 });
    expect(subscriptionState("expire", inDays(-3), NOW)).toMatchObject({ status: "expire", active: false });
  });

  it("abonnement actif : pas d'échéance ; statut inconnu traité comme essai sans date (jamais bloquant par erreur)", () => {
    expect(subscriptionState("actif", null, NOW)).toEqual({ status: "actif", active: true, daysLeft: null, endsAt: null });
    expect(subscriptionState(undefined, null, NOW)).toMatchObject({ active: true });
  });
});
