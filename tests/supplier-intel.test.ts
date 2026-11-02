import { describe, expect, it } from "vitest";
import { buildIndex, isAmbiguous, matchTitle, type MatchableSupplier } from "@/lib/supplier-intel/match";
import { analyzeTitle } from "@/lib/supplier-intel/rules";
import { exposureOf, levelOf, scoreNews, supplierRisk, type Exposure } from "@/lib/supplier-intel/score";
import { analyzeNews, potentialImpacts } from "@/lib/supplier-intel/analyze";
import { parseRss } from "@/lib/supplier-intel/rss";

const sup = (id: string, name: string, extra: Partial<MatchableSupplier> = {}): MatchableSupplier => ({ id, organization_id: "org1", name, aliases: [], keywords: [], group_name: null, sector: null, purchase_category: null, ...extra });
const EXPO: Exposure = { criticality: "haute", strategic_status: "strategique", spendShare: 0.12, soleSourceProducts: 3, lead_time_days: 90 };

describe("rapprochement des noms et homonymes", () => {
  const index = buildIndex([
    sup("a", "ABC Plastics SAS", { aliases: ["ABC Moulage"], keywords: ["injection plastique"] }),
    sup("b", "Orange", { keywords: ["telecom"], purchase_category: "Télécommunications" }),
    sup("c", "Plastiques du Val de Loire (PLASTIVALOIRE)", { group_name: "Groupe Plastivaloire" }),
    sup("d", "Atlas", {}),
  ]);

  it("nom distinctif : rapprochement confirmé, forme juridique ignorée", () => {
    const [m] = matchTitle("ABC Plastics annonce la fermeture de son usine de Lyon", index);
    expect(m).toMatchObject({ supplierId: "a", via: "nom", status: "confirme", confidence: 85 });
  });

  it("marque ou filiale déclarée", () => {
    expect(matchTitle("Grève chez ABC Moulage", index)[0]).toMatchObject({ supplierId: "a", via: "marque", status: "confirme" });
  });

  it("nom courant : ignoré sans contexte, retenu à vérifier avec un mot de contexte", () => {
    expect(matchTitle("Orange lance une nouvelle offre de fibre", index)).toEqual([]);
    expect(matchTitle("Les jus d'orange plus chers", index)).toEqual([]);
    expect(matchTitle("Orange : panne géante du réseau telecom", index)[0]).toMatchObject({ supplierId: "b", status: "a_verifier" });
    expect(matchTitle("Atlas recrute 200 personnes", index)).toEqual([]);
    expect(isAmbiguous("Atlas")).toBe(true);
    expect(isAmbiguous("Plastiques Services")).toBe(true);
    expect(isAmbiguous("Plastivaloire")).toBe(false);
  });

  it("groupe : rapprochement à vérifier (autre entité possible)", () => {
    expect(matchTitle("Plastivaloire : résultats semestriels en baisse", index)[0]).toMatchObject({ supplierId: "c", via: "groupe", status: "a_verifier" });
  });

  it("mot entier uniquement", () => {
    expect(matchTitle("ABCD Plastics Corporation rachète un concurrent", index)).toEqual([]);
  });
});

describe("analyse par règles", () => {
  it("événement le plus grave du titre", () => {
    expect(analyzeTitle("ABC Plastics placé en redressement judiciaire")).toMatchObject({ type: "procedure_collective", category: "financier", severity: 95 });
    expect(analyzeTitle("Incendie dans l'usine de XYZ")).toMatchObject({ category: "industriel" });
    expect(analyzeTitle("XYZ hit by ransomware attack")).toMatchObject({ type: "cyberattaque" });
    expect(analyzeTitle("Grève et retards de livraison chez XYZ").category).toBe("logistique");
    expect(analyzeTitle("XYZ inaugure un nouveau centre de R&D")).toMatchObject({ category: "information", severity: 10 });
    expect(analyzeTitle("XYZ présente sa gamme au salon")).toMatchObject({ type: "mention", category: "information" });
  });

  it("pas de faux sens sur des mots trop courants", () => {
    expect(analyzeTitle("L'administration fiscale simplifie les démarches").category).toBe("information");
    expect(analyzeTitle("Chimie fine : XYZ présente ses produits").category).toBe("information");
  });
});

