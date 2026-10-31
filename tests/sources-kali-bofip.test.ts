import { describe, expect, it } from "vitest";
import { bofipEvent, seriesOf } from "@/lib/radar/connectors/bofip";
import { conventionName, kaliEvent } from "@/lib/radar/connectors/kali";
import { classifyByRules } from "@/lib/radar/classify";
import { matchEntities } from "@/lib/scoring/engine";
import type { OrgProfile } from "@/lib/scoring/profile";
import type { EventInput, OrgContext } from "@/lib/scoring/types";
import type { RawEvent } from "@/lib/radar/types";

// Fiches et enregistrements réels (API Légifrance et data.economie.gouv.fr, 31/10/2026), réduits aux champs utilisés.
const textile = {
  cid: "KALITEXT000055028086",
  title: "Accord du 17 juin 2026 relatif aux salaires minima mensuels au 1er juin 2026",
  jurisState: "VIGUEUR_ETEN",
  modifDate: "2026-06-01",
  originePubli: "BO n°2026-28",
  typeTexte: "TEXTE_SALAIRE",
  libelleExtension: "Etendu par arrêté du 24 août 2026 JORF 4 sept. 2026",
  conteneurs: [{ num: "18", titre: "Convention collective nationale de l'industrie textile du 1er  février 1951.  Etendue par arrêté du 17 décembre 1951" }],
};
const tva = { type: "Actualité", titre: "TVA - Obligation de transmission à l’administration des données de transaction et de paiement (loi n° 2022-1157 du 16 août 2022)", debut_de_validite: "2026-09-30", serie: "TVA", identifiant_juridique: "ACTU-2026-00145", permalien: "https://bofip.impots.gouv.fr/bofip/15100-PGP.html/ACTU-2026-00145" };
const is = { ...tva, titre: "IS - Prorogation et modification du seuil d’assujettissement de la contribution exceptionnelle sur les bénéfices des grandes entreprises", serie: "IS", identifiant_juridique: "ACTU-2026-00097" };
const pea = { ...tva, titre: "RPPM - Modification des emplois éligibles au PEA et au PEA-PME", serie: "RPPM", identifiant_juridique: "ACTU-2025-00113" };

describe("conventions collectives (KALI)", () => {
  it("rattache chaque texte à sa convention et à son IDCC", () => {
    expect(conventionName(textile.conteneurs[0].titre)).toBe("Convention collective nationale de l'industrie textile");
    const e = kaliEvent(textile, "2026-10-29")!;
    expect(e.title).toBe("Accord du 17 juin 2026 relatif aux salaires minima mensuels au 1er juin 2026 — Convention collective nationale de l'industrie textile (IDCC 18)");
    expect(e.metadata).toMatchObject({ idcc: 18, etat: "VIGUEUR_ETEN" });
    expect(e.description).toContain("Texte étendu");
    expect(e.source_url).toBe("https://www.legifrance.gouv.fr/conv_coll/id/KALITEXT000055028086");
  });

  it("écarte un texte sans convention identifiée", () => {
    expect(kaliEvent({ ...textile, conteneurs: [] }, null)).toBeNull();
  });
});

describe("BOFiP (doctrine fiscale)", () => {
  it("garde les séries des entreprises et écarte la fiscalité personnelle", () => {
    expect(seriesOf("BIC - IS - Titre - suite")).toEqual(["BIC", "IS"]);
    expect(bofipEvent(tva)).toMatchObject({ external_reference: "ACTU-2026-00145@2026-09-30", published_at: "2026-09-30" });
    expect(bofipEvent(tva)!.description).toContain("TVA (taxe sur la valeur ajoutée)");
    expect(bofipEvent(pea)).toBeNull();
    expect(bofipEvent({ ...tva, type: "Contenu" })).toBeNull();
    expect(bofipEvent({ ...tva, permalien: "https://exemple.test/x" })).toBeNull();
  });
});

