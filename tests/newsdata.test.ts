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

  it("bruit constaté sur la première requête réelle : produits financiers, consommation, presse locale hors zone", () => {
    const q = buildQueries([]).find((x) => x.id === "matieres:agricole")!;
    const out = parseNewsData({ status: "success", results: [
      art("Teucrium Wheat Fund (NYSEARCA:WEAT) Stock Price Up 0.2% – Still a Buy?", { country: ["united states of america"] }),
      art("6 Store-Bought Wheat Breads To Buy And 5 To Skip", { country: ["united states of america"] }),
      art("Faisalabad Division Targets Wheat Sowing on More Than 1.86 Million Acres", { country: ["pakistan"] }),
      art("Amid price rise, Indian govt doubles weekly wheat auction quantity", { country: ["india"] }),
      art("Le prix du blé recule à Rouen avant les semis", { country: ["france"], language: "french" }),
    ] }, q);
    expect(out.map((a) => a.title.slice(0, 20))).toEqual(["Le prix du blé recul"]);
  });

  it("matières : contexte de marché exigé dans le titre (titres réels de la collecte du 01/11/2026)", () => {
    const qs = buildQueries([]);
    const run = (id: string, titles: string[]) => parseNewsData({ status: "success", results: titles.map((t, i) => art(t, { link: `https://exemple.test/${id}/${i}` })) }, qs.find((x) => x.id === id)!).map((a) => a.title.slice(0, 25));
    expect(run("matieres:plastiques", ["Love Island star Gabby almost bursts out of plunging PVC top", "Waterproof PVC Card Holder Sleeve 10-Pack for $1 + free shipping", "PVC prices fall as Asian exporters cut offers"])).toEqual(["PVC prices fall as Asian "]);
    expect(run("matieres:metaux", ["Sharks show their steel with win over Munster", "Iron Ore Miners Slide as Vale Rebounds", "Russia extends steel export quotas"])).toEqual(["Russia extends steel expo"]);
    expect(run("matieres:agricole", ["The world revealed through coffee", "Coffee prices surge on Brazil frost"])).toEqual(["Coffee prices surge on Br"]);
  });

  it("une requête par matière, dans la limite des 200 crédits quotidiens de l'offre gratuite", () => {
    const qs = buildQueries(Array.from({ length: 50 }, (_, i) => `entreprise numero ${i}`), true);
    const credits = qs.reduce((n, q) => n + chunkKeywords(q.keywords).length, 0);
    expect(qs.find((q) => q.id === "matiere:pvc")!.keywords).toContain("PVC");
    expect(credits).toBeLessThan(120);
  });

  it("géopolitique rangée dans sa vue ; réponse d'erreur sans articles", () => {
    const geo = buildQueries([]).find((x) => x.id === "geo")!;
    expect(parseNewsData({ status: "success", results: [art("EU agrees new tariffs on Russian fertiliser")] }, geo)[0].material_id).toBe(GEO);
    expect(parseNewsData({ status: "error", results: { message: "Invalid API key" } }, geo)).toEqual([]);
  });
});
