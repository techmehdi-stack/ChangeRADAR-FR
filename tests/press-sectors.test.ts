import { describe, expect, it } from "vitest";
import { SECTORS } from "@/lib/labels";
import { chunkKeywords } from "@/lib/press/newsdata";
import { SECTOR_NEWS, geoMaterials, sectorKey, sectorQueries } from "@/lib/press/sectors";
import { rankGeo } from "@/lib/press/store";

const item = (title: string, seen_at = "2026-10-30T10:00:00Z") => ({ title, url: `https://exemple.test/${encodeURIComponent(title)}`, domain: "exemple.test", seen_at, source: "newsdata" });

describe("actualité par secteur d'activité", () => {
  it("chaque secteur a sa recherche, en deux requêtes au plus", () => {
    for (const s of SECTORS) {
      expect(SECTOR_NEWS[s]?.length, s).toBeGreaterThanOrEqual(5);
      expect(chunkKeywords(SECTOR_NEWS[s]).length, s).toBeLessThanOrEqual(4);
    }
  });

  it("seuls les secteurs des espaces existants sont interrogés, une fois chacun", () => {
    const q = sectorQueries(["Agroalimentaire", "Textile", "Agroalimentaire", "", null]);
    expect(q.map((x) => x.id)).toEqual(["secteur:agroalimentaire", "secteur:textile"]);
    // Secteur hors liste (anciens espaces) : actualité de l'industrie en général.
    expect(sectorQueries(["Industrie manufacturière", "Autre industrie"]).map((x) => x.id)).toEqual(["secteur:autre-industrie"]);
    expect(q[0].assign("Food industry braces for higher costs")).toEqual([sectorKey("Agroalimentaire")]);
    expect(sectorKey("Équipements industriels")).toBe("_sector:equipements-industriels");
  });
});

describe("géopolitique rattachée aux matières", () => {
  it("zones et organisations connues, et matières citées", () => {
    expect(geoMaterials("Russia strikes Black Sea ports, grain exports halted")).toContain("ble");
    expect(geoMaterials("L'OPEP+ prolonge ses baisses de production")).toEqual(expect.arrayContaining(["brent", "pe", "pp"]));
    expect(geoMaterials("Trump raises tariffs on steel imports to 50%")).toContain("acier");
    expect(geoMaterials("China tightens export controls on rare earths")).toContain("composants_elec");
    expect(geoMaterials("Russia extends diesel export ban until January")).toContain("brent");
    expect(geoMaterials("EU leaders meet in Brussels")).toEqual([]);
  });

  it("faux sens écartés (constatés sur la collecte réelle)", () => {
    const titles = ["Federal judge says Trump's BBC defamation lawsuit could be dismissed: 'Failure to comply may result in sanctions'",
      "Alexandria Butcher Shop Pulls Canadian Cheeses as Tariffs Squeeze Holiday Supply", "Rubio Says U.S. Is Examining Türkiye Proposal for Black Sea Grain"];
    expect(rankGeo(titles.map((t) => item(t)), []).map((a) => a.title)).toEqual([titles[2]]);
  });

  it("les articles qui touchent les matières de l'entreprise passent en tête", () => {
    const ranked = rankGeo([item("EU leaders meet on sanctions", "2026-10-31T10:00:00Z"), item("Black Sea shipping disrupted, wheat exports at risk")], ["ble"]);
    expect(ranked[0].yours).toEqual(["ble"]);
    expect(ranked[1].yours).toEqual([]);
    // Pour une entreprise sans lien avec le blé : ordre chronologique, rien en tête.
    expect(rankGeo([item("Black Sea shipping disrupted, wheat exports at risk"), item("EU leaders meet on sanctions", "2026-10-31T10:00:00Z")], ["acier"])[0].title).toContain("EU leaders");
  });
});