const profile: OrgProfile = { watchedThemes: ["travail_rh", "fiscalite", "transport"], employeeCount: "50-249", idcc: [292], taxRegime: "is", icpe: false, hazardous: false, transport: "compte_propre" };
const org: OrgContext = { industry: "Chimie et plasturgie", country: "FR", sites: [], suppliers: [], products: [], stocks: [], nodes: [], profile };
function analyse(raw: RawEvent, sourceId: string, o = org) {
  const c = classifyByRules(raw, sourceId);
  const e: EventInput = { id: "e", title: raw.title, summary: c.summary, description: raw.description, category: c.category, sectors: c.sectors, countries: c.countries, severity: c.severity, confidence: c.confidence, published_at: raw.published_at, effective_at: raw.effective_at, subjects: [], source_id: sourceId, themes: c.themes };
  return { c, profil: matchEntities(e, o).filter((m) => m.entity_type === "profil") };
}

describe("analyse des nouvelles sources", () => {
  const plasturgie = { ...textile, conteneurs: [{ num: "292", titre: "Convention collective nationale de la plasturgie du 1er juillet 1960" }] };
  const transports = { ...textile, title: "Avenant relatif aux temps de conduite", conteneurs: [{ num: "16", titre: "Convention collective nationale des transports routiers et activités auxiliaires du transport du 21 décembre 1950" }] };

  it("thème imposé par la source, sans secteur déduit, en France", () => {
    const { c } = analyse(kaliEvent(transports, "2026-10-29")!, "kali");
    expect(c).toMatchObject({ themes: ["travail_rh"], sectors: [], countries: ["FR"] });
    expect(analyse(bofipEvent(tva)!, "bofip").c.themes).toEqual(["fiscalite"]);
  });

  it("sa convention est exacte ; une autre branche, même de transport, est écartée", () => {
    expect(analyse(kaliEvent(plasturgie, "2026-10-29")!, "kali").profil).toEqual([expect.objectContaining({ match_confidence: "exacte", entity_id: "travail_rh:idcc-292" })]);
    expect(analyse(kaliEvent(transports, "2026-10-29")!, "kali").profil).toEqual([]);
  });

  it("accord non étendu : correspondance forte, avec la condition d'adhésion", () => {
    const [m] = analyse(kaliEvent({ ...plasturgie, jurisState: "VIGUEUR_NON_ETEN", libelleExtension: null }, "2026-10-29")!, "kali").profil;
    expect(m).toMatchObject({ match_confidence: "forte" });
    expect(m.justification).toContain("adhère");
  });

  it("ni fournisseurs, ni articles, ni processus : le profil seul décide", () => {
    const node = { id: "n", name: "Conditionnement et emballage", type: "processus", themes: ["emballage", "documentaire"] };
    const withMap = { ...org, nodes: [node], profile: { ...profile, idcc: [] } } as unknown as OrgContext;
    const sport = { ...textile, title: "Accord relatif au certificat « Préparer et accompagner » (emballage, documentation)", conteneurs: [{ num: "2511", titre: "Convention collective nationale du sport du 7 juillet 2005" }] };
    const raw = kaliEvent(sport, "2026-10-29")!;
    const c = classifyByRules(raw, "kali");
    const e: EventInput = { id: "e", title: raw.title, summary: c.summary, description: raw.description, category: c.category, sectors: [], countries: ["FR"], severity: c.severity, confidence: c.confidence, published_at: raw.published_at, effective_at: null, subjects: [], source_id: "kali", themes: c.themes };
    expect(matchEntities(e, withMap)).toEqual([]);
    expect(matchEntities({ ...e, source_id: "legifrance" }, withMap).some((m) => m.entity_type === "node")).toBe(true);
  });

  it("BOFiP : impôt sur les sociétés reconnu par la série", () => {
    expect(analyse(bofipEvent(is)!, "bofip").profil).toEqual([expect.objectContaining({ entity_id: "fiscalite:is", match_confidence: "forte" })]);
  });
});
