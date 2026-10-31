import { describe, expect, it } from "vitest";
import { GENERAL, MAX_QUERY_LENGTH, OFFICIAL_FEEDS, PRESS_GROUPS, PRESS_TERMS, gdeltQuery, parseFeed, parseGdelt, relevantTitle } from "@/lib/press/sources";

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

  it("flux officiels : un élément général par communiqué, plus un par matière citée ; dates américaines (EST)", () => {
    const xml = `<rss><channel><title>Today in Energy</title>
      <item><title><![CDATA[U.S. natural gas storage ends injection season above average]]></title><link>https://www.eia.gov/todayinenergy/detail.php?id=1</link><pubDate>Fri, 30 Oct 2026  09:00:00 EST</pubDate></item>
      <item><title>EIA logo</title><link>https://www.eia.gov/</link></item>
    </channel></rss>`;
    const eia = OFFICIAL_FEEDS.find((f) => f.source === "eia")!;
    const out = parseFeed(xml, eia);
    expect(out.map((a) => a.material_id)).toEqual([GENERAL, "gaz_naturel"]);
    expect(out[0]).toMatchObject({ source: "eia", domain: "eia.gov", seen_at: "2026-10-30T14:00:00.000Z" });
  });

  it("Commission européenne : seulement les communiqués utiles à une PME industrielle (titres réels)", () => {
    const ec = OFFICIAL_FEEDS.find((f) => f.source === "commission_ue")!;
    const item = (t: string, i: number) => `<item><title>${t}</title><link>https://ec.europa.eu/commission/presscorner/detail/fr/ip_${i}</link><pubDate>Fri, 30 Oct 2026 10:00:00 GMT</pubDate></item>`;
    const xml = `<rss><channel>${[
      "EU-Canada Summit 2026: Leaders mark a historic moment in bilateral relations",
      "L'UE et le Canada intensifient leur coopération dans le domaine des contre-mesures médicales",
      "La Commission approuve un régime d'aides d'État de 2 milliards d'euros pour la décarbonation de l'industrie",
    ].map(item).join("")}</channel></rss>`;
    expect(parseFeed(xml, ec).map((a) => a.title.slice(0, 30))).toEqual(["La Commission approuve un régi"]);
  });

  it("sources autorisées seulement (Recyclage Récupération et l'AFP écartés)", () => {
    expect(OFFICIAL_FEEDS.map((f) => f.source)).toEqual(["commission_ue", "eia"]);
  });
});
