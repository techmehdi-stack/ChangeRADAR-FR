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
