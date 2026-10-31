import { describe, expect, it } from "vitest";
import { classifyThemes } from "@/lib/radar/themes";
import { analyzeEvent, matchEntities } from "@/lib/scoring/engine";
import { employeeRange, parseIdcc, type OrgProfile } from "@/lib/scoring/profile";
import type { EventInput, OrgContext } from "@/lib/scoring/types";

// Titres réels du Journal officiel (octobre 2026).
const T = {
  plasturgie: "Arrêté du 23 septembre 2026 portant extension d'un avenant à un accord conclu dans le cadre de la convention collective nationale de la plasturgie",
  autreBranche: "Arrêté du 19 octobre 2026 portant extension d'un avenant à la convention collective nationale des distributeurs conseils hors domicile",
  territorial: "Arrêté du 23 septembre 2026 portant extension d'un accord territorial (Aube) conclu dans le cadre de la convention collective nationale de la métallurgie",
  vacance: "Avis de vacance d'un emploi de directeur adjoint - pôle métiers de la direction départementale des finances publiques",
  magistrature: "Décret du 28 septembre 2026 portant décharge de fonctions (magistrature)",
  sanctions: "Arrêté du 27 octobre 2026 portant application des articles L. 562-2 et suivants du code monétaire et financier (gel des avoirs)",
  taxe: "Décret n° 2026-936 du 8 octobre 2026 relatif à la taxe de répartition des coûts du mécanisme de capacité",
  icpe: "Arrêté du 12 octobre 2026 modifiant l'arrêté du 2 février 1998 relatif aux prélèvements et émissions des installations classées pour la protection de l'environnement soumises à autorisation",
  conducteurs: "Décret n° 2026-900 du 2 octobre 2026 relatif au temps de conduite des conducteurs de transport routier de marchandises",
};

describe("thèmes de veille (classement déterministe)", () => {
  it("classe les textes réels dans les bons thèmes", () => {
    expect(classifyThemes({ title: T.plasturgie })).toContain("travail_rh");
    expect(classifyThemes({ title: T.sanctions, nor: "ECOT2628154A" })).toEqual(["supply_chain"]);
    expect(classifyThemes({ title: T.taxe })).toContain("fiscalite");
    expect(classifyThemes({ title: T.icpe })).toContain("environnement_qhse");
    expect(classifyThemes({ title: T.conducteurs })).toContain("transport");
    expect(classifyThemes({ title: "Règlement antidumping", category: "commercial" })).toContain("supply_chain");
  });

  it("écarte la gestion interne de l'État et la fonction publique, même avec un ministère évocateur", () => {
    expect(classifyThemes({ title: T.vacance, nor: "CPPE2626923D" })).toEqual([]);
    expect(classifyThemes({ title: T.magistrature, nor: "JUSB2626000D" })).toEqual([]);
    expect(classifyThemes({ title: "Décret relatif au temps de travail dans la fonction publique hospitalière" })).not.toContain("travail_rh");
  });
});

const base: EventInput = { id: "e", title: "", summary: null, description: null, category: "regulatory", sectors: [], countries: ["FR"], severity: 45, confidence: 90, published_at: "2026-10-20", effective_at: "2026-11-01", subjects: [], source_id: "legifrance" };
const profile: OrgProfile = { watchedThemes: ["travail_rh", "fiscalite", "environnement_qhse", "transport", "juridique", "supply_chain"], employeeCount: "50-249", idcc: [292], taxRegime: "is", icpe: true, hazardous: true, transport: "compte_propre" };
const org: OrgContext = { industry: "Chimie et plasturgie", country: "FR", sites: [], suppliers: [], products: [], stocks: [], nodes: [], profile };
const ev = (title: string, extra: Partial<EventInput> = {}) => ({ ...base, title, themes: classifyThemes({ title }), ...extra });
const prof = (e: EventInput, o = org) => matchEntities(e, o).filter((m) => m.entity_type === "profil");

