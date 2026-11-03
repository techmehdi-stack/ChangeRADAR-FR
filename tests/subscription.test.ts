import { describe, expect, it } from "vitest";
import { subscriptionState, TRIAL_DAYS } from "@/lib/subscription";

const NOW = new Date("2026-10-31T12:00:00Z");
const inDays = (d: number) => new Date(NOW.getTime() + d * 86_400_000).toISOString();

describe("essai gratuit de 14 jours", () => {
  it("jours restants arrondis au jour supérieur, accès ouvert pendant l'essai", () => {
    expect(TRIAL_DAYS).toBe(14);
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

describe("e-mail d'accompagnement du 3e jour", async () => {
  const { checkinEmail } = await import("@/lib/trial");
  const steps = [{ label: "Suivre vos principaux fournisseurs", hint: "tapez leur nom.", url: "/fournisseurs/veille/ajouter" }];
  it("liste les étapes manquantes avec leurs liens et invite à répondre", () => {
    const m = checkinEmail({ to: "a@pme.fr", org: "PME", steps, appUrl: "https://app", signer: "Mehdi Dalhi", replyTo: "contact@x.fr" });
    expect(m.subject).toContain("3 jours d'essai");
    expect(m.text).toContain("https://app/fournisseurs/veille/ajouter");
    expect(m.text).toContain("répondez simplement à cet e-mail");
    expect(m.text).toContain("14 jours");
    expect(m.replyTo).toBe("contact@x.fr");
  });
  it("tout est fait : message de félicitation, sans liste", () => {
    const m = checkinEmail({ to: "a@pme.fr", org: "PME", steps: [], appUrl: "https://app", signer: "Mehdi Dalhi" });
    expect(m.subject).toContain("Votre veille est en place");
    expect(m.html).not.toContain("<ul");
    expect(m.replyTo).toBeUndefined();
  });
});

describe("adresse de réponse des e-mails", async () => {
  const { defaultReplyTo } = await import("@/lib/email");
  it("par défaut, la boîte de contact de l'éditeur", () => {
    const before = process.env.EMAIL_REPLY_TO;
    delete process.env.EMAIL_REPLY_TO;
    expect(defaultReplyTo()).toBe("contact@changeradar.fr");
    process.env.EMAIL_REPLY_TO = "support@changeradar.fr";
    expect(defaultReplyTo()).toBe("support@changeradar.fr");
    if (before === undefined) delete process.env.EMAIL_REPLY_TO; else process.env.EMAIL_REPLY_TO = before;
  });
});
