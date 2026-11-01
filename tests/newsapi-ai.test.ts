import { describe, expect, it } from "vitest";
import { COMPANY, GEO, buildQueries, parseErArticles } from "@/lib/press/newsapi-ai";

// Forme de réponse documentée par le SDK officiel (articles.results) ; titres réels observés en octobre 2026.
const art = (title: string, extra: Record<string, unknown> = {}) => ({ uri: String(title.length), url: `https://exemple.test/${title.length}`, title, dateTime: "2026-10-28T09:30:00Z", lang: "eng", isDuplicate: false, source: { uri: "reuters.com", title: "Reuters" }, ...extra });

describe("actualité sous licence (NewsAPI.ai)", () => {
  it("requêtes du jour : groupes de matières, géopolitique, entreprises suivies par lots de 15", () => {
    const qs = buildQueries(Array.from({ length: 20 }, (_, i) => `entreprise ${i}`));
    expect(qs.map((q) => q.id)).toEqual(["matieres:plastiques", "matieres:metaux", "matieres:energie", "matieres:papier_bois", "matieres:agricole", "matieres:electronique", "geo", "entreprises:0", "entreprises:1"]);
    expect(qs.find((q) => q.id === "geo")!.keywords).toEqual(expect.arrayContaining(["droits de douane", "Black Sea", "OPEC"]));
    expect(qs.find((q) => q.id === "matieres:agricole")!.keywords).toEqual(expect.arrayContaining(["wheat", "blé"]));
  });

  it("articles rattachés aux matières d'après le titre ; doublons, bruit et liens invalides écartés", () => {
    const q = buildQueries([]).find((x) => x.id === "matieres:metaux")!;
    const out = parseErArticles({ articles: { results: [
      art("Aluminium gives up its war premium, copper stays elevated"),
      art("Aluminium gives up its war premium, copper stays elevated", { url: "https://autre.test/copie" }),
      art("Steel stocks rally as analyst rating upgraded"),
      art("Copper mine strike ends in Chile", { isDuplicate: true }),
      art("Sans lien", { url: "ftp://x" }),
    ] } }, q);
    expect(out.map((a) => a.material_id)).toEqual(["aluminium", "cuivre"]);
    expect(out[0]).toMatchObject({ source: "newsapi_ai", domain: "reuters.com", language: "English", seen_at: "2026-10-28T09:30:00.000Z" });
  });

  it("géopolitique et entreprises : rangées dans leurs vues dédiées", () => {
    const qs = buildQueries(["plastiques du val de loire"]);
    expect(parseErArticles({ articles: { results: [art("EU agrees new tariffs on Russian fertiliser")] } }, qs.find((q) => q.id === "geo")!)[0].material_id).toBe(GEO);
    expect(parseErArticles({ articles: { results: [art("Plastiques du Val de Loire investit à Langeais", { lang: "fra" })] } }, qs.find((q) => q.id === "entreprises:0")!)[0]).toMatchObject({ material_id: COMPANY, language: "French" });
  });
});
