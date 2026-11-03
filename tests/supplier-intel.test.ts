import { describe, expect, it } from "vitest";
import { buildIndex, isAmbiguous, matchTitle, type MatchableSupplier } from "@/lib/supplier-intel/match";
import { analyzeTitle } from "@/lib/supplier-intel/rules";
import { exposureOf, impactOf, importanceOf, levelOf, scoreNews, supplierRisk, type Exposure } from "@/lib/supplier-intel/score";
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
  it("événement le plus important du titre, avec son domaine et son sens", () => {
    expect(analyzeTitle("ABC Plastics placé en redressement judiciaire")).toMatchObject({ type: "procedure_collective", domain: "economie_finance", polarity: "negatif", severity: 95 });
    expect(analyzeTitle("Incendie dans l'usine de XYZ")).toMatchObject({ domain: "industrie_production", polarity: "negatif" });
    expect(analyzeTitle("XYZ hit by ransomware attack")).toMatchObject({ type: "cyberattaque", domain: "cybersecurite" });
    expect(analyzeTitle("Grève et retards de livraison chez XYZ").domain).toBe("transport_logistique");
    expect(analyzeTitle("XYZ rachète son concurrent allemand")).toMatchObject({ domain: "fusions_acquisitions", polarity: "incertain" });
  });

  it("360° : événements positifs, neutres et signaux faibles conservés et qualifiés", () => {
    expect(analyzeTitle("XYZ inaugure une nouvelle usine à Lyon")).toMatchObject({ domain: "investissements", polarity: "positif" });
    expect(analyzeTitle("XYZ remporte un contrat avec Airbus")).toMatchObject({ domain: "clients_contrats", polarity: "positif" });
    expect(analyzeTitle("XYZ dévoile une résine biosourcée")).toMatchObject({ domain: "technologie_innovation", polarity: "positif" });
    expect(analyzeTitle("XYZ nomme un nouveau directeur général")).toMatchObject({ domain: "strategie_gouvernance", polarity: "neutre" });
    expect(analyzeTitle("Polémique autour des pratiques de XYZ")).toMatchObject({ domain: "reputation", polarity: "negatif" });
    expect(analyzeTitle("XYZ présente sa gamme")).toMatchObject({ type: "mention", domain: "autre", polarity: "neutre" });
  });

  it("pas de faux sens sur des mots trop courants", () => {
    expect(analyzeTitle("L'administration fiscale simplifie les démarches").domain).toBe("autre");
    expect(analyzeTitle("Chimie fine : XYZ présente ses produits").domain).toBe("autre");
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
    expect(r).toMatchObject({ risk_category: "financier", event_domain: "economie_finance", polarity: "negatif", signal: "risque", match_status: "confirme", analysis_method: "regles" });
    expect(r.impacts.approvisionnement.niveau).toBe("eleve");
    expect(r.level).toBe("critique");
    expect(potentialImpacts("autre", 1)).toMatchObject({ achats: { niveau: "aucun" }, production: { niveau: "aucun" } });
    expect(potentialImpacts("investissements", 1, "neutre").achats.niveau).toBe("aucun");
  });

  it("deux indicateurs indépendants : un événement positif peut être important sans être un risque", () => {
    const title = "ABC Plastics inaugure une nouvelle usine de 200 salariés";
    const [m] = matchTitle(title, buildIndex([sup("a", "ABC Plastics")]));
    const art = { title, url: "https://exemple.test/b", source_name: "presse.test", published_at: "2026-11-01T08:00:00Z", reliability: 60 };
    const strong = analyzeNews(art, m, EXPO, new Date("2026-11-02T08:00:00Z"), 3);
    expect(strong).toMatchObject({ polarity: "positif", signal: "opportunite" });
    expect(strong.importance).toBeGreaterThanOrEqual(35);
    const weak = analyzeNews(art, m, { criticality: "faible", strategic_status: "standard", spendShare: null, soleSourceProducts: 0, lead_time_days: null }, new Date("2026-11-02T08:00:00Z"), 3);
    expect(weak.importance).toBe(strong.importance); // l'importance ne dépend pas du client
    expect(weak.score).toBeLessThan(strong.score); // l'impact, si
  });

  it("importance : la portée (plusieurs sources) et la récence comptent", () => {
    const base = { severity: 60, reliability: 60 };
    expect(importanceOf({ ...base, ageDays: 0, coverage: 3 }).score).toBeGreaterThan(importanceOf({ ...base, ageDays: 0, coverage: 1 }).score);
    expect(importanceOf({ ...base, ageDays: 25, coverage: 1 }).score).toBeLessThan(importanceOf({ ...base, ageDays: 0, coverage: 1 }).score);
    expect(impactOf({ importance: 90, exposure: 1, reach: 1, confidence: 100, matchStatus: "a_verifier" }).score).toBe(74);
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

describe("corrections issues de la démonstration réelle (02/11/2026)", () => {
  it("résultats : hausse positive, baisse négative ; alliance = partenariat", () => {
    expect(analyzeTitle("Sanofi dépasse les prévisions du T3 2026 et relève ses objectifs")).toMatchObject({ type: "resultats_hausse", polarity: "positif" });
    expect(analyzeTitle("Regeneron Q3 2026: record results")).toMatchObject({ polarity: "positif" });
    expect(analyzeTitle("XYZ abaisse ses objectifs annuels")).toMatchObject({ type: "resultats_baisse", polarity: "negatif" });
    expect(analyzeTitle("XYZ signs $8B alliance with ABC")).toMatchObject({ domain: "clients_contrats" });
  });

  it("homonyme sportif : conservé mais « à vérifier » ; pas de faux sens sur « but »", () => {
    const idx = buildIndex([sup("x", "Airbus SE")]);
    expect(matchTitle("Airbus make sure of victory over top-six side", idx)[0]).toMatchObject({ status: "a_verifier" });
    expect(matchTitle("JetBlue's Airbus A321LR Has 24 Mint Suites, But Only Sells 23", idx)[0]).toMatchObject({ status: "confirme" });
  });
});

describe("noms communs précédés d'un article", () => {
  it("« Le Cercle » est ambigu : pas retenu sans mot de contexte", () => {
    expect(isAmbiguous("Le Cercle")).toBe(true);
    expect(isAmbiguous("Les Ateliers")).toBe(true);
    expect(isAmbiguous("Le Cercle Plasturgie Lyon")).toBe(false);
    const idx = buildIndex([sup("c", "LE CERCLE", { keywords: ["emballage"] })]);
    expect(matchTitle("Le Cercle Bruges décroche sa première victoire de la saison", idx)).toEqual([]);
    expect(matchTitle("Le Cercle lance une nouvelle gamme d'emballage recyclable", idx)[0]).toMatchObject({ status: "a_verifier" });
  });
});

describe("communiqués officiels : qualification", () => {
  it("croissance et performance positives ; « reprise » n'est pas un rachat", () => {
    expect(analyzeTitle("SANOFI : T3 2026 : croissance à deux chiffres du chiffre d'affaires")).toMatchObject({ polarity: "positif" });
    expect(analyzeTitle("DANONE : Solide performance au troisième trimestre")).toMatchObject({ polarity: "positif" });
    expect(analyzeTitle("SAINT-GOBAIN accélère sa croissance en Égypte avec l'ouverture d'une usine")).toMatchObject({ domain: "investissements", polarity: "positif" });
    expect(analyzeTitle("Michelin : reprise de l'activité en Europe au troisième trimestre").domain).not.toBe("fusions_acquisitions");
  });
});

describe("vue d'ensemble : une ligne par histoire", async () => {
  const { groupSameStory, withoutLeadingName } = await import("@/lib/supplier-intel/story");
  const it_ = (id: string, supplier: string, type: string, day: string) => ({ id, supplier_id: supplier, event_type: type, published_at: `${day}T08:00:00Z` });
  it("regroupe le même événement d'un fournisseur le même jour, pas les simples mentions", () => {
    const out = groupSameStory([it_("1", "s", "sinistre", "2026-11-02"), it_("2", "s", "sinistre", "2026-11-02"), it_("3", "s", "fermeture_site", "2026-11-02"), it_("4", "s", "sinistre", "2026-11-02"), it_("5", "s", "mention", "2026-11-02"), it_("6", "s", "mention", "2026-11-02"), it_("7", "t", "sinistre", "2026-11-02")]);
    expect(out.map((x) => `${x.id}+${x.others}`)).toEqual(["1+2", "3+0", "5+0", "6+0", "7+0"]);
  });
  it("retire le nom du fournisseur en tête du titre", () => {
    expect(withoutLeadingName("Stellantis : des usines italiennes perturbées par un manque de pièces", "Stellantis")).toBe("Des usines italiennes perturbées par un manque de pièces");
    expect(withoutLeadingName("Après plus de 50 ans, Stellantis ferme cette usine", "Stellantis")).toBe("Après plus de 50 ans, Stellantis ferme cette usine");
    expect(withoutLeadingName("Stellantis N.V. : communiqué", "Stellantis")).toBe("N.V. : communiqué");
  });
});

describe("règles enrichies (cas réels du 02/11/2026)", async () => {
  const { analyzeTitle } = await import("@/lib/supplier-intel/rules");
  it("fermeture, manque de pièces, vol, plan de sauvegarde de l'emploi", () => {
    expect(analyzeTitle("Après plus de 50 ans, Stellantis ferme cette usine historique du Pas-de-Calais").type).toBe("fermeture_site");
    expect(analyzeTitle("Stellantis : des usines italiennes perturbées par un «manque de pièces»").type).toBe("penurie");
    expect(analyzeTitle("Nord: vol de modules de batteries pour Stellantis, préjudice estimé à 500.000 euros").type).toBe("sinistre");
    expect(analyzeTitle("Un plan de sauvegarde de l'emploi engagé chez Vallourec à Aulnoye-Aymeries, 100 emplois menacés").type).toBe("social");
    expect(analyzeTitle("Le vol Paris-New York d'Air France retardé").type).toBe("mention");
  });
});

describe("pagination des actualités", async () => {
  const { pageNumbers } = await import("@/lib/supplier-intel/story");
  it("première, dernière et voisines de la page courante, avec des points de suspension", () => {
    expect(pageNumbers(1, 1)).toEqual([1]);
    expect(pageNumbers(1, 4)).toEqual([1, 2, 3, 4]);
    expect(pageNumbers(6, 12)).toEqual([1, "…", 4, 5, 6, 7, 8, "…", 12]);
    expect(pageNumbers(12, 12)).toEqual([1, "…", 10, 11, 12]);
  });
});
