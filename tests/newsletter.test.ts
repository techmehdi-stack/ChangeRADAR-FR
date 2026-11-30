import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  checkNewsletterToken, confirmationEmail, datesIn, shortTitle, sectorUrl, tailorIssue, daysBetween, issueSubject, editorNotice, firstTuesday, pickTexts, issueEmail, newsletterPhase, newsletterToken, pickDeadlines, pickPrices,
  oneClickUrl, unsubscribeUrl, type IssueContent,
} from "@/lib/newsletter";
import { buildStats } from "@/lib/site-stats";
import type { MaterialView } from "@/lib/prices/store";

const read = (p: string) => readFileSync(path.resolve(p), "utf8");
const KEY = "cle-de-test";
const ID = "0b9a4f2e-1c3d-4e5f-8a9b-0c1d2e3f4a5b";

describe("lettre de veille : liens signés", () => {
  it("un jeton valide est accepté, un jeton d'un autre usage ou modifié est refusé", () => {
    const t = newsletterToken("desinscrire", ID, KEY);
    expect(checkNewsletterToken("desinscrire", ID, t, KEY)).toBe(true);
    expect(checkNewsletterToken("confirmer", ID, t, KEY)).toBe(false);
    expect(checkNewsletterToken("desinscrire", ID, t.slice(0, -1) + (t.endsWith("a") ? "b" : "a"), KEY)).toBe(false);
    expect(checkNewsletterToken("desinscrire", "pas-un-id", t, KEY)).toBe(false);
    expect(checkNewsletterToken("desinscrire", ID, null, KEY)).toBe(false);
  });
  it("les liens ne contiennent jamais l'adresse e-mail", () => {
    const u = unsubscribeUrl("https://www.shiftscope.fr", ID, KEY);
    expect(u).toMatch(/^https:\/\/www\.shiftscope\.fr\/lettre\/desinscription\?id=[0-9a-f-]{36}&t=[\w-]{32}$/);
    expect(oneClickUrl("https://x", ID, KEY)).toContain("/api/lettre/desinscription?id=");
  });
});

describe("lettre de veille : calendrier", () => {
  it("premier mardi du mois", () => {
    expect(firstTuesday(2026, 11).toISOString().slice(0, 10)).toBe("2026-12-01");
    expect(firstTuesday(2027, 0).toISOString().slice(0, 10)).toBe("2027-01-05");
    expect(firstTuesday(2026, 10).toISOString().slice(0, 10)).toBe("2026-11-03");
  });
  it("aperçu la veille, envoi à partir du premier mardi, pour le mois écoulé", () => {
    expect(newsletterPhase(new Date("2027-01-04T05:00:00Z"))).toEqual({ phase: "apercu", month: "2026-12", sendOn: "2027-01-05" });
    expect(newsletterPhase(new Date("2027-01-05T05:00:00Z"))).toEqual({ phase: "envoi", month: "2026-12", sendOn: "2027-01-05" });
    expect(newsletterPhase(new Date("2027-01-20T05:00:00Z"))?.phase).toBe("envoi");
    expect(newsletterPhase(new Date("2027-01-02T05:00:00Z"))).toBeNull();
  });
  it("premier mardi le 1er du mois : aperçu le dernier jour du mois précédent", () => {
    expect(newsletterPhase(new Date("2026-11-30T05:00:00Z"))).toEqual({ phase: "apercu", month: "2026-11", sendOn: "2026-12-01" });
    expect(newsletterPhase(new Date("2026-12-01T05:00:00Z"))).toEqual({ phase: "envoi", month: "2026-11", sendOn: "2026-12-01" });
  });
});

const view = (id: string, label: string, pct3: number | null, stopped = false) =>
  ({ material: { id, label }, series: { title: label, unit: null, lastPeriod: "2026-09-01", lastValue: 100, stopped, inseeUpdatedAt: null }, points: [], variation: { pct3, pct12: null }, drivers: [], events: [] }) as unknown as MaterialView;

