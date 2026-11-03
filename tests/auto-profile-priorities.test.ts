import { describe, expect, it } from "vitest";
import { buildAutoProfile, displayName, employeeRangeFromInsee, finalSources, sectorFromNaf, taxRegimeFromLegalForm, transportFromNaf, type ApiCompany } from "@/lib/company/auto-profile";

describe("nom affiché", () => {
  it("retire un sigle qui répète le nom, garde un vrai sigle", () => {
    expect(displayName("GENERAL METAL EDITION (GENERAL METAL EDITION)")).toBe("GENERAL METAL EDITION");
    expect(displayName("Société Générale (SOCIETE GENERALE)")).toBe("Société Générale");
    expect(displayName("PLASTIQUES DU VAL DE LOIRE (PLASTIVALOIRE) (PVL)")).toBe("PLASTIQUES DU VAL DE LOIRE (PLASTIVALOIRE) (PVL)");
    expect(displayName("AXIANE MEUNERIE")).toBe("AXIANE MEUNERIE");
  });
});
import { profileChanges } from "@/lib/company/refresh";
import { buildPriorities, deadlineLabel } from "@/lib/priorities";
import { digestEmail, isoWeek } from "@/lib/digest";
import { matchEntities } from "@/lib/scoring/engine";
import { numbersInWords } from "@/lib/scoring/profile";
import type { EventInput, OrgContext } from "@/lib/scoring/types";

// Réponses réelles (31/10/2026), réduites aux champs utilisés.
const plastivaloire: ApiCompany = {
  siren: "644800161", nom_complet: "PLASTIQUES DU VAL DE LOIRE (PLASTIVALOIRE) (PVL)", etat_administratif: "A",
  activite_principale: "29.32Z", tranche_effectif_salarie: "41", nature_juridique: "5599",
  siege: { siret: "64480016100015", libelle_commune: "LANGEAIS", liste_idcc: ["0292"] },
  complements: { liste_idcc: ["0292"], egapro_renseignee: true, bilan_ges_renseigne: false },
};
const geo = [{ siret: "64480016100015", commune: "Langeais", regime: "Enregistrement", statutSeveso: "Non Seveso" }];

describe("profil automatique depuis les registres publics", () => {
  it("convertit les codes officiels", () => {
    expect(employeeRangeFromInsee("41")).toBe("250-999");
    expect(employeeRangeFromInsee("NN")).toBeNull();
    expect(sectorFromNaf("22.29A")).toBe("Chimie et plasturgie");
    expect(sectorFromNaf("30.30Z")).toBe("Aéronautique et défense");
    expect(sectorFromNaf("46.69B")).toBe("Commerce et distribution");
    expect(sectorFromNaf("56.10A")).toBe("Hôtellerie, restauration et tourisme");
    expect(sectorFromNaf("69.20Z")).toBe("Conseil et services aux entreprises");
    expect(sectorFromNaf("86.21Z")).toBe("Santé et action sociale");
    expect(sectorFromNaf("01.11Z")).toBe("Agriculture et pêche");
    expect(sectorFromNaf("58.29C")).toBe("Numérique et télécoms");
    expect(sectorFromNaf("96.02A")).toBe("Services et artisanat de proximité");
    expect(sectorFromNaf("45.20A")).toBe("Automobile");
    expect(taxRegimeFromLegalForm("5710")).toBe("is");
    expect(taxRegimeFromLegalForm("5498")).toBeNull();
    expect(taxRegimeFromLegalForm("1000")).toBe("ir");
    expect(transportFromNaf("49.41A")).toBe("compte_autrui");
  });

  it("assemble le profil avec la provenance de chaque valeur", () => {
    const p = buildAutoProfile(plastivaloire, geo, 1, new Date("2026-10-31T12:00:00Z"));
    expect(p).toMatchObject({ industry: "Automobile", employee_count: "250-999", idcc: [292], tax_regime: "is", icpe: true, egapro: true, bilan_ges: false });
    expect(p.icpe_sites).toEqual([{ siret: "64480016100015", commune: "Langeais", regime: "Enregistrement", seveso: null }]);
    expect(p.sources.industry.certainty).toBe("deduite");
    expect(p.sources.idcc.certainty).toBe("officielle");
    expect(p.sources.icpe.source).toContain("1 établissement vérifié");
  });

  it("n'affirme pas l'absence d'installation classée si Géorisques n'a pas répondu", () => {
    const p = buildAutoProfile(plastivaloire, [], 0);
    expect(p.icpe).toBe(false);
    expect(p.sources.icpe).toBeUndefined();
  });

  it("une valeur modifiée par l'entreprise devient « déclarée »", () => {
    const p = buildAutoProfile(plastivaloire, geo, 1);
    const s = finalSources(p, { industry: "Chimie et plasturgie", employee_count: "250-999", idcc: [292], tax_regime: "is", icpe: true, transport_activity: "compte_propre", hazardous_substances: true });
    expect(s.industry.certainty).toBe("declaree");
    expect(s.employee_count.certainty).toBe("officielle");
    expect(s.transport_activity.certainty).toBe("declaree");
    expect(s.hazardous_substances.certainty).toBe("declaree");
  });

  it("mise à jour mensuelle : ajoute, n'écrase jamais une valeur déclarée", () => {
    const fresh = buildAutoProfile({ ...plastivaloire, tranche_effectif_salarie: "42", complements: { ...plastivaloire.complements, liste_idcc: ["0292", "3248"] } }, geo, 1);
    const org = { id: "o", siren: "644800161", employee_count: "250-999", idcc: "292", icpe: false, public_profile: { sources: {} } };
    expect(profileChanges(org, fresh).map((c) => c.field)).toEqual(["employee_count", "idcc", "icpe"]);
    expect(profileChanges(org, fresh)[1].update).toEqual({ idcc: "292, 3248" });
    const declared = { ...org, public_profile: { sources: { employee_count: { source: "Déclaré par l'entreprise", certainty: "declaree" as const } } } };
    expect(profileChanges(declared, fresh).map((c) => c.field)).not.toContain("employee_count");
  });
});

