import { afterEach, describe, expect, it, vi } from "vitest";
import { buildQuery, mergeRows, parseBindings } from "@/lib/radar/connectors/eurlex";
import { parseSearchResults, weekWindows } from "@/lib/radar/connectors/legifrance";
import { classify, classifyByRules, severityLevel } from "@/lib/radar/classify";
import { collectSource, eventHash, type RadarStore, type StoredEvent } from "@/lib/radar/collect";
import type { Classification, RadarConnector, RawEvent } from "@/lib/radar/types";

const v = (value: string) => ({ value });

// Réponses CELLAR réelles (30/10/2026), réduites aux champs utilisés.
const BINDINGS = [
  { celex: v("32026R2396"), d: v("2026-10-29"), ty: v("http://publications.europa.eu/resource/authority/resource-type/REG_IMPL"), t: v("Règlement d’exécution (UE) 2026/2396 de la Commission du 29 octobre 2026 soumettant à enregistrement les importations de certains produits plats laminés"), f: v("2026-10-31"), subjects: v("Inde|Thaïlande|Turquie|droits antidumping|importation (UE)|mesure antidumping|produit sidérurgique") },
  { celex: v("32026D2331R(01)"), d: v("2026-10-30"), ty: v("http://publications.europa.eu/resource/authority/resource-type/DEC"), t: v("Rectificatif à la décision (PESC) 2026/2331 du comité politique et de sécurité"), subjects: v("") },
  { celex: v("<script>"), d: v("2026-10-30"), t: v("injection") },
];

describe("connecteur EUR-Lex", () => {
  it("même publication, thèmes renvoyés dans un autre ordre : même empreinte (pas de fausse modification)", () => {
    const a = parseBindings([{ ...BINDINGS[0], subjects: v("Inde|Turquie|produit sidérurgique") }])[0];
    const b = parseBindings([{ ...BINDINGS[0], subjects: v("produit sidérurgique|Turquie|Inde|Inde") }])[0];
    expect(eventHash(a)).toBe(eventHash(b));
  });

  it("construit une requête bornée dans le temps, sans agrégation côté serveur", () => {
    const q = buildQuery(new Date("2026-10-01T00:00:00Z"), new Date("2026-10-30T00:00:00Z"));
    expect(q).toContain('"2026-10-01"^^xsd:date');
    expect(q).toContain('"2026-10-30"^^xsd:date');
    expect(q).toContain("language/FRA");
    expect(q).not.toMatch(/GROUP BY|MIN\(|SAMPLE\(/);
  });

  it("regroupe les lignes brutes de façon déterministe, quel que soit leur ordre", () => {
    const rows = [
      { work: v("http://w/1"), celex: v("32026D2370"), date: v("2026-10-28"), type: v("http://t/DEC_IMPL"), title: v("Décision d’exécution (UE) 2026/2370"), force: v("2026-10-29") },
      { work: v("http://w/1"), celex: v("32026D2370"), date: v("2026-10-28"), type: v("http://t/DEC_IMPL"), title: v("Décision d’exécution (UE) 2026/2370"), force: v("2026-11-15") },
    ];
    const subjects = new Map([["http://w/1", ["norme européenne", "Cenelec"]]]);
    const a = parseBindings(mergeRows(rows, subjects));
    const b = parseBindings(mergeRows([...rows].reverse(), new Map([["http://w/1", ["Cenelec", "norme européenne"]]])));
    expect(a).toEqual(b);
    expect(a[0]).toMatchObject({ published_at: "2026-10-28", effective_at: "2026-10-29" });
    expect(eventHash(a[0])).toBe(eventHash(b[0]));
  });

  it("transforme la réponse SPARQL en publications, rectificatifs compris, et écarte les références suspectes", () => {
    const events = parseBindings(BINDINGS);
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      external_reference: "32026R2396", published_at: "2026-10-29", effective_at: "2026-10-31",
      source_url: "https://eur-lex.europa.eu/legal-content/FR/TXT/?uri=CELEX:32026R2396",
      metadata: { act_type: "Règlement d'exécution", corrigendum: false },
    });
    expect(events[0].description).toContain("Thèmes EuroVoc : droits antidumping, importation (UE), Inde,");
    expect(events[1].metadata).toMatchObject({ corrigendum: true, act_type: "Rectificatif — Décision" });
  });
});