describe("onglet secteur : complété par l'actualité des matières du secteur", async () => {
  const { mergeSectorNews } = await import("@/lib/press/store");
  const a = (url: string, seen: string, material_id = "_sector:x") => ({ title: url, url, domain: null, seen_at: seen, source: "newsdata", material_id });
  it("articles du métier et des matières du secteur, sans doublon, les plus récents d'abord", () => {
    const out = mergeSectorNews([a("u1", "2026-11-01")], [a("u2", "2026-11-03", "pvc"), a("u1", "2026-11-01", "pe"), a("u3", "2026-11-02", "ble")], ["pvc", "pe"]);
    expect(out.map((x) => x.url)).toEqual(["u2", "u1"]);
  });
  it("la plasturgie cherche tout ce qui touche au plastique", () => {
    expect(SECTOR_NEWS["Chimie et plasturgie"]).toEqual(expect.arrayContaining(["plasturgiste", "plastique", "bioplastique", "emballage plastique"]));
  });
});

describe("onglet secteur : sans études de marché publicitaires", async () => {
  const { mergeSectorNews } = await import("@/lib/press/store");
  it("écarte « Market Size, Share, Trends, and Forecast »", () => {
    const x = (title: string) => ({ title, url: title, domain: null, seen_at: "2026-11-01", source: "newsdata", material_id: "pvc" });
    const out = mergeSectorNews([], [x("Saudi Arabia PVC Pipes Market Size, Share, Trends, and Forecast by Application, 2026-2034"), x("Kem One relance son usine de PVC à Fos")], ["pvc"]);
    expect(out.map((a) => a.title)).toEqual(["Kem One relance son usine de PVC à Fos"]);
  });
});

describe("procédures collectives par secteur (BODACC + code NAF)", async () => {
  const { procedureArticles, procedureLabel, sectorOfNaf } = await import("@/lib/press/procedures");
  it("code NAF → secteur, le préfixe le plus précis l'emporte", () => {
    expect(sectorOfNaf("22.29A")).toBe("Chimie et plasturgie");
    expect(sectorOfNaf("20.16Z")).toBe("Chimie et plasturgie");
    expect(sectorOfNaf("29.32Z")).toBe("Automobile");
    expect(sectorOfNaf("30.30Z")).toBe("Aéronautique et défense");
    expect(sectorOfNaf("56.10A")).toBe("Hôtellerie, restauration et tourisme");
    expect(sectorOfNaf("07.10Z")).toBeNull();
    expect(sectorOfNaf(null)).toBeNull();
  });
  it("ne garde que les jugements utiles à un acheteur", () => {
    expect(procedureLabel("Jugement d'ouverture d'une procédure de redressement judiciaire")).toBe("Redressement judiciaire");
    expect(procedureLabel("Jugement d'ouverture de liquidation judiciaire")).toBe("Liquidation judiciaire");
    expect(procedureLabel("Jugement de conversion en liquidation judiciaire")).toBe("Liquidation judiciaire");
    expect(procedureLabel("Jugement arrêtant le plan de cession")).toBe("Plan de cession");
    expect(procedureLabel("Jugement d'ouverture d'une procédure de sauvegarde")).toBe("Procédure de sauvegarde");
    expect(procedureLabel("Jugement de clôture pour insuffisance d'actif")).toBeNull();
    expect(procedureLabel("Dépôt de l'état des créances")).toBeNull();
  });
  it("annonce → actualité de la plasturgie, avec lien vers le BODACC", () => {
    const rec = { id: "A1", dateparution: "2026-11-05", registre: ["316741875", "316 741 875"], commercant: "TECMAPLAST", ville: "Martignat", numerodepartement: "01", jugement: JSON.stringify({ nature: "Jugement d'ouverture d'une procédure de redressement judiciaire" }), url_complete: "https://www.bodacc.fr/pages/annonces-commerciales-detail/?q.id=id:A1" };
    const resto = { ...rec, id: "A2", registre: ["111111118"], commercant: "LE FOURNIL", url_complete: "https://www.bodacc.fr/x/A2" };
    const out = procedureArticles([rec, resto], new Map([["316741875", "22.29A"], ["111111118", "10.71C"]]));
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ material_id: "_sector:chimie-et-plasturgie", source: "bodacc", domain: "bodacc.fr", title: "Redressement judiciaire : TECMAPLAST (Martignat, 01) · NAF 22.29A" });
    expect(out[1].material_id).toBe("_sector:agroalimentaire");
  });
});

