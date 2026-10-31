import { describe, expect, it } from "vitest";
import { MAX_QUERY_LENGTH, PRESS_GROUPS, PRESS_TERMS, gdeltQuery, parseGdelt, parseRecyclageFeed, relevantTitle } from "@/lib/press/sources";

// Titres réels renvoyés par GDELT (octobre 2026).
const art = (title: string, extra: Record<string, unknown> = {}) => ({ url: `https://exemple.test/${title.length}`, title, seendate: "20261024T101500Z", domain: "exemple.test", language: "English", ...extra });

describe("actualité des matières (presse, non vérifiée)", () => {
  it("requêtes groupées et courtes (GDELT rejette les requêtes trop longues), français et anglais seulement", () => {
    for (const g of PRESS_GROUPS) {
      const q = gdeltQuery(g.id)!;
      expect(q.length, g.id).toBeLessThanOrEqual(MAX_QUERY_LENGTH);
      expect(q).toContain("(sourcelang:english OR sourcelang:french)");
      for (const m of g.materials) expect(PRESS_TERMS[m], `${g.id} → ${m}`).toBeDefined();
    }
    expect(gdeltQuery("plastiques")).toContain("PVC OR polyethylene");
    expect(gdeltQuery("inconnue")).toBeNull();
  });

  it("garde les titres qui citent la matière, écarte les contenus financiers et les autres langues", () => {
    const out = parseGdelt(["acier"], {
      articles: [
        art("Japan JFE Steel to build huge blast furnace in India with JSW Steel"),
        art("JSW Steel flags domestic raw material bottlenecks as India eyes 600 mt capacity", { url: "https://exemple.test/b" }),
        art("Cliffs (CLF) Q3 2026 Earnings Call Transcript", { url: "https://exemple.test/c" }),
        art("Steel stocks rally as analyst rating upgraded", { url: "https://exemple.test/d" }),
        art("الإمارات للألمنيوم تستعيد 50 % من العمليات", { language: "Arabic", url: "https://exemple.test/e" }),
        art("Japan JFE Steel to build huge blast furnace in India with JSW Steel", { url: "https://autre.test/copie" }),
      ],
    });
    expect(out.map((a) => a.title.slice(0, 18))).toEqual(["Japan JFE Steel to", "JSW Steel flags do"]);
    expect(out[0]).toMatchObject({ material_id: "acier", source: "gdelt", seen_at: "2026-10-24T10:15:00Z" });
  });

  it("bruit constaté sur la collecte réelle : chroniques boursières, consommation, médias hors zone", () => {
    const out = parseGdelt(["acier", "brent", "cuivre"], {
      articles: [
        art("Sensex falls 134 points, Nifty slips below 22,600 amid crude oil prices", { sourcecountry: "India" }),
        art("FPIs withdraw Rs 48,056 cr from equities in Oct so far amid elevated crude oil prices", { sourcecountry: "United States", url: "https://exemple.test/f" }),
        art("4 Snap-on toolbox rivals that give you pro-grade steel for less", { sourcecountry: "United States", url: "https://exemple.test/g" }),
        art("Copper falls 1.23 % as Chile mine strike ends", { sourcecountry: "Brazil", url: "https://exemple.test/h" }),
      ],
    });
    expect(out.map((a) => a.material_id)).toEqual(["cuivre"]);
  });

  it("un article est réparti entre les matières du groupe d'après son titre", () => {
    const out = parseGdelt(["aluminium", "cuivre", "acier"], { articles: [art("Aluminium gives up its war premium, copper stays elevated")] });
    expect(out.map((a) => a.material_id)).toEqual(["aluminium", "cuivre"]);
  });

  it("PE : un article sur le PET n'est pas rattaché au polyéthylène", () => {
    expect(relevantTitle("pe", "Polyethylene terephthalate prices fall in Asia")).toBe(false);
    expect(relevantTitle("pe", "LyondellBasell profit jumps as polyethylene prices rebound")).toBe(true);
  });

  it("flux Recyclage Récupération : titre, lien et date, rattachés aux matières citées", () => {
    const xml = `<rss><channel><title>Recyclage Récupération</title>
      <item><title><![CDATA[Le prix du PET recyclé repart à la hausse]]></title><link>https://www.recyclage-recuperation.fr/article/1</link><pubDate>Fri, 30 Oct 2026 13:41:20 +0000</pubDate></item>
      <item><title>Assemblée générale de la fédération</title><link>https://www.recyclage-recuperation.fr/article/2</link><pubDate>Fri, 30 Oct 2026 10:00:00 +0000</pubDate></item>
    </channel></rss>`;
    const out = parseRecyclageFeed(xml);
    expect(out.map((a) => a.material_id)).toEqual(["pet"]);
    expect(out[0]).toMatchObject({ url: "https://www.recyclage-recuperation.fr/article/1", source: "recyclage_recuperation", seen_at: "2026-10-30T13:41:20.000Z" });
  });
});