describe("connecteur Légifrance", () => {
  it("ne garde que des identifiants JORFTEXT valides", () => {
    const events = parseSearchResults([
      { titles: [{ id: "JORFTEXT000052000001", title: "Décret n° 2026-1001 relatif aux <b>emballages</b>" }], nature: "DECRET", datePublication: "2026-10-29" },
      { titles: [{ id: "../../etc/passwd", title: "x" }] },
      { titles: [{ id: "JORFTEXT000052000002_../x", title: "Arrêté relatif aux déchets" }] },
    ]);
    expect(events).toEqual([expect.objectContaining({ external_reference: "JORFTEXT000052000001", title: "Décret n° 2026-1001 relatif aux emballages", source_url: "https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000052000001", published_at: "2026-10-29" })]);
  });

  it("format réel de l'API (30/10/2026) : identifiant versionné, date ISO avec fuseau, mesures individuelles écartées", () => {
    const events = parseSearchResults([
      { titles: [{ id: "JORFTEXT000055030043_01-01-2999", cid: "JORFTEXT000055030043", title: "Arrêté du 28 octobre 2026 modifiant la liste des spécialités pharmaceutiques remboursables aux assurés sociaux" }], nature: "ARRETE", datePublication: "2026-10-30T00:00:00.000+0000" },
      { titles: [{ id: "JORFTEXT000055030999_01-01-2999", title: "Arrêté du 29 octobre 2026 relatif aux prix maximum des gazoles routiers" }], nature: "ARRETE", datePublication: "2026-10-30T00:00:00.000+0000" },
      { titles: [{ id: "JORFTEXT000055030292_01-01-2999", cid: "JORFTEXT000055030292", title: "Arrêté du 16 octobre 2026 portant admission à la retraite (administrateurs de l'Etat)" }], nature: "ARRETE", datePublication: "2026-10-30T00:00:00.000+0000" },
      { titles: [{ cid: "JORFTEXT000055030500", title: "Arrêté du 28 octobre 2026 fixant le nombre de places offertes à l'examen professionnel" }], nature: "ARRETE", datePublication: "2026-10-30T00:00:00.000+0000" },
      { titles: [{ cid: "JORFTEXT000055030501", title: "Arrêté du 23 octobre 2026 portant inscription au tableau de classement de l'année 2026" }], nature: "ARRETE", datePublication: "2026-10-30T00:00:00.000+0000" },
    ]);
    expect(events.map((e) => [e.external_reference, e.published_at])).toEqual([["JORFTEXT000055030043", "2026-10-30"], ["JORFTEXT000055030999", "2026-10-30"]]);
    expect(events[0].source_url).toBe("https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000055030043");
  });

  it("période découpée en tranches de 7 jours au plus, sans trou ni chevauchement", () => {
    const w = weekWindows(new Date("2026-09-30T10:00:00Z"), new Date("2026-10-30T22:00:00Z"));
    expect(w[0]).toEqual({ start: "2026-09-30", end: "2026-10-06" });
    expect(w.at(-1)).toEqual({ start: "2026-10-28", end: "2026-10-30" });
    expect(w).toHaveLength(5);
    expect(weekWindows(new Date("2026-10-30T01:00:00Z"), new Date("2026-10-30T23:00:00Z"))).toEqual([{ start: "2026-10-30", end: "2026-10-30" }]);
  });
});

describe("classification par règles", () => {
  const [antidumping, rectif] = parseBindings(BINDINGS);

  it("antidumping sidérurgique : commercial, métallurgie, pays cités, gravité justifiée", () => {
    const c = classifyByRules(antidumping, "eurlex");
    expect(c.category).toBe("commercial");
    expect(c.sectors).toContain("Métallurgie et mécanique");
    expect(classifyByRules({ ...antidumping, title: "Importations de certains câbles en acier" }, "eurlex").sectors).not.toContain("Électronique et électrique");
    expect(c.countries).toEqual(expect.arrayContaining(["EU", "IN", "TH", "TR"]));
    expect(c.severity).toBe(45 + 10 + 5);
    expect(c.evidence.join(" ")).toMatch(/entrée en vigueur sous 30 jours : \+10/);
    expect(c.method).toBe("regles");
  });

  it("rectificatif PESC : géopolitique, gravité faible, incertitudes signalées", () => {
    const c = classifyByRules(rectif, "eurlex");
    expect(c.category).toBe("geopolitical");
    expect(c.severity).toBe(15);
    expect(c.uncertainties.join(" ")).toMatch(/Date d'effet non précisée/);
    expect(severityLevel(c.severity).label).toBe("Faible");
  });

  it("niveaux de score du CDC", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map((s) => severityLevel(s).label)).toEqual(["Faible", "Faible", "Modéré", "Modéré", "Élevé", "Élevé", "Critique", "Critique"]);
  });
});

