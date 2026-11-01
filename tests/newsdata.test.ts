import { describe, expect, it } from "vitest";
import { MAX_Q, chunkKeywords, parseNewsData } from "@/lib/press/newsdata";
import { GEO, GEO_TERMS, buildQueries } from "@/lib/press/newsapi-ai";

const art = (title: string, extra: Record<string, unknown> = {}) => ({ title, link: `https://exemple.test/${title.length}`, pubDate: "2026-10-30 12:15:00", source_id: "reuters", source_url: "https://www.reuters.com", language: "english", ...extra });

describe("actualité NewsData.io", () => {
  it("recherches découpées sous 100 caractères, expressions entre guillemets", () => {
    const chunks = chunkKeywords(GEO_TERMS);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(MAX_Q);
    expect(chunks.join(" OR ")).toContain('"droits de douane"');
    expect(chunkKeywords(["acier", "copper"])).toEqual(["acier OR copper"]);
  });

  it("articles : date UTC, média, langue ; doublons, bruit et liens invalides écartés", () => {
    const q = buildQueries([]).find((x) => x.id === "matieres:metaux")!;
    const out = parseNewsData({ status: "success", results: [
      art("Copper falls 1.23% as Chile mine strike ends"),
      art("Copper falls 1.23% as Chile mine strike ends", { link: "https://autre.test/copie" }),
      art("Steel stocks rally as analyst rating upgraded"),
      art("Prix de l'acier : les sidérurgistes européens réclament des quotas", { language: "french", source_url: "https://www.lesechos.fr" }),
      art("Sans lien", { link: "ftp://x" }),
    ] }, q);
    expect(out.map((a) => a.material_id)).toEqual(["cuivre", "acier"]);
    expect(out[0]).toMatchObject({ source: "newsdata", domain: "reuters.com", language: "English", seen_at: "2026-10-30T12:15:00.000Z" });
    expect(out[1]).toMatchObject({ domain: "lesechos.fr", language: "French" });
  });

  it("géopolitique rangée dans sa vue ; réponse d'erreur sans articles", () => {
    const geo = buildQueries([]).find((x) => x.id === "geo")!;
    expect(parseNewsData({ status: "success", results: [art("EU agrees new tariffs on Russian fertiliser")] }, geo)[0].material_id).toBe(GEO);
    expect(parseNewsData({ status: "error", results: { message: "Invalid API key" } }, geo)).toEqual([]);
  });
});
