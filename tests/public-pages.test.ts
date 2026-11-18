import { describe, expect, it } from "vitest";
import { MATERIALS } from "@/lib/prices/catalog";
import { THEME_IDS } from "@/lib/radar/themes";
import { THEME_PAGES, materialBySlug, materialSlug, pctLabel, themeBySlug } from "@/lib/public-pages";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";

describe("pages publiques pour les moteurs de recherche", () => {
  it("chaque matière a une adresse lisible, unique, qui renvoie à elle-même", () => {
    const slugs = MATERIALS.map(materialSlug);
    expect(new Set(slugs).size).toBe(MATERIALS.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
    expect(materialBySlug("minerai-fer")?.id).toBe("minerai_fer");
    expect(materialBySlug("inconnue")).toBeNull();
  });
  it("chaque thème de veille a sa page", () => {
    expect(THEME_PAGES.map((t) => t.id).sort()).toEqual([...THEME_IDS].sort());
    expect(themeBySlug("environnement-qhse")?.id).toBe("environnement_qhse");
  });
  it("plan du site complet et application exclue de l'indexation", async () => {
    const sm = await sitemap();
    const urls = sm.map((u) => u.url);
    expect(urls.filter((u) => u.includes("/prix/"))).toHaveLength(MATERIALS.length);
    expect(urls.filter((u) => u.includes("/veille-reglementaire/"))).toHaveLength(THEME_PAGES.length);
    // Dates réelles : aucune date dans le futur, et pas toutes identiques (ce n'est plus la date de compilation).
    for (const u of sm) expect(new Date(u.lastModified!).getTime()).toBeLessThanOrEqual(Date.now());
    expect(new Set(sm.map((u) => String(u.lastModified))).size).toBeGreaterThan(1);
    const r = robots();
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.disallow).toContain("/tableau-de-bord");
    expect(rule.disallow).toContain("/api/");
  });
  it("variation lisible", () => {
    expect(pctLabel(12.34)).toBe("+12,3 %");
    expect(pctLabel(-5)).toBe("-5 %");
    expect(pctLabel(null)).toBe("—");
  });
});