describe("onglet secteur : rubriques et complément GDELT", async () => {
  const { sectorCategory } = await import("@/lib/press/sectors");
  const { gdeltSectorQuery, parseGdeltSector } = await import("@/lib/press/sources");
  const c = (title: string, source = "newsdata") => sectorCategory({ title, source });
  it("classe chaque article dans sa rubrique", () => {
    expect(c("Brevet : procédé de recyclage du PET", "epo")).toBe("innovation");
    expect(c("Redressement judiciaire : TECMAPLAST", "bodacc")).toBe("difficultes");
    expect(c("Une start-up lance un bioplastique à base d'algues")).toBe("innovation");
    expect(c("APM investit 10 millions dans une nouvelle usine de plastique")).toBe("projets");
    expect(c("La plasturgie française ferme son usine de Lyon")).toBe("difficultes");
    expect(c("Le prix du polypropylène recule en Europe")).toBe("marches");
  });
  it("requête GDELT bornée, titres filtrés (pays, bruit, terme du secteur)", () => {
    const words = ["plasturgie", "plastique", "polymères", "industrie chimique"];
    expect(gdeltSectorQuery(SECTOR_NEWS["Chimie et plasturgie"]).length).toBeLessThanOrEqual(200);
    const art = (title: string, sourcecountry = "France") => ({ url: `https://x.fr/${title.length}`, title, seendate: "20261101T080000Z", domain: "x.fr", language: "French", sourcecountry });
    const out = parseGdeltSector("_sector:chimie-et-plasturgie", words, { articles: [art("Un nouveau plastique recyclable pour l'automobile"), art("Exposition d'arts plastiques à Lyon"), art("La météo de demain"), art("Plastique : un projet en Inde", "India")] });
    expect(out.map((a) => a.title)).toEqual(["Un nouveau plastique recyclable pour l'automobile"]);
  });
});

describe("couverture de tous les secteurs et matières", async () => {
  const { sectorSearchDue } = await import("@/lib/press/sectors");
  const { PRESS_TERMS, relevantTitle } = await import("@/lib/press/sources");
  const { buildQueries } = await import("@/lib/press/newsapi-ai");
  const { PATENT_TERMS } = await import("@/lib/patents/epo");
  const { MATERIALS } = await import("@/lib/prices/catalog");
  it("chaque secteur a un vocabulaire de fond", () => {
    for (const [s, words] of Object.entries(SECTOR_NEWS)) expect(words.length, s).toBeGreaterThanOrEqual(7);
    expect(SECTOR_NEWS["Métallurgie et mécanique"]).toEqual(expect.arrayContaining(["cobalt", "lithium", "terres rares"]));
    expect(SECTOR_NEWS["Électronique et électrique"]).toContain("câbles électriques");
    expect(SECTOR_NEWS["Agroalimentaire"]).toContain("céréales");
    expect(SECTOR_NEWS["Matériaux et construction"]).toContain("bâtiment");
  });
  it("toutes les matières à presse sont cherchées, et leurs termes existent au catalogue", () => {
    const ids = new Set(MATERIALS.map((m) => m.id));
    for (const m of [...Object.keys(PRESS_TERMS), ...Object.keys(PATENT_TERMS)]) expect(ids.has(m), m).toBe(true);
    const q = buildQueries([], true).map((x) => x.id);
    for (const m of Object.keys(PRESS_TERMS)) expect(q, m).toContain(`matiere:${m}`);
    expect(Object.keys(PRESS_TERMS).length).toBeGreaterThanOrEqual(60);
    expect(Object.keys(PATENT_TERMS).length).toBeGreaterThanOrEqual(45);
    expect(relevantTitle("cables", "Nexans augmente le prix de ses câbles électriques")).toBe(true);
  });
  it("recherche d'un secteur : une fois par jour", () => {
    const now = new Date("2026-11-03T18:00:00Z");
    expect(sectorSearchDue(undefined, now)).toBe(true);
    expect(sectorSearchDue("2026-11-03T05:00:00Z", now)).toBe(false);
    expect(sectorSearchDue("2026-11-02T17:00:00Z", now)).toBe(true);
  });
});