describe("règles de profil corrigées sur données réelles", () => {
  it("seuil en toutes lettres et fichier de l'administration", () => {
    expect(numbersInWords("entreprises de moins de deux cent cinquante salaries")).toBe("entreprises de moins de 250 salaries");
    const org: OrgContext = { industry: null, country: "FR", sites: [], suppliers: [], products: [], stocks: [], nodes: [], profile: { watchedThemes: ["travail_rh", "juridique"], employeeCount: "250-999", idcc: [], taxRegime: null, icpe: false, hazardous: false, transport: "aucune" } };
    const ev = (title: string, themes: string[]): EventInput => ({ id: "e", title, summary: null, description: null, category: "regulatory", sectors: [], countries: ["FR"], severity: 50, confidence: 90, published_at: "2026-10-27", effective_at: null, subjects: [], source_id: "legifrance", themes });
    expect(matchEntities(ev("Décret portant création d'une aide exceptionnelle à destination des entreprises de moins de deux cent cinquante salariés", ["travail_rh"]), org)).toEqual([]);
    expect(matchEntities(ev("Décret autorisant la création d'un traitement automatisé de données à caractère personnel dénommé « SISPoPP »", ["juridique"]), org)).toEqual([]);
  });
});

const row = (id: string, score: number, level: string, match: string, extra: Record<string, unknown> = {}) => ({
  id, event_id: `e${id}`, score, level, match_level: match, status: "automatique",
  external_events: { title: `Texte ${id}`, published_at: "2026-10-28", effective_at: "2026-11-15" },
  impact_entities: [{ justification: `Raison ${id}`, match_confidence: match }],
  recommendations: [{ title: "Lire le texte officiel et qualifier l'analyse", priority: "critique" }, { title: `Action ${id}`, priority: "haute" }],
  ...extra,
});

describe("à traiter maintenant", () => {
  it("urgent = élevé ou critique ET rapprochement exact ou fort ; le reste est à surveiller", () => {
    const p = buildPriorities([row("a", 60, "eleve", "forte"), row("b", 87, "critique", "exacte"), row("c", 70, "eleve", "potentielle"), row("d", 40, "modere", "forte"), row("e", 90, "critique", "forte", { status: "ecartee" })]);
    expect(p.now.map((i) => i.analysisId)).toEqual(["b", "a"]);
    expect(p.watch.map((i) => i.analysisId)).toEqual(["c", "d"]);
    expect(p.now[0]).toMatchObject({ why: "Raison b", todo: "Action b" });
  });

  it("les rapprochements trop larges du profil ne sont pas montrés au dirigeant", () => {
    const broad = row("f", 49, "modere", "potentielle", { impact_entities: [{ entity_id: "travail_rh:employeur", justification: "Vous employez des salariés", match_confidence: "potentielle" }] });
    expect(buildPriorities([broad]).watch).toEqual([]);
  });

  it("échéance lisible", () => {
    expect(deadlineLabel("2026-11-15", new Date("2026-10-31"))).toBe("Entrée en vigueur le 15 nov.");
    expect(deadlineLabel("2026-10-01", new Date("2026-10-31"))).toBe("En vigueur depuis le 1 oct.");
  });

  it("résumé hebdomadaire : semaine ISO, objet explicite, sans contenu non échappé", () => {
    expect(isoWeek(new Date("2026-10-31"))).toBe("2026-W44");
    const prio = buildPriorities([row("<b>", 87, "critique", "exacte")]);
    const m = digestEmail({ to: "dg@exemple.test", org: "PME", week: "2026-W44", prio, overdue: 2, appUrl: "https://app.test", now: new Date("2026-10-31") });
    expect(m.subject).toBe("[ChangeRadar] 1 point à traiter cette semaine");
    expect(m.text).toContain("Pourquoi vous : Raison <b>");
    expect(m.html).toContain("Texte &lt;b&gt;");
    expect(m.text).toContain("2 actions en retard");
  });
});
