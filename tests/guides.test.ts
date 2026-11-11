import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDES, guideBySlug, guideDate, guidesForTheme } from "@/lib/guides";
import { THEME_PAGES } from "@/lib/public-pages";
import { clip, DESCRIPTION_MAX, PAGE_TITLE_MAX } from "@/lib/seo-text";
import { articleLd, faqLd } from "@/lib/structured-data";

describe("guides pratiques", () => {
  it("chaque guide a un titre et une description à la longueur lue par Google", () => {
    for (const g of GUIDES) {
      expect(g.seoTitle).toBe(clip(g.seoTitle, PAGE_TITLE_MAX));
      expect(g.description).toBe(clip(g.description, DESCRIPTION_MAX));
    }
  });
  it("chaque guide est relié à un thème existant, cite une source officielle et a une FAQ", () => {
    for (const g of GUIDES) {
      expect(THEME_PAGES.some((t) => t.slug === g.themeSlug)).toBe(true);
      expect(g.source.url).toMatch(/^https:\/\/eur-lex\.europa\.eu\/|^https:\/\/www\.legifrance\.gouv\.fr\//);
      expect(g.faq.length).toBeGreaterThanOrEqual(3);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(g.updated)).toBe(true);
    }
    expect(guidesForTheme("environnement-qhse").map((g) => g.slug)).toContain("ppwr-reglement-emballages");
    expect(guideBySlug("inconnu")).toBeNull();
  });
  it("le guide PPWR reprend les valeurs du règlement (UE) 2025/40", () => {
    const text = guideBySlug("ppwr-reglement-emballages")!.faq.map((f) => f.a).join(" ");
    for (const v of ["12 août 2026", "25 ppb", "250 ppb", "50 ppm", "30 %", "10 %", "35 %", "1 000 kg"]) expect(text).toContain(v);
    expect(guideDate("2026-11-11")).toBe("11 novembre 2026");
  });
  it("les guides sont dans le plan du site et décrits pour les moteurs de recherche", () => {
    const urls = sitemap().map((u) => u.url);
    expect(urls.some((u) => u.endsWith("/guides"))).toBe(true);
    for (const g of GUIDES) expect(urls.some((u) => u.endsWith(`/guides/${g.slug}`))).toBe(true);
    const a = articleLd("https://www.shiftscope.fr", { path: "/guides/x", title: "T", description: "D", updated: "2026-11-11" });
    expect(a).toMatchObject({ "@type": "Article", url: "https://www.shiftscope.fr/guides/x", dateModified: "2026-11-11" });
    expect(faqLd(GUIDES[0].faq).mainEntity).toHaveLength(GUIDES[0].faq.length);
  });
});