describe("classification IA (API simulée)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.ANTHROPIC_API_KEY;
  });
  const [antidumping] = parseBindings(BINDINGS);

  it("valide la sortie par schéma, filtre secteurs et dates inventées, garde la gravité du barème", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    const reply = {
      category: "commercial", title: "x", summary: "Enregistrement des importations de produits plats laminés.", sectors: ["Métallurgie et mécanique", "Secteur inventé"],
      countries: ["in", "TH", "XXX"], severity: 99, confidence: 99, effective_date: "2027-01-01", evidence: ["antidumping"], uncertainties: [],
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text: JSON.stringify(reply) }] }))));
    const c = await classify(antidumping, "eurlex");
    expect(c.method).toBe("ia");
    expect(c.sectors).toEqual(["Métallurgie et mécanique"]);
    expect(c.countries).toEqual(["IN", "TH"]);
    expect(c.severity).toBe(classifyByRules(antidumping, "eurlex").severity);
    expect(c.confidence).toBe(90);
    expect(c.effective_date).toBe("2026-10-31");
  });

  it("revient aux règles si la réponse est invalide", async () => {
    process.env.ANTHROPIC_API_KEY = "test";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ content: [{ type: "text", text: '{"category":"inconnue"}' }] }))));
    const c = await classify(antidumping, "eurlex");
    expect(c.method).toBe("regles");
    expect(c.uncertainties.join(" ")).toMatch(/Classification IA indisponible/);
  });
});

/* ---------- Collecte avec stockage en mémoire ---------- */
function memory() {
  const events = new Map<string, StoredEvent & { ref: string; title: string }>();
  const runs: Array<{ status: string; created: number; updated: number; error: string | null }> = [];
  let lastChecked: string | null = null;
  const store: RadarStore = {
    async source() { return { id: "eurlex", active: true, last_checked_at: lastChecked }; },
    async startRun() { return String(runs.length); },
    async finishRun(_id, _s, r) { runs.push(r); if (r.status === "ok") lastChecked = new Date().toISOString(); },
    async existing(_s, refs) { return new Map([...events.values()].filter((e) => refs.includes(e.ref)).map((e) => [e.ref, e])); },
    async insert(_s, e, _c, hash) { const id = `ev${events.size + 1}`; events.set(e.external_reference, { id, content_hash: hash, version: 1, ref: e.external_reference, title: e.title }); return id; },
    async update(id, version, e, _c, hash) { const cur = [...events.values()].find((x) => x.id === id)!; Object.assign(cur, { content_hash: hash, version, title: e.title }); },
  };
  return { store, events, runs };
}

const ev = (ref: string, title: string): RawEvent => ({ external_reference: ref, title, description: "d", published_at: "2026-10-29", effective_at: null, source_url: "https://x", metadata: {} });
const rules = async (e: RawEvent, s: string): Promise<Classification> => classifyByRules(e, s);

describe("collecte et historisation", () => {
  it("nouveautés enregistrées, inchangées ignorées, modifications versionnées, doublons fusionnés", async () => {
    const mem = memory();
    let batch = [ev("A", "Règlement A"), ev("B", "Directive B"), ev("A", "Règlement A")];
    const connector: RadarConnector = { id: "eurlex", configured: () => true, fetchSince: async () => batch };
    const deps = { store: mem.store, connector, classify: rules };

    expect(await collectSource("eurlex", deps)).toMatchObject({ status: "ok", seen: 2, created: 2, updated: 0 });
    expect(await collectSource("eurlex", deps)).toMatchObject({ created: 0, updated: 0 });
    batch = [ev("A", "Règlement A modifié"), ev("B", "Directive B")];
    expect(await collectSource("eurlex", deps)).toMatchObject({ created: 0, updated: 1 });
    expect(mem.events.get("A")).toMatchObject({ version: 2, title: "Règlement A modifié" });
    expect(eventHash(ev("A", "x"))).not.toBe(eventHash(ev("A", "y")));
  });

  it("source non connectée : journalisée, rien d'inventé", async () => {
    const mem = memory();
    const connector: RadarConnector = { id: "legifrance", configured: () => false, fetchSince: async () => [ev("X", "ne doit pas apparaître")] };
    expect(await collectSource("legifrance", { store: mem.store, connector, classify: rules })).toMatchObject({ status: "not_configured" });
    expect(mem.events.size).toBe(0);
    expect(mem.runs[0].status).toBe("not_configured");
  });

  it("erreur réseau : journalisée, la fenêtre de collecte n'avance pas", async () => {
    const mem = memory();
    const connector: RadarConnector = { id: "eurlex", configured: () => true, fetchSince: async () => { throw new Error("HTTP 503"); } };
    expect(await collectSource("eurlex", { store: mem.store, connector, classify: rules })).toMatchObject({ status: "error", error: "HTTP 503" });
    expect(await mem.store.source("eurlex")).toMatchObject({ last_checked_at: null });
  });
});
