import { describe, expect, it } from "vitest";
import { articleLabel, diffArticle, extractArticleRefs, failureOutcome, hasChanges, LegifranceUnavailable, modifiedBy, normalizeArticle, orderPending, TextTooLong } from "@/lib/radar/changes";

const CODES = ["code de la défense", "code du travail", "code de l'environnement", "code général des impôts"];

describe("ce qui change : articles cités", () => {
  it("reconnaît un article, plusieurs articles et « du même code »", () => {
    expect(extractArticleRefs("Au a du 1° de article D. 1336-47 du code de la défense , le taux est remplacé.", CODES)).toEqual([{ num: "D1336-47", code: "code de la défense" }]);
    expect(extractArticleRefs("Les articles R. 411-6-2 et D. 12 du code de l'environnement sont modifiés.", CODES).map((r) => r.num)).toEqual(["R411-6-2", "D12"]);
    expect(extractArticleRefs("article L. 1 du code du travail est modifié. article R. 2 du même code est abrogé.", CODES).map((r) => `${r.num} ${r.code}`)).toEqual(["L1 code du travail", "R2 code du travail"]);
  });
  it("ignore un code inconnu et les doublons, et limite le nombre d'articles", () => {
    expect(extractArticleRefs("article L. 1 du code imaginaire.", CODES)).toEqual([]);
    expect(extractArticleRefs("article L. 1 du code du travail. article L. 1 du code du travail.", CODES)).toHaveLength(1);
    expect(extractArticleRefs("articles L. 1, L. 2, L. 3 et L. 4 du code du travail", CODES, 2)).toHaveLength(2);
  });
  it("numéro lisible", () => expect(articleLabel("D1336-47")).toBe("D. 1336-47"));
});

describe("ce qui change : comparaison", () => {
  const n = normalizeArticle;
  it("une vraie modification ressort, avec son contexte", () => {
    const parts = diffArticle(n("a) Pour la France métropolitaine à 29,5 % ; b) En Guadeloupe"), n("a) Pour la France métropolitaine à 27 % ; b) En Guadeloupe"))!;
    expect(parts.filter((p) => p.kind === "del").map((p) => p.text)).toEqual(["29,5"]);
    expect(parts.filter((p) => p.kind === "add").map((p) => p.text)).toEqual(["27"]);
  });
  it("ignore la mise en forme : ponctuation, espaces, balises", () => {
    expect(diffArticle(n("I.-La contribution prévue à l'article L. 136-1 , est due"), n("<p>I. - La contribution prévue à l'article L. 136-1, est due</p>"))).toBeNull();
  });
  it("réduit le texte commun loin des changements", () => {
    const long = Array.from({ length: 80 }, (_, i) => `mot${i}`).join(" ");
    const parts = diffArticle(`${long} ancien fin`, `${long} nouveau fin`)!;
    expect(parts[0].text.startsWith("[…]")).toBe(true);
    expect(parts.map((p) => p.text).join(" ").length).toBeLessThan(long.length);
  });
  it("article trop long : pas de comparaison", () => {
    const big = Array.from({ length: 3100 }, (_, i) => `m${i}`).join(" ");
    expect(diffArticle(big, `${big} x`)).toBeNull();
  });
});

describe("ce qui change : attribution au bon texte", () => {
  const links = [{ textCid: "JORFTEXT000000648213", linkType: "CODIFICATION" }, { textCid: "JORFTEXT000055020229", linkType: "MODIFIE" }];
  it("seul le texte qui a modifié cette version est reconnu", () => {
    expect(modifiedBy(links, "JORFTEXT000055020229")).toBe(true);
    expect(modifiedBy(links, "JORFTEXT000000648213")).toBe(false);
    expect(modifiedBy(links, "JORFTEXT999")).toBe(false);
    expect(modifiedBy(null, "x")).toBe(false);
  });
});

describe("ce qui change : calcul à l'avance", () => {
  const t = (id: string, date: string, ref = "JORFTEXT000000000001") => ({ id, external_reference: ref, published_at: date });
  it("textes importants d'abord, puis les plus récents ; déjà comparés et autres références écartés", () => {
    const list = [t("a", "2026-11-01"), t("b", "2026-11-03"), t("c", "2026-10-01"), t("d", "2026-11-04"), t("e", "2026-11-04", "LEGITEXT1")];
    expect(orderPending(list, new Set(["d"]), new Set(["c"])).map((x) => x.id)).toEqual(["c", "b", "a"]);
  });
  it("une comparaison vide ne donne pas de pastille", () => {
    expect(hasChanges([])).toBe(false);
    expect(hasChanges(null)).toBe(false);
    expect(hasChanges([{ num: "L1" }])).toBe(true);
  });
});

describe("ce qui change : suite donnée à un échec", () => {
  it("un texte trop long est mis de côté pour de bon", () => expect(failureOutcome(new TextTooLong("x"))).toBe("store_empty"));
  it("une indisponibilité de Légifrance compte pour l'arrêt du passage", () => expect(failureOutcome(new LegifranceUnavailable("x"))).toBe("stop_count"));
  it("un texte introuvable est réessayé plus tard, sans bloquer les autres", () => expect(failureOutcome(new Error("introuvable"))).toBe("skip"));
});
