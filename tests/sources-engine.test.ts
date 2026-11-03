import { describe, expect, it } from "vitest";
import { SOURCES, SOURCE_BY_ID, sourceAllowed } from "@/lib/sources/registry";
import { GDELT_MAX_NAMES_CHARS, dueEntities, gdeltNamesQuery, groupNames, intervalOf, parseGdeltArticles, searchEntities } from "@/lib/supplier-intel/search";

describe("registre des sources : compatibilité SaaS B2B", () => {
  it("chaque source déclare licence, usage commercial, mention et conservation", () => {
    for (const s of SOURCES) {
      expect(s.licence, s.id).toBeTruthy();
      expect(s.attribution, s.id).toBeTruthy();
      expect(s.verifiedOn, s.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (s.domain === "presse") expect(s.retention, s.id).toBe("titre_lien");
      if (s.commercialUse === "offre_payante") expect(s.paidPlanEnv, s.id).toBeTruthy();
    }
  });

  it("hors mode commercial : tout sauf l'interdit", () => {
    expect(sourceAllowed("newsdata", { env: {} }).allowed).toBe(true);
    expect(sourceAllowed("rss", { env: {} }).allowed).toBe(true);
    expect(sourceAllowed("inconnue", { env: {} }).allowed).toBe(false);
  });

  it("mode commercial : licence ouverte oui ; offre gratuite non ; accord requis sans accord non", () => {
    const env = { COMMERCIAL_MODE: "1" };
    expect(sourceAllowed("insee", { env }).allowed).toBe(true);
    expect(sourceAllowed("gdelt", { env }).allowed).toBe(true);
    expect(sourceAllowed("newsdata", { env })).toEqual({ allowed: false, reason: "Offre payante requise (NEWSDATA_PLAN=payant)" });
    expect(sourceAllowed("newsdata", { env: { ...env, NEWSDATA_PLAN: "payant" } }).allowed).toBe(true);
    expect(sourceAllowed("rss", { env }).allowed).toBe(false);
    expect(sourceAllowed("rss", { env, agreement: true }).allowed).toBe(true);
    expect(SOURCE_BY_ID.newsdata.attribution).toContain("NewsData.io");
  });
});

describe("moteur de recherche par nom de fournisseur", () => {
  const S = (name: string, extra: Partial<{ aliases: string[]; group_name: string | null; criticality: string; strategic_status: string }> = {}) => ({ name, aliases: [], group_name: null, criticality: "moyenne", strategic_status: "standard", ...extra });

  it("fréquence selon l'importance", () => {
    expect(intervalOf({ criticality: "faible", strategic_status: "strategique" })).toBe(1);
    expect(intervalOf({ criticality: "haute", strategic_status: "standard" })).toBe(1);
    expect(intervalOf({ criticality: "moyenne", strategic_status: "standard" })).toBe(7);
    expect(intervalOf({ criticality: "faible", strategic_status: "standard" })).toBe(30);
  });

  it("noms mutualisés entre clients, formes juridiques retirées, noms courants non cherchés", () => {
    const e = searchEntities([
      S("ABC Plastics SAS", { aliases: ["ABC Moulage"], criticality: "faible" }),
      S("ABC Plastics", { strategic_status: "strategique" }),
      S("Orange"),
      S("Volkswagen AG", { group_name: "Volkswagen Group" }),
    ]);
    const byKey = Object.fromEntries(e.map((x) => [x.key, x]));
    expect(byKey["abc plastics"]).toEqual({ key: "abc plastics", name: "ABC Plastics", intervalDays: 1 });
    expect(byKey["abc moulage"].intervalDays).toBe(30);
    expect(byKey.orange).toBeUndefined();
    expect(byKey.volkswagen.name).toBe("Volkswagen");
    expect(Object.keys(byKey).filter((k) => k.startsWith("volkswagen"))).toEqual(["volkswagen"]);
  });

  it("dus : jamais cherchés d'abord, puis les plus en retard ; à jour : ignorés", () => {
    const now = new Date("2026-11-10T00:00:00Z");
    const ents = [{ key: "a", name: "A", intervalDays: 7 }, { key: "b", name: "B", intervalDays: 1 }, { key: "c", name: "C", intervalDays: 30 }, { key: "d", name: "D", intervalDays: 7 }];
    const last = new Map([["a", "2026-11-01T00:00:00Z"], ["b", "2026-11-09T12:00:00Z"], ["d", "2026-11-09T00:00:00Z"]]);
    expect(dueEntities(ents, last, now).map((x) => x.key)).toEqual(["c", "a"]);
  });

  it("requêtes groupées sous la longueur maximale, jamais une requête par fournisseur", () => {
    const names = Array.from({ length: 25 }, (_, i) => `Fournisseur numero ${i + 1}`);
    const groups = groupNames(names, GDELT_MAX_NAMES_CHARS, 10);
    expect(groups.length).toBeLessThan(names.length / 3);
    for (const g of groups) expect(gdeltNamesQuery(g).length).toBeLessThanOrEqual(200);
    expect(groups.flat()).toEqual(names);
    expect(gdeltNamesQuery(["ABC Plastics"])).toBe('"ABC Plastics" (sourcelang:french OR sourcelang:english)');
  });

  it("réponse GDELT : français et anglais, dédoublonnée", () => {
    const art = (title: string, language = "French") => ({ url: `https://media.test/${encodeURIComponent(title)}${language}`, title, seendate: "20261101T081500Z", domain: "media.test", language });
    expect(parseGdeltArticles({ articles: [art("ABC Plastics ferme une usine"), art("ABC Plastics ferme une usine", "English"), art("ABC Plastics schließt", "German")] }))
      .toEqual([{ title: "ABC Plastics ferme une usine", url: "https://media.test/ABC%20Plastics%20ferme%20une%20usineFrench", published_at: "2026-11-01T08:15:00Z", domain: "media.test", language: "French" }]);
  });
});

describe("noms composés", () => {
  it("« Compagnie de Saint-Gobain » est cherché en entier", () => {
    const [e] = searchEntities([{ name: "Compagnie de Saint-Gobain", aliases: [], group_name: null, criticality: "moyenne", strategic_status: "standard" }]);
    expect(e.name).toBe("Compagnie de Saint-Gobain");
  });
});

describe("communiqués des sociétés cotées (info-financière)", () => {
  it("nom officiel en tête du titre, dates invalides et doublons écartés", async () => {
    const { parseDisclosures } = await import("@/lib/supplier-intel/info-financiere");
    const now = new Date("2026-11-03T00:00:00Z");
    const rec = (nom: string, titre: string, date: string, url: string) => ({ identificationsociete_iso_nom_soc: nom, informationdeposee_inf_tit_inf: titre, informationdeposee_inf_dat_emt: date, url_de_recuperation: url, sous_type_d_information: "Informations privilégiées" });
    expect(parseDisclosures([
      rec("GUERBET", "GUERBET : Point d'étape sur les discussions avec les partenaires financiers.", "2026-11-02T08:00:00+00:00", "https://fr.ftp.opendatasoft.com/a.pdf"),
      rec("KKO INTERNATIONAL SA", "RESULTATS SEMESTRIELS 2026", "2026-11-02T09:00:00+00:00", "https://fr.ftp.opendatasoft.com/b.pdf"),
      rec("BNP PARIBAS ARBITRAGE ISSUANCE BV", "Final terms", "5015-02-04T17:40:00+00:00", "https://fr.ftp.opendatasoft.com/c.pdf"),
      rec("GUERBET", "doublon", "2026-11-02T08:00:00+00:00", "https://fr.ftp.opendatasoft.com/a.pdf"),
    ], now).map((a) => a.title)).toEqual(["GUERBET : Point d'étape sur les discussions avec les partenaires financiers.", "KKO INTERNATIONAL SA : RESULTATS SEMESTRIELS 2026"]);
  });

  it("source déclarée compatible SaaS B2B", () => {
    expect(SOURCE_BY_ID.info_financiere).toMatchObject({ commercialUse: "autorise", retention: "titre_lien" });
  });
});

describe("SEC EDGAR", () => {
  it("correspondance des noms : identique ou début du nom SEC ; nom court exigé identique", async () => {
    const { matchCiks } = await import("@/lib/supplier-intel/edgar");
    const t = [
      { cik_str: 1489393, ticker: "LYB", title: "LyondellBasell Industries N.V." },
      { cik_str: 1751788, ticker: "DOW", title: "Dow Inc." },
      { cik_str: 1306830, ticker: "CE", title: "CELANESE CORP" },
      { cik_str: 9999, ticker: "DOWX", title: "Dow Jones Widgets Inc" },
    ];
    expect([...matchCiks(t, ["LyondellBasell", "Dow Inc", "Celanese Corporation"]).keys()].sort()).toEqual([1306830, 1489393, 1751788].sort());
    expect(matchCiks(t, ["Dow"]).has(9999)).toBe(false);
  });

  it("dépôts récents traduits : 8-K par rubrique, rapports ; le reste écarté", async () => {
    const { parseSubmissions } = await import("@/lib/supplier-intel/edgar");
    const recent = {
      accessionNumber: ["0001-26-000001", "0001-26-000002", "0001-26-000003", "0001-26-000004"],
      filingDate: ["2026-11-01", "2026-10-30", "2026-10-29", "2026-08-01"],
      form: ["8-K", "4", "10-Q", "8-K"],
      primaryDocument: ["a.htm", "b.xml", "c.htm", "d.htm"],
      items: ["2.05,9.01", "", "", "2.02"],
    };
    const out = parseSubmissions(1489393, "LyondellBasell Industries N.V.", recent, "2026-10-19T00:00:00Z");
    expect(out.map((a) => a.title)).toEqual([
      "LyondellBasell Industries N.V. : événement important (8-K) : coûts de sortie ou de restructuration",
      "LyondellBasell Industries N.V. : rapport trimestriel (10-Q)",
    ]);
    expect(out[0].url).toBe("https://www.sec.gov/Archives/edgar/data/1489393/000126000001/a.htm");
    expect(SOURCE_BY_ID.sec_edgar.commercialUse).toBe("autorise");
  });
});

describe("SEC EDGAR : variantes d'écriture", () => {
  it("« Exxon Mobil » retrouve « ExxonMobil Holdings Corp »", async () => {
    const { matchCiks } = await import("@/lib/supplier-intel/edgar");
    expect(matchCiks([{ cik_str: 2115436, ticker: "XOM", title: "ExxonMobil Holdings Corp" }], ["Exxon Mobil Corporation"]).has(2115436)).toBe(true);
  });
});

describe("SEC EDGAR : nom saisi repris dans le titre", () => {
  it("le titre porte aussi le nom du fournisseur pour le rapprochement", async () => {
    const { matchCiks } = await import("@/lib/supplier-intel/edgar");
    const { buildIndex, matchTitle } = await import("@/lib/supplier-intel/match");
    const m = matchCiks([{ cik_str: 2115436, ticker: "XOM", title: "ExxonMobil Holdings Corp" }], ["Exxon Mobil Corporation"]);
    const title = `${m.get(2115436)} : événement important (8-K) : résultats et situation financière`;
    expect(title).toContain("(Exxon Mobil Corporation)");
    const idx = buildIndex([{ id: "x", organization_id: "o", name: "Exxon Mobil Corporation", aliases: [], keywords: [], group_name: null, sector: null, purchase_category: null }]);
    expect(matchTitle(title, idx)[0]).toMatchObject({ supplierId: "x", status: "confirme" });
    expect(matchCiks([{ cik_str: 1, ticker: "LYB", title: "LyondellBasell Industries N.V." }], ["LyondellBasell Industries"]).get(1)).toBe("LyondellBasell Industries N.V.");
  });
});

describe("ajout d'un fournisseur : entités de l'annuaire", () => {
  it("met les sociétés actives et les plus grandes en tête, sans perdre l'ordre de pertinence", async () => {
    const { rankCompanies } = await import("@/lib/suppliers/rank");
    const r = (siren: string, etat: "A" | "C", categorie: string | null) => ({ siren, name: siren, etat, commune: null, categorie, naf: null });
    const ranked = rankCompanies([r("1", "A", "PME"), r("2", "C", "GE"), r("3", "A", null), r("4", "A", "GE"), r("5", "A", "PME"), r("6", "A", "ETI")]);
    expect(ranked.map((x) => x.siren)).toEqual(["4", "6", "1", "5", "3", "2"]);
  });
});

describe("stratégie bouche-trou : GDELT en complément de NewsData.io", async () => {
  const { complementNames, gdeltDays, namesWithoutHits } = await import("@/lib/supplier-intel/search");
  const e = (key: string) => ({ key, name: key, intervalDays: 1 });
  const due = [e("vallourec"), e("legrand"), e("safran")];
  it("juste après un ajout : tous les noms, sur 30 jours (historique)", () => {
    expect(complementNames(due, [], new Set(), true).map((x) => x.key)).toEqual(["vallourec", "legrand", "safran"]);
    expect(gdeltDays(true)).toBe(30);
  });
  it("la nuit : seulement les noms non cherchés ou sans résultat, sur 7 jours, sans doublon", () => {
    expect(complementNames(due, [e("safran")], new Set(["legrand", "safran"]), false).map((x) => x.key)).toEqual(["legrand", "safran"]);
    expect(complementNames(due, [], new Set(), false)).toEqual([]);
    expect(gdeltDays(false)).toBe(7);
  });
  it("une requête groupée peut ne rien ramener sur l'un des noms", () => {
    const titles = ["Un plan de sauvegarde de l'emploi engagé chez Vallourec à Aulnoye-Aymeries", "Vallourec : résultats du trimestre"];
    expect(namesWithoutHits(["vallourec", "legrand"], titles)).toEqual(["legrand"]);
  });
});
