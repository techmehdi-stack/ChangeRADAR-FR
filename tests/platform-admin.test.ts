import { describe, expect, it } from "vitest";
import { countByOrg, isPlatformAdmin, needsFollowUp, orgStatus, platformAdmins } from "@/lib/platform-admin";
import { cleanUrl } from "@/components/site-analytics";

const NOW = new Date("2026-11-10T12:00:00Z");
const days = (d: number) => new Date(NOW.getTime() + d * 86_400_000).toISOString();
const none = { suppliers: 0, watched: 0, actions: 0, imports: 0 };

describe("pilotage de la plateforme", () => {
  it("réservé à l'éditeur, liste configurable", () => {
    expect(isPlatformAdmin("Tech.Mehdi@gmail.com", {})).toBe(true);
    expect(isPlatformAdmin("client@pme.fr", {})).toBe(false);
    expect(isPlatformAdmin(null, {})).toBe(false);
    expect(platformAdmins({ PLATFORM_ADMIN_EMAILS: "a@x.fr, b@y.fr" })).toEqual(["a@x.fr", "b@y.fr"]);
    expect(isPlatformAdmin("tech.mehdi@gmail.com", { PLATFORM_ADMIN_EMAILS: "a@x.fr" })).toBe(false);
  });
  it("statut commercial lisible", () => {
    expect(orgStatus("actif", null, NOW).label).toBe("Abonné");
    expect(orgStatus("essai", days(2.5), NOW)).toEqual({ label: "Essai · 3 j restants", color: "amber" });
    expect(orgStatus("essai", days(-1), NOW).label).toBe("Essai terminé");
  });
  it("à relancer : pas de connexion depuis 3 jours, ou rien de configuré après 2 jours", () => {
    expect(needsFollowUp({ status: "essai", trialEndsAt: days(10), createdAt: days(-4), lastSignIn: days(-3.5), activity: { ...none, suppliers: 3 } }, NOW)).toBe("pas de connexion depuis 3 jours");
    expect(needsFollowUp({ status: "essai", trialEndsAt: days(10), createdAt: days(-2.5), lastSignIn: days(-0.2), activity: none }, NOW)).toBe("rien de configuré");
    expect(needsFollowUp({ status: "essai", trialEndsAt: days(10), createdAt: days(-1), lastSignIn: days(-0.2), activity: none }, NOW)).toBeNull();
    expect(needsFollowUp({ status: "actif", trialEndsAt: null, createdAt: days(-30), lastSignIn: null, activity: none }, NOW)).toBeNull();
  });
  it("comptage par organisation", () => {
    expect(countByOrg([{ organization_id: "a" }, { organization_id: "b" }, { organization_id: "a" }]).get("a")).toBe(2);
  });
});

describe("mesure d'audience sans donnée client", () => {
  it("chemin seul, sans paramètres, identifiants masqués", () => {
    expect(cleanUrl("https://www.changeradar.fr/fournisseurs/veille/0f8c3a1e-1234-4abc-9def-1234567890ab?tri=date")).toBe("https://www.changeradar.fr/fournisseurs/veille/[id]");
    expect(cleanUrl("https://www.changeradar.fr/fournisseurs/veille/ajouter?q=Vallourec")).toBe("https://www.changeradar.fr/fournisseurs/veille/ajouter");
  });
});
