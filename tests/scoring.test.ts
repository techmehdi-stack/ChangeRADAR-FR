import { describe, expect, it } from "vitest";
import { WEIGHTS, analyzeEvent, levelOf, matchEntities, termHit } from "@/lib/scoring/engine";
import type { EventInput, OrgContext } from "@/lib/scoring/types";

const NOW = new Date("2026-10-30T12:00:00Z");

// Publication réelle (EUR-Lex 32026R2396), champs utilisés par le moteur.
const antidumping: EventInput = {
  id: "ev1",
  title: "Règlement d’exécution (UE) 2026/2396 soumettant à enregistrement les importations de certains câbles en acier originaires de la République de l’Inde, du Royaume de Thaïlande et de la République de Turquie",
  summary: null,
  description: "Règlement d'exécution publié au Journal officiel de l'Union européenne.",
  category: "commercial", sectors: ["Métallurgie et mécanique"], countries: ["EU", "IN", "TH", "TR"], severity: 60, confidence: 90,
  published_at: "2026-10-29", effective_at: "2026-10-31",
  subjects: ["droits antidumping", "importation (UE)", "produit sidérurgique"], source_id: "eurlex",
};

const empty: OrgContext = { industry: null, country: "FR", sites: [], suppliers: [], products: [], stocks: [], nodes: [] };

const org: OrgContext = {
  industry: "Métallurgie et mécanique",
  country: "FR",
  sites: [{ id: "s1", name: "Usine de Lyon", country: "FR", city: "Lyon" }, { id: "s2", name: "Site de Pune", country: "IN", city: "Pune" }],
  suppliers: [
    { id: "f1", name: "Tata Wires", country: "IN", purchase_category: "Câbles en acier", annual_purchase_amount: 400_000, criticality: "haute", strategic_status: "strategique", lead_time_days: 60, siren: null },
    { id: "f2", name: "Bangkok Plastics", country: "TH", purchase_category: "Films plastiques", annual_purchase_amount: 100_000, criticality: "moyenne", strategic_status: "standard", lead_time_days: 30, siren: null },
    { id: "f3", name: "Cartonnages Martin", country: "FR", purchase_category: "Emballages carton", annual_purchase_amount: 500_000, criticality: "faible", strategic_status: "standard", lead_time_days: 10, siren: null },
  ],
  products: [
    { id: "p1", reference: "CAB-ACIER-12", name: "Câble acier 12 mm", category: "Câbles", country_of_origin: "IN", criticality: "haute", primary_supplier_id: "f1", secondary_supplier_id: null },
    { id: "p2", reference: "EMB-01", name: "Carton ondulé", category: "Emballages carton", country_of_origin: "FR", criticality: "moyenne", primary_supplier_id: "f3", secondary_supplier_id: null },
  ],
  stocks: [{ product_id: "p1", site_id: "s1", available_quantity: 50, safety_stock: 200, average_consumption: 100, lead_time_days: 60 }],
  nodes: [],
};

describe("rapprochement", () => {
  const m = matchEntities(antidumping, org);
  const get = (id: string) => m.find((x) => x.entity_id === id);

  it("forte : fournisseur d'un pays cité ET catégorie évoquée ; potentielle : un seul indice", () => {
    expect(get("f1")).toMatchObject({ match_confidence: "forte", match_method: "pays + catégorie" });
    expect(get("f2")).toMatchObject({ match_confidence: "potentielle", match_method: "pays" });
    expect(get("p1")).toMatchObject({ match_confidence: "forte", match_method: "origine + produit" });
  });

  it("non établie : rien n'est présenté comme concerné", () => {
    expect(get("f3")).toBeUndefined();
    expect(get("p2")).toBeUndefined();
  });

  it("exacte : raison sociale citée dans le texte", () => {
    const e = { ...antidumping, title: antidumping.title + " — exportateur retenu : Tata Wires" };
    expect(matchEntities(e, org).find((x) => x.entity_id === "f1")?.match_confidence).toBe("exacte");
  });

  it("sites : retenus seulement si le pays est cité ou le secteur visé", () => {
    expect(get("s2")).toMatchObject({ match_confidence: "potentielle" }); // site en Inde, pays cité
    expect(get("s1")).toMatchObject({ match_method: "zone + secteur" }); // UE + secteur métallurgie
    const other = matchEntities({ ...antidumping, sectors: [], countries: ["EU"] }, { ...org, industry: "Textile" });
    expect(other.some((x) => x.entity_type === "site")).toBe(false);
  });

  it("un pays de l'UE cité (ex. indication géographique française) ne rapproche aucun fournisseur français", () => {
    const igp: EventInput = { ...antidumping, title: "Règlement d'exécution portant enregistrement de l'indication géographique Miel des Landes (IGP)", category: "regulatory", sectors: ["Agroalimentaire"], countries: ["EU", "FR", "ES"], subjects: ["France", "Espagne", "indication géographique"] };
    const res = matchEntities(igp, org);
    expect(res.filter((x) => x.entity_type === "supplier" || x.entity_type === "product")).toEqual([]);
    expect(res.some((x) => x.entity_id === "s1")).toBe(false);
  });

  it("chaque correspondance est justifiée", () => {
    expect(m.every((x) => x.justification.length > 20)).toBe(true);
  });
});

