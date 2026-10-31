import { describe, expect, it } from "vitest";
import { impactOf } from "@/components/impact-pair";

describe("impact pour l'entreprise, distinct de la gravité du texte", () => {
  it("texte grave sans lien avec l'entreprise : pas de score présenté comme un impact", () => {
    expect(impactOf({ score: 24, level: "faible", status: "automatique", match_level: "non_etablie" })).toEqual({ value: "Aucun lien établi", detail: "score plafonné à 24/100", tone: "gray" });
  });

  it("texte peu grave mais qui vous vise directement", () => {
    expect(impactOf({ score: 51, level: "eleve", status: "automatique", match_level: "exacte" })).toMatchObject({ value: "Élevé · 51/100", detail: "lien exact", tone: "amber" });
  });

  it("analyse absente, insuffisante ou écartée", () => {
    expect(impactOf(null).value).toBe("Non analysé");
    expect(impactOf({ score: null, level: null, status: "insuffisante", match_level: "non_etablie" }).value).toBe("Insuffisant");
    expect(impactOf({ score: 80, level: "critique", status: "ecartee", match_level: "forte" }).value).toBe("Écarté");
  });
});