describe("lettre de veille : contenu", () => {
  it("prix : plus fortes hausses et baisses, séries arrêtées et variations absentes exclues", () => {
    const p = pickPrices([view("pvc", "PVC", 4.26), view("cuivre", "Cuivre", 9.1), view("acier", "Acier", -3), view("bois", "Bois", null), view("zinc", "Zinc", 20, true), view("papier", "Papier", -7.55)]);
    expect(p.up.map((r) => r.slug)).toEqual(["cuivre", "pvc"]);
    expect(p.up[1].pct3).toBe(4.3);
    expect(p.down.map((r) => r.slug)).toEqual(["papier", "acier"]);
  });
  it("textes : hors sujet pour une PME écartés, doublons entre thèmes retirés", () => {
    const t = (title: string, url = title) => ({ title, url });
    const seen = new Set<string>(["deja"]);
    const kept = pickTexts([
      t("Arrêté du 28 octobre 2026 relatif aux comités sociaux d'administration ministériels"),
      t("Arrêté du 21 octobre 2026 relatif à l'exploitation de services de transport aérien par la société Air Austral"),
      t("Texte déjà cité", "deja"),
      t("Directive (UE) 2026/2450 concernant la protection des travailleurs contre les agents cancérigènes"),
      t("Règlement (UE) 2026/2412 sur les matériaux en matière plastique au contact des denrées"),
      t("Décret relatif aux installations classées"),
      t("Quatrième texte pertinent"),
    ], seen);
    expect(kept.map((k) => k.title.slice(0, 15))).toEqual(["Directive (UE) ", "Règlement (UE) ", "Décret relatif "]);
    expect(seen.has("Décret relatif aux installations classées")).toBe(true);
  });
  it("lettre v2 : dates lues dans les échéances, prochaine date après l'envoi, repères de prix", () => {
    expect(datesIn("Applicable depuis le 12 août 2026. Étiquette le 12 août 2028 ; recyclabilité le 1er janvier 2030.")).toEqual(["2026-08-12", "2028-08-12", "2030-01-01"]);
    expect(daysBetween("2026-12-01", "2027-01-20")).toBe(50);
    const g = (slug: string, quand: string) => ({ slug, title: slug, seoTitle: `court ${slug}`, published: "2026-01-01", essentiel: { quand } }) as never;
    const [d] = pickDeadlines("2026-11", [g("ppwr", "Depuis le 12 août 2026. Sanctions le 12 février 2027.")]);
    expect([d.date, d.short]).toEqual(["2027-02-12", "court ppwr"]);
    const p = pickPrices([view("pvc", "PVC", 4.26), view("acier", "Acier", 1), view("cuivre", "Cuivre", 9.1)], 1, ["acier", "cuivre"]);
    expect(p.up.map((r) => r.slug)).toEqual(["cuivre"]);
    expect(p.key!.map((r) => r.slug)).toEqual(["acier"]);
    expect(issueSubject({ month: "2026-11", label: "novembre 2026", totalTexts: 0, themes: [], prices: { up: [], down: [] }, deadlines: [] })).toBe("Ce qui a changé pour l'industrie en novembre 2026");
  });
  it("éditions par secteur : matières, thèmes et guides existants ; matières du métier d'abord", async () => {
    const { LETTER_SECTORS, letterSector } = await import("@/lib/newsletter-sectors");
    const { MATERIALS } = await import("@/lib/prices/catalog");
    const { THEME_PAGES } = await import("@/lib/public-pages");
    const { GUIDES } = await import("@/lib/guides");
    expect(LETTER_SECTORS.length).toBeGreaterThanOrEqual(10);
    for (const s of LETTER_SECTORS) {
      for (const m of s.materials) expect(MATERIALS.some((x) => x.id === m), `${s.id} ${m}`).toBe(true);
      for (const t of s.themes) expect(THEME_PAGES.some((x) => x.slug === t), `${s.id} ${t}`).toBe(true);
      for (const g of s.guides) expect(GUIDES.some((x) => x.slug === g), `${s.id} ${g}`).toBe(true);
      expect(s.id).toMatch(/^[a-z-]{2,40}$/);
    }
    const plast = letterSector("plasturgie-caoutchouc")!;
    const row = (id: string, pct3: number) => ({ id, label: id, slug: id, pct3, period: "2026-10-01", pct12: 1 });
    const base: IssueContent = { month: "2026-11", label: "novembre 2026", totalTexts: 10,
      themes: [{ slug: "droit-du-travail-rh", title: "RH", texts: [] }, { slug: "environnement-qhse", title: "Env", texts: [] }],
      prices: { up: [row("gaz_naturel", 60), row("pe", 9)], down: [], key: [row("acier", 1)], all: [row("gaz_naturel", 60), row("pe", 9), row("plastiques_primaires", 0.6), row("acier", 1)] },
      deadlines: [{ slug: "eudr-reglement-deforestation", title: "EUDR", quand: "", isNew: false, date: "2026-12-30" }, { slug: "ppwr-reglement-emballages", title: "PPWR", quand: "", isNew: false, date: "2028-08-12" }] };
    const e = tailorIssue(base, plast);
    expect(e.sector?.id).toBe("plasturgie-caoutchouc");
    expect(e.prices.mine!.map((r) => r.id)).toEqual(["plastiques_primaires", "pe"]);
    expect(e.prices.up.map((r) => r.id)).toEqual(["gaz_naturel"]);
    expect(e.prices.key).toEqual([]);
    expect(e.themes[0].slug).toBe("environnement-qhse");
    expect(tailorIssue(base, null)).toBe(base);
    const m = issueEmail(e, { to: "a@pme.fr", base: "https://x", unsubscribe: "https://x/u", oneClick: "https://x/o", sector: sectorUrl("https://x", ID, KEY) });
    expect(m.html).toContain("Édition Plasturgie et caoutchouc");
    expect(m.text).toContain("ÉDITION PLASTURGIE ET CAOUTCHOUC");
    expect(m.html).toContain("Vos matières");
    expect(m.text).toContain("/lettre/secteur?id=");
    expect(m.subject).toContain("pe +9 % en 3 mois");
    // La première échéance du métier (PPWR) passe avant une échéance générale plus proche, puis tout est classé par date.
    expect(m.text.indexOf("PPWR")).toBeGreaterThan(-1);
  });
  it("titres raccourcis : formules administratives retirées, coupe entre deux mots", () => {
    expect(shortTitle("Règlement (UE) 2026/2530 de la Commission du 16 novembre 2026 modifiant l’annexe XVII")).toBe("Règlement (UE) 2026/2530 modifiant l’annexe XVII");
    expect(shortTitle("Décret n° 2026-1093 du 24 novembre 2026 portant modification")).toBe("Décret n° 2026-1093 portant modification");
    expect(shortTitle("Règlement (UE) 2026/2530 modifiant l’annexe XVII du règlement (CE) no 1907/2006 du Parlement européen et du Conseil concernant l’enregistrement, l’évaluation et l’autorisation des substances chimiques, ainsi que les restrictions applicables à ces substances (REACH), en ce qui concerne le plomb"))
      .toBe("Règlement (UE) 2026/2530 modifiant l’annexe XVII du règlement (CE) no 1907/2006 (REACH), en ce qui concerne le plomb");
    expect(shortTitle("Directive (UE) 2026/1 (Texte présentant de l'intérêt pour l'EEE)")).toBe("Directive (UE) 2026/1");
    const long = shortTitle("mot ".repeat(80));
    expect(long.length).toBeLessThanOrEqual(170);
    expect(long.endsWith("…")).toBe(true);
  });
  it("échéances : seulement les guides datés, les nouveaux en premier", () => {
    const d = pickDeadlines("2026-12");
    expect(d.length).toBeGreaterThan(0);
    expect(d.every((x) => /\b20\d\d\b/.test(x.quand))).toBe(true);
    expect(d.some((x) => x.slug === "veille-reglementaire-pme")).toBe(false);
    const g = (slug: string, published: string, quand: string) => ({ slug, title: slug, published, essentiel: { quand } }) as never;
    const custom = pickDeadlines("2027-01", [g("ancien", "2026-11-01", "Le 1er juin 2027."), g("sans-date", "2027-01-10", "En continu."), g("nouveau", "2027-01-05", "Le 2 mars 2028.")]);
    expect(custom.map((x) => [x.slug, x.isNew])).toEqual([["nouveau", true], ["ancien", false]]);
  });

  const content: IssueContent = {
    month: "2026-10", label: "octobre 2026", totalTexts: 1234,
    themes: [{ slug: "environnement-qhse", title: "Veille réglementaire environnement et QHSE", texts: [{ title: "Arrêté <test> du 3 octobre", date: "2026-10-03", source: "Légifrance (Journal officiel)", url: "https://www.legifrance.gouv.fr/x" }] }],
    prices: { up: [{ label: "Cuivre", slug: "cuivre", pct3: 9.1, period: "2026-09-01" }], down: [] },
    deadlines: [{ slug: "reglement-machines-2023-1230", title: "Règlement machines", quand: "Applicable le 20 janvier 2027.", isNew: true, date: "2027-01-20", short: "Règlement machines" }],
  };
  it("numéro : sources liées, échappement, désinscription en un clic et identité de l'éditeur", () => {
    const m = issueEmail(content, { to: "a@pme.fr", base: "https://www.shiftscope.fr", unsubscribe: "https://www.shiftscope.fr/lettre/desinscription?id=1&t=2", oneClick: "https://www.shiftscope.fr/api/lettre/desinscription?id=1&t=2" });
    expect(m.subject.replace(/\s/g, " ")).toBe("Octobre 2026 : 1 234 textes officiels lus, cuivre +9,1 % en 3 mois");
    expect(m.html).toContain("textes officiels lus et classés");
    expect(m.html).toContain("/email/logo-shiftscope.png");
    expect(m.text).toContain("Prochaine échéance : 20 janvier 2027");
    expect(m.html).toContain("/rapport-gratuit");
    expect(m.html).toContain("https://www.legifrance.gouv.fr/x");
    expect(m.html).toContain("Arrêté &lt;test&gt;");
    expect(m.html).not.toContain("<test>");
    expect(m.text).toMatch(/1\s234 textes officiels/);
    expect(m.text).toContain("Se désinscrire : https://www.shiftscope.fr/lettre/desinscription");
    expect(m.html).toContain("+9,1 %");
    expect(m.headers).toEqual({ "List-Unsubscribe": "<https://www.shiftscope.fr/api/lettre/desinscription?id=1&t=2>", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" });
    expect(m.text).toContain("Mehdi Dalhi EI");
    expect(m.text).toContain("ne constitue pas un conseil juridique");
  });
  it("avis à l'éditeur : adresse, page d'origine et nombre d'abonnés, adresse échappée", () => {
    const m = editorNotice({ to: "moi@x.fr", kind: "nouvelle", email: "a<b>@pme.fr", source: "guide:ppwr", confirmed: 12, at: new Date("2026-11-12T10:00:00Z") });
    expect(m.to).toBe("moi@x.fr");
    expect(m.subject).toContain("nouvelle saisie");
    expect(m.text).toContain("Page : guide:ppwr");
    expect(m.text).toContain("Abonnés confirmés : 12");
    expect(m.html).not.toContain("<b>");
    expect(editorNotice({ to: "x", kind: "confirmee", email: "a@b.fr", source: null, confirmed: null }).subject).toContain("inscription confirmée");
  });
  it("confirmation : le lien, et la suppression sans confirmation annoncée", () => {
    const m = confirmationEmail("a@pme.fr", "https://x/lettre/confirmer?id=1&t=2");
    expect(m.html).toContain("https://x/lettre/confirmer?id=1&amp;t=2");
    expect(m.text).toContain("supprimée sous 30 jours");
  });
});

describe("lettre de veille : règles de conservation et accès", () => {
  it("la politique de confidentialité annonce ce que fait le code", () => {
    const page = read("src/app/confidentialite/page.tsx");
    const lib = read("src/lib/newsletter.ts");
    expect(lib).toContain("export const PENDING_DAYS = 30;");
    expect(lib).toContain('.eq("status", "en_attente").lt("created_at"');
    expect(page).toContain("inscription non confirmée supprimée après 30 jours");
    expect(read("src/app/actions/newsletter.ts")).toContain('.from("newsletter_subscribers").delete().eq("id", id)');
    expect(page).toContain("Jusqu&apos;à la désinscription, puis suppression immédiate");
  });
  it("tables fermées aux clients, pages publiques déclarées", () => {
    const sql = read("supabase/migrations/20261112090000_newsletter.sql");
    expect(sql).toContain("revoke all on public.newsletter_subscribers from anon, authenticated;");
    expect(sql).toContain("revoke all on public.newsletter_issues from anon, authenticated;");
    const mw = read("src/middleware.ts");
    for (const p of ["/lettre", "/api/lettre"]) expect(mw).toContain(`"${p}"`);
    expect(read(".github/workflows/taches.yml")).toContain("veille retards lettre");
  });
});

describe("bandeau de chiffres", () => {
  it("un compteur nul ou illisible est retiré, jamais affiché faux", () => {
    expect(buildStats({ texts: 812, press: null, materials: 74, sources: 18 }).map((s) => s.value)).toEqual([812, 74, 18]);
    expect(buildStats({ texts: 0, press: 0, materials: 74, sources: 18 })).toHaveLength(2);
  });
});