describe("score d'exposition (CDC §5)", () => {
  const a = analyzeEvent(antidumping, org, NOW);

  it("applique exactement la formule et les pondérations du cahier des charges", () => {
    expect(WEIGHTS).toEqual({ severity: 0.25, exposure: 0.3, urgency: 0.2, operational: 0.15, confidence: 0.1 });
    const expected = Math.round(a.severity_score! * 0.25 + a.exposure_score! * 0.3 + a.urgency_score! * 0.2 + a.operational_impact_score! * 0.15 + a.confidence_score! * 0.1);
    expect(a.score).toBe(expected);
    expect(a.criteria.map((c) => c.key)).toEqual(["severity", "exposure", "urgency", "operational", "confidence"]);
  });

  it("valeurs attendues sur ce cas : urgence maximale, stock sous sécurité, confiance réduite par le rapprochement", () => {
    expect(a.status).toBe("automatique");
    expect(a.match_level).toBe("forte");
    expect(a.urgency_score).toBe(100); // effet dans 1 jour
    expect(a.operational_impact_score).toBe(90); // stock CAB-ACIER-12 sous le stock de sécurité
    expect(a.confidence_score).toBe(Math.round(90 * 0.85));
    expect(a.level).toBe(levelOf(a.score!));
    expect(a.score).toBeGreaterThanOrEqual(75);
  });

  it("recommandations justifiées, dont la sécurisation du stock et la validation humaine", () => {
    const titles = a.recommendations.map((r) => r.title);
    expect(titles.some((t) => t.startsWith("Interroger Tata Wires"))).toBe(true);
    expect(titles.some((t) => t.startsWith("Sécuriser le stock de CAB-ACIER-12"))).toBe(true);
    expect(titles.at(-1)).toMatch(/qualifier l'analyse/);
    expect(a.recommendations.every((r) => r.rationale.length > 0)).toBe(true);
  });

  it("déterministe : même entrée, même résultat", () => {
    expect(analyzeEvent(antidumping, org, NOW)).toEqual(a);
  });

  it("« Analyse insuffisante » sans données internes : aucun score fabriqué", () => {
    const x = analyzeEvent(antidumping, empty, NOW);
    expect(x).toMatchObject({ status: "insuffisante", score: null, level: null, exposure_score: null });
    expect(x.explanation).toMatch(/Analyse insuffisante/);
  });

  it("aucune correspondance : exposition nulle, score bas, incertitude signalée", () => {
    const x = analyzeEvent({ ...antidumping, countries: ["EU"], sectors: [], title: "Décision relative au budget", subjects: [] }, org, NOW);
    expect(x.exposure_score).toBe(0);
    expect(x.match_level).toBe("non_etablie");
    expect(x.uncertainties.join(" ")).toMatch(/Aucune correspondance/);
  });

  it("plafond : un seul indice (pays) ne classe jamais « élevé » ou « critique » ; sans lien, « faible » au plus", () => {
    // Cas réel : antidumping sur des agrumes chinois, entreprise ayant un fournisseur stratégique en Chine
    // et un article d'origine chinoise sous son stock de sécurité.
    const agrumes: EventInput = { ...antidumping, title: "Règlement d'exécution instituant un droit antidumping définitif sur les importations de certains agrumes préparés ou conservés originaires de la République populaire de Chine", countries: ["EU", "CN"], sectors: ["Agroalimentaire"], subjects: ["droits antidumping"] };
    const cn: OrgContext = {
      ...org,
      suppliers: [{ ...org.suppliers[0], id: "c1", name: "Silicium Asie", country: "CN", purchase_category: "Silicium" }],
      products: [{ ...org.products[0], id: "cp", reference: "SIL-553", name: "Silicium métal", category: "Silicium", country_of_origin: "CN" }],
      stocks: [{ product_id: "cp", site_id: "s1", available_quantity: 10, safety_stock: 100, average_consumption: 50, lead_time_days: 60 }],
    };
    const x = analyzeEvent(agrumes, cn, NOW);
    expect(x.match_level).toBe("potentielle");
    expect(x.score).toBe(49);
    expect(x.level).toBe("modere");
    expect(x.uncertainties.join(" ")).toMatch(/Score plafonné à 49/);
    expect(x.explanation).toMatch(/Plafonné \(calcul brut : \d+\)/);

    const none = analyzeEvent({ ...antidumping, countries: ["EU"], sectors: [], title: "Décision relative au budget", subjects: [] }, org, NOW);
    expect(none.score).toBeLessThanOrEqual(24);
    expect(none.level).toBe("faible");
    // Correspondance forte : aucun plafond.
    expect(a.score).toBeGreaterThan(49);
  });

  it("libellé de plusieurs mots : un mot isolé ne suffit pas (cas réel v3)", () => {
    const f = (s: string) => ` ${s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
    const label = "Matière plastique au contact des denrées alimentaires";
    expect(termHit(f("Décision relative à la signature d'un accord ; contact avec les autorités"), label)).toBeNull();
    expect(termHit(f("importations d'un certain polychlorure de vinyle ; matière plastique"), label)).toBeNull();
    expect(termHit(f("matériaux et objets en matière plastique destinés à entrer en contact avec des denrées alimentaires"), label)).not.toBeNull();
    expect(termHit(f("importations de silicium originaire de Chine"), "silicium")).toBe("silicium");
  });

  it("forte : article décrit par un texte qui vise le secteur de l'entreprise, dans sa zone (règlement 10/2011)", () => {
    const fcm: EventInput = {
      ...antidumping, category: "regulatory", countries: ["EU"], sectors: ["Agroalimentaire", "Chimie et plasturgie"], subjects: ["matière plastique"],
      title: "Règlement (UE) 2026/2412 modifiant l'annexe I du règlement (UE) no 10/2011 concernant les matériaux et objets en matière plastique destinés à entrer en contact avec des denrées alimentaires",
    };
    const plast: OrgContext = {
      ...empty, industry: "Chimie et plasturgie",
      products: [{ id: "pp", reference: "PP-H120", name: "Polypropylène pour pots alimentaires", category: "Matière plastique au contact des denrées alimentaires", country_of_origin: "FR", criticality: "haute", primary_supplier_id: null, secondary_supplier_id: null }],
    };
    expect(matchEntities(fcm, plast).find((m) => m.entity_id === "pp")).toMatchObject({ match_confidence: "forte", match_method: "produit + secteur visé" });
    // Même article, secteur de l'entreprise non visé : un seul indice → potentielle.
    expect(matchEntities(fcm, { ...plast, industry: "Métallurgie et mécanique" }).find((m) => m.entity_id === "pp")?.match_confidence).toBe("potentielle");
  });

  it("urgence selon la date d'effet, valeur prudente si inconnue", () => {
    const u = (effective_at: string | null) => analyzeEvent({ ...antidumping, effective_at }, org, NOW).urgency_score;
    expect([u("2026-11-15"), u("2027-01-15"), u("2027-04-01"), u("2027-09-01"), u("2028-06-01"), u(null)]).toEqual([100, 70, 50, 30, 15, 40]);
  });

  it("niveaux : Faible 0–24, Modéré 25–49, Élevé 50–74, Critique 75–100", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(levelOf)).toEqual(["faible", "faible", "modere", "modere", "eleve", "eleve", "critique", "critique"]);
  });
});
