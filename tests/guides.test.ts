import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import { GUIDE_SECTORS, sectorForNaf } from "@/lib/guide-sectors";
import { GUIDES, guideBySlug, guideDate, guidesForTheme, guideText, parseInline, quizVerdict } from "@/lib/guides";
import { THEME_PAGES } from "@/lib/public-pages";
import { MATERIALS } from "@/lib/prices/catalog";
import { clip, DESCRIPTION_MAX, PAGE_TITLE_MAX } from "@/lib/seo-text";
import { articleLd, faqLd } from "@/lib/structured-data";

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

describe("guides pratiques", () => {
  it("chaque guide a un titre et une description à la longueur lue par Google", () => {
    for (const g of GUIDES) {
      expect(g.seoTitle, g.slug).toBe(clip(g.seoTitle, PAGE_TITLE_MAX));
      expect(g.description, g.slug).toBe(clip(g.description, DESCRIPTION_MAX));
    }
  });
  it("chaque guide vise ses recherches dans le titre, la description et le texte", () => {
    for (const g of GUIDES) {
      const main = fold(g.targets[0]);
      expect(fold(g.seoTitle), g.slug).toContain(main);
      expect(fold(g.title), g.slug).toContain(main);
      expect(fold(g.description), g.slug).toContain(main);
      expect(fold(g.intro[0].type === "p" ? g.intro[0].text : ""), g.slug).toContain(main);
      expect(guideText(g).split(/\s+/).length, g.slug).toBeGreaterThan(900);
    }
    expect(fold(guideBySlug("ppwr-reglement-emballages")!.seoTitle)).toContain("reglement ppwr");
  });
  it("chaque guide est relié à un thème, cite des sources officielles et a une FAQ", () => {
    const slugs = new Set<string>();
    for (const g of GUIDES) {
      expect(slugs.has(g.slug)).toBe(false);
      slugs.add(g.slug);
      expect(THEME_PAGES.some((t) => t.slug === g.themeSlug)).toBe(true);
      expect(g.sources.length).toBeGreaterThanOrEqual(2);
      for (const s of g.sources) expect(s.url).toMatch(/^https:\/\//);
      expect(g.faq.length).toBeGreaterThanOrEqual(5);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(g.published) && g.updated >= g.published).toBe(true);
      expect(new Set(g.sections.map((s) => s.id)).size).toBe(g.sections.length);
    }
    expect(guidesForTheme("environnement-qhse").map((g) => g.slug)).toContain("ppwr-reglement-emballages");
    expect(guideBySlug("inconnu")).toBeNull();
  });
  it("les guides reprennent les valeurs des textes officiels relus", () => {
    const t = (slug: string) => guideText(guideBySlug(slug)!);
    for (const v of ["12 août 2026", "25 ppb", "250 ppb", "50 ppm", "30 %", "10 %", "35 %", "1 000 kg"]) expect(t("ppwr-reglement-emballages")).toContain(v);
    for (const v of ["1 tonne", "0,1 %", "45 jours", "annexe XIV", "annexe XVII"]) expect(t("reach-reglement-substances-chimiques")).toContain(v);
    for (const v of ["50 tonnes", "1er janvier 2026", "1er février 2027", "30 septembre"]) expect(t("cbam-mecanisme-ajustement-carbone-frontieres")).toContain(v);
    for (const v of ["30 décembre 2026", "30 juin 2027", "31 décembre 2020", "4 %"]) expect(t("eudr-reglement-deforestation")).toContain(v);
    for (const v of ["20 janvier 2027", "2006/42/CE", "dix ans", "un mois", "article 18", "annexe I, partie A"]) expect(t("reglement-machines-2023-1230")).toContain(v);
    expect(t("reglement-machines-2023-1230")).not.toContain("14 janvier 2027 :");
    for (const v of ["6.1.3", "9.1.2", "15 avril 2026"]) expect(t("veille-reglementaire-iso-14001")).toContain(v);
    expect(t("ppwr-reglement-emballages")).toContain("12 février 2027");
    for (const v of ["2 mois", "3 mois", "4 mois", "18 mois", "6 mois", "L624-9", "L622-13", "lettre recommandée"]) expect(t("fournisseur-redressement-judiciaire")).toContain(v);
    for (const v of ["L112-1", "L112-2", "96,4", "107,9", "1 101,40", "010764962", "coefficient de raccordement"]) expect(t("formule-revision-prix-indice-insee")).toContain(v);
    for (const v of ["1er septembre 2026", "1er septembre 2027", "plateforme agréée", "article 1737", "1788 D", "trois mois", "SIREN du client"]) expect(t("facturation-electronique-pme")).toContain(v);
    for (const v of ["L112-1", "L112-2", "1195", "116,0", "86,6", "103,3", "+15,4 %", "seuil", "plafond"]) expect(t("clause-indexation-prix-modele")).toContain(v);
    for (const v of ["010764962", "107,9", "96,4", "11,7 %", "11 014,00", "010764963"]) expect(t("indice-insee-acier")).toContain(v);
    for (const v of ["8,5 %", "2,5 %", "3 %", "16,6 %", "12 août 2026", "12 février 2027", "1er janvier 2030"]) expect(t("prix-emballages-2027")).toContain(v);
    expect(guideDate("2026-11-11")).toBe("11 novembre 2026");
  });
  it("le texte des guides n'a que du gras et des liens valides", () => {
    expect(parseInline("a **b** [c](/d) e")).toEqual([
      { kind: "text", value: "a " },
      { kind: "bold", value: "b" },
      { kind: "text", value: " " },
      { kind: "link", value: "c", href: "/d" },
      { kind: "text", value: " e" },
    ]);
    const known = new Set([...GUIDES.map((g) => `/guides/${g.slug}`), "/logiciel-veille-reglementaire", "/veille-reglementaire", ...THEME_PAGES.map((x) => `/veille-reglementaire/${x.slug}`), "/prix", "/outils/revision-prix", "/rapport-gratuit", ...MATERIALS.map((m) => `/prix/${m.id}`), ...MATERIALS.map((m) => `/prix/${m.id.replace(/_/g, "-")}`)]);
    for (const g of GUIDES) {
      for (const p of parseInline(guideText(g)).filter((x) => x.kind === "link")) {
        const href = (p as { href: string }).href;
        expect(href.startsWith("https://") || known.has(href), `${g.slug} ${href}`).toBe(true);
      }
      expect(((guideText(g).match(/\*\*/g) ?? []).length) % 2, `${g.slug} : gras non refermé`).toBe(0);
    }
  });
  it("chaque guide a son encadré « L'essentiel » et un test « Suis-je concerné ? » cohérent", () => {
    for (const g of GUIDES) {
      for (const v of Object.values(g.essentiel)) expect(v.length, g.slug).toBeGreaterThan(30);
      expect(g.quiz.questions.length, g.slug).toBeGreaterThanOrEqual(2);
      for (const q of g.quiz.questions) expect(q.endsWith("?"), `${g.slug} ${q}`).toBe(true);
      if (g.quiz.rule === "all") expect(g.quiz.partial, g.slug).toBeTruthy();
    }
    const any = { questions: ["a ?", "b ?"], rule: "any" as const, yes: "y", no: "n" };
    expect(quizVerdict(any, [false, true])).toBe("yes");
    expect(quizVerdict(any, [false, false])).toBe("no");
    const all = { ...any, rule: "all" as const, partial: "p" };
    expect(quizVerdict(all, [true, true])).toBe("yes");
    expect(quizVerdict(all, [true, false])).toBe("partial");
    expect(quizVerdict(all, [false, false])).toBe("no");
  });
  it("chaque métier renvoie vers des guides existants et se retrouve par son code NAF", () => {
    const slugs = new Set(GUIDES.map((g) => g.slug));
    const ids = new Set<string>();
    const nafs = new Set<string>();
    for (const s of GUIDE_SECTORS) {
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
      for (const n of s.naf) {
        expect(nafs.has(n), `NAF ${n} dans deux métiers`).toBe(false);
        nafs.add(n);
      }
      for (const x of s.guides) expect(slugs.has(x.slug), `${s.id} ${x.slug}`).toBe(true);
    }
    expect(sectorForNaf("25.62A")?.id).toBe("mecanique-usinage");
    expect(sectorForNaf("2221Z")?.id).toBe("plasturgie-caoutchouc");
    expect(sectorForNaf("47.11F")).toBeNull();
  });
  it("les guides et la page produit sont dans le plan du site et décrits pour les moteurs de recherche", async () => {
    const sm = await sitemap();
    const urls = sm.map((u) => u.url);
    for (const p of ["/guides", "/logiciel-veille-reglementaire", ...GUIDES.map((g) => `/guides/${g.slug}`)]) expect(urls.some((u) => u.endsWith(p)), p).toBe(true);
    const a = articleLd("https://www.shiftscope.fr", { path: "/guides/x", title: "T", description: "D", published: "2026-11-11", updated: "2026-11-12" });
    expect(a).toMatchObject({ "@type": "Article", url: "https://www.shiftscope.fr/guides/x", datePublished: "2026-11-11", dateModified: "2026-11-12" });
    expect(faqLd(GUIDES[0].faq).mainEntity).toHaveLength(GUIDES[0].faq.length);
  });
});