describe("score de 0 à 100", () => {
  it("procédure collective chez un fournisseur stratégique, source fiable et récente : critique", () => {
    const exp = exposureOf(EXPO);
    expect(exp.value).toBe(1);
    const s = scoreNews({ severity: 95, reliability: 70, confidence: 85, exposure: exp.value, ageDays: 1, matchStatus: "confirme" });
    expect(s.level).toBe("critique");
    expect(s.score).toBeGreaterThanOrEqual(75);
  });

  it("simple mention : faible, même dans une source fiable", () => {
    const s = scoreNews({ severity: 10, reliability: 90, confidence: 85, exposure: 1, ageDays: 0, matchStatus: "confirme" });
    expect(s.level).toBe("faible");
  });

  it("rapprochement à vérifier : jamais critique", () => {
    const s = scoreNews({ severity: 95, reliability: 90, confidence: 95, exposure: 1, ageDays: 0, matchStatus: "a_verifier" });
    expect(s.score).toBe(74);
    expect(s.level).toBe("eleve");
  });

  it("l'ancienneté fait baisser le score ; seuils des niveaux", () => {
    const recent = scoreNews({ severity: 60, reliability: 60, confidence: 85, exposure: 0.5, ageDays: 0, matchStatus: "confirme" }).score;
    const old = scoreNews({ severity: 60, reliability: 60, confidence: 85, exposure: 0.5, ageDays: 40, matchStatus: "confirme" }).score;
    expect(old).toBeLessThan(recent);
    expect([levelOf(24), levelOf(25), levelOf(50), levelOf(75)]).toEqual(["faible", "modere", "eleve", "critique"]);
    expect(supplierRisk([12, 80, 40])).toEqual({ score: 80, level: "critique" });
    expect(supplierRisk([])).toEqual({ score: null, level: null });
  });

  it("exposition expliquée", () => {
    expect(exposureOf({ criticality: "faible", strategic_status: "standard", spendShare: null, soleSourceProducts: 0, lead_time_days: null })).toEqual({ value: 0.1, reasons: ["criticité faible"] });
  });
});

describe("analyse d'un rapprochement", () => {
  it("faits = ce que publie la source ; impacts et hypothèses toujours potentiels", () => {
    const [m] = matchTitle("ABC Plastics placé en redressement judiciaire", buildIndex([sup("a", "ABC Plastics")]));
    const r = analyzeNews({ title: "ABC Plastics placé en redressement judiciaire", url: "https://exemple.test/a", source_name: "presse.test", published_at: "2026-11-01T08:00:00Z", reliability: 60 }, m, EXPO, new Date("2026-11-02T08:00:00Z"));
    expect(r.facts[0]).toContain("presse.test a publié le 01/11/2026");
    expect(r.facts[0]).toContain("« ABC Plastics placé en redressement judiciaire »");
    expect(r.hypotheses.join(" ")).toContain("à confirmer");
    expect(r).toMatchObject({ risk_category: "financier", match_status: "confirme", analysis_method: "regles" });
    expect(r.impacts.approvisionnement.niveau).toBe("eleve");
    expect(potentialImpacts("information", 1)).toMatchObject({ achats: { niveau: "aucun" }, production: { niveau: "aucun" } });
  });
});

describe("connecteur RSS", () => {
  it("RSS 2.0 et Atom : titre, lien, date ; contenu jamais lu ; doublons et éléments invalides écartés", () => {
    const xml = `<rss><channel>
      <item><title><![CDATA[ABC Plastics : l'usine &amp; ses 200 salariés]]></title><link>https://media.test/a</link><pubDate>Sun, 01 Nov 2026 08:00:00 +0100</pubDate><content:encoded><![CDATA[<p>Texte intégral</p>]]></content:encoded></item>
      <item><title>Doublon</title><link>https://media.test/a</link><pubDate>Sun, 01 Nov 2026 09:00:00 +0100</pubDate></item>
      <item><title>Sans date</title><link>https://media.test/b</link></item>
    </channel></rss>
    <feed><entry><title>Atom XYZ</title><link href="https://media.test/c"/><updated>2026-11-01T10:00:00Z</updated></entry></feed>`;
    expect(parseRss(xml)).toEqual([
      { title: "ABC Plastics : l'usine & ses 200 salariés", url: "https://media.test/a", published_at: "2026-11-01T07:00:00.000Z" },
      { title: "Atom XYZ", url: "https://media.test/c", published_at: "2026-11-01T10:00:00.000Z" },
    ]);
  });
});
