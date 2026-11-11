import { describe, expect, it } from "vitest";
import { MATERIALS } from "@/lib/prices/catalog";
import { THEME_PAGES } from "@/lib/public-pages";
import { clip, DESCRIPTION_MAX, PAGE_TITLE_MAX, priceTitle, shortMaterial, TITLE_MAX } from "@/lib/seo-text";

describe("titres et descriptions pour Google", () => {
  it("coupe entre deux mots, avec des points de suspension", () => {
    expect(clip("court", 20)).toBe("court");
    const long = clip("Installations classées, déchets, substances chimiques et sécurité des produits", 40);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.endsWith("…")).toBe(true);
    expect(long).not.toMatch(/[ ,]…$/);
  });
  it("le titre d'une page, gabarit compris, reste sous 60 caractères", () => {
    expect(PAGE_TITLE_MAX + " · ShiftScope".length).toBe(TITLE_MAX);
  });
  it("toutes les pages de prix ont un titre et une description à la bonne longueur", () => {
    for (const m of MATERIALS) {
      expect(priceTitle(m.label).length).toBeLessThanOrEqual(PAGE_TITLE_MAX);
      expect(priceTitle(m.label)).not.toMatch(/…$/);
      expect(clip(`${m.label} : dernier relevé, variation sur 3 et 12 mois.`, DESCRIPTION_MAX).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
    expect(shortMaterial("Cuivre (cours LME, € par tonne)")).toBe("Cuivre");
    const titles = MATERIALS.map((m) => priceTitle(m.label));
    expect(new Set(titles).size).toBe(titles.length);
    expect(priceTitle("Blé tendre meunier, Rouen (€/t)")).toBe("Prix Blé tendre meunier, Rouen : évolution");
  });
  it("tous les thèmes réglementaires ont un titre court et une description à la bonne longueur", () => {
    for (const t of THEME_PAGES) {
      expect(clip(t.seoTitle ?? t.title, PAGE_TITLE_MAX).length).toBeLessThanOrEqual(PAGE_TITLE_MAX);
      expect(t.seoTitle ?? t.title).toBe(clip(t.seoTitle ?? t.title, PAGE_TITLE_MAX));
      expect(clip(t.intro, DESCRIPTION_MAX).length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    }
  });
});