describe("profil de pertinence", () => {
  it("convention collective : la sienne est exacte (citée par son nom), celle d'une autre branche est écartée", () => {
    expect(prof(ev(T.plasturgie))).toEqual([expect.objectContaining({ match_confidence: "exacte", entity_id: "travail_rh:idcc-292" })]);
    expect(prof(ev(T.autreBranche))).toEqual([]);
    const metal = { ...org, profile: { ...profile, idcc: [3248] } };
    expect(prof(ev(T.territorial), metal)).toEqual([expect.objectContaining({ match_confidence: "potentielle", match_method: "accord territorial de la branche" })]);
  });

  it("seuils d'effectif : concerné, à vérifier ou non concerné", () => {
    const seuil = (t: number) => ev(`Décret relatif à l'obligation d'information des salariés dans les entreprises d'au moins ${t} salariés`);
    expect(prof(seuil(50))[0]).toMatchObject({ match_confidence: "forte" });
    expect(prof(seuil(100))[0]).toMatchObject({ match_confidence: "potentielle" });
    expect(prof(seuil(300))).toEqual([]);
    expect(employeeRange("5000+")).toEqual({ min: 5000, max: Number.POSITIVE_INFINITY });
    expect(parseIdcc(" 292, 3248 ,abc")).toEqual([292, 3248]);
  });

  it("ICPE, transport et fiscalité : forte quand le profil le justifie", () => {
    expect(prof(ev(T.icpe))[0]).toMatchObject({ match_confidence: "forte", entity_id: "environnement_qhse:icpe" });
    expect(prof(ev(T.conducteurs)).find((m) => m.entity_id.startsWith("transport"))).toMatchObject({ match_confidence: "forte" });
    expect(prof(ev("Décret relatif au taux de l'impôt sur les sociétés et à la taxe sur la valeur ajoutée"))[0]).toMatchObject({ match_confidence: "forte", entity_id: "fiscalite:is" });
    // Cas réel : homologation d'une substance active de pesticide → pas une « substance dangereuse » de l'entreprise.
    const pesticide = ev("Règlement d'exécution (UE) 2026/2246 renouvelant l'approbation de la substance active X conformément au règlement (CE) no 1107/2009 concernant la mise sur le marché des produits phytopharmaceutiques", { countries: ["EU"] });
    expect(prof(pesticide).find((m) => m.entity_id === "environnement_qhse:substances")).toBeUndefined();
    const cmrTitle = "Directive (UE) 2026/2450 concernant la protection des travailleurs contre les risques liés à l'exposition à des agents cancérigènes ou mutagènes";
    const cmr = { ...ev(cmrTitle, { countries: ["EU"] }), subjects: ["substance cancérigène", "sécurité du travail"], themes: classifyThemes({ title: cmrTitle, subjects: ["substance cancérigène", "sécurité du travail"] }) };
    expect(prof(cmr).find((m) => m.entity_id === "environnement_qhse:substances")).toMatchObject({ match_confidence: "forte" });
    const noIcpe = { ...org, profile: { ...profile, icpe: false, hazardous: false } };
    expect(prof(ev(T.icpe), noIcpe).find((m) => m.match_confidence === "forte")).toBeUndefined();
  });

  it("thème non suivi ou texte hors zone : rien n'est rapproché", () => {
    const sansRh = { ...org, profile: { ...profile, watchedThemes: ["supply_chain"] } };
    expect(prof(ev(T.plasturgie), sansRh)).toEqual([]);
    expect(prof(ev(T.plasturgie, { countries: ["US"] }))).toEqual([]);
  });

  it("un profil suffit pour analyser (sans données d'achats) ; recommandation propre au thème", () => {
    const a = analyzeEvent(ev(T.plasturgie), org, new Date("2026-10-30T12:00:00Z"));
    expect(a.status).toBe("automatique");
    expect(a.match_level).toBe("exacte");
    expect(a.recommendations.map((r) => r.title)).toContain("Vérifier l'impact RH et paie");
    const vide = analyzeEvent(ev(T.plasturgie), { ...org, profile: undefined }, new Date("2026-10-30T12:00:00Z"));
    expect(vide.status).toBe("insuffisante");
  });
});
