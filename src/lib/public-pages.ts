import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { MATERIALS, type Material } from "@/lib/prices/catalog";
import { loadMaterialViews, type MaterialView } from "@/lib/prices/store";
import { THEMES, type ThemeId } from "@/lib/radar/themes";

/**
 * Pages publiques pour les moteurs de recherche : prix des matières et veille réglementaire par thème, construites
 * uniquement à partir de données publiques réutilisables (indices INSEE et Destatis, prix de la Commission européenne,
 * textes officiels de Légifrance et d'EUR-Lex), avec leur source et leur licence. Aucune donnée de client, aucune presse.
 * Lecture serveur seule (clé de service), limitée aux tables communes à tous les clients.
 */

/** Adresse de la page d'une matière : identifiant du catalogue, tirets à la place des soulignés. */
export const materialSlug = (m: Material) => m.id.replace(/_/g, "-");
export const materialBySlug = (slug: string) => MATERIALS.find((m) => materialSlug(m) === slug) ?? null;

/** Thèmes de veille : adresse lisible et intitulé de recherche. */
/** `seoTitle` : titre plus court pour Google, quand le titre affiché dépasse la longueur lue dans les résultats. */
export const THEME_PAGES: Array<{ slug: string; id: ThemeId; title: string; intro: string; seoTitle?: string }> = [
  { slug: "environnement-qhse", id: "environnement_qhse", title: "Veille réglementaire environnement et QHSE", intro: "Installations classées, déchets, substances chimiques (REACH, CLP), santé et sécurité au travail, sécurité des produits : les textes officiels publiés récemment." },
  { slug: "droit-du-travail-rh", id: "travail_rh", title: "Veille réglementaire droit du travail et RH", intro: "Conventions collectives et avenants étendus, salaires minima, formation, temps de travail, cotisations : les textes officiels publiés récemment." },
  { slug: "achats-commerce-international", id: "supply_chain", title: "Veille réglementaire achats et commerce international", seoTitle: "Veille réglementaire achats et import-export", intro: "Mesures antidumping, enregistrement des importations, sanctions et gels d'avoirs, douane et origine des produits : les textes officiels publiés récemment." },
  { slug: "transport", id: "transport", title: "Veille réglementaire transport et logistique", intro: "Transport routier, temps de conduite, marchandises dangereuses, véhicules lourds, ferroviaire et maritime : les textes officiels publiés récemment." },
  { slug: "fiscalite-comptabilite", id: "fiscalite", title: "Veille réglementaire fiscalité et comptabilité", intro: "TVA, impôt sur les sociétés, taxes, facturation électronique, crédits d'impôt et normes comptables : les textes officiels publiés récemment." },
  { slug: "juridique-entreprise", id: "juridique", title: "Veille juridique des entreprises", intro: "Droit des sociétés, entreprises en difficulté, délais de paiement, données personnelles, cybersécurité et concurrence : les textes officiels publiés récemment." },
];
export const themeBySlug = (slug: string) => THEME_PAGES.find((t) => t.slug === slug) ?? null;
export const themeLabel = (id: ThemeId) => THEMES[id].label;

/** Source officielle d'un texte, telle qu'affichée (nom de l'éditeur public). */
export const SOURCE_LABEL: Record<string, string> = {
  legifrance: "Légifrance (Journal officiel)",
  kali: "Légifrance (conventions collectives)",
  eurlex: "EUR-Lex (Journal officiel de l'UE)",
  bofip: "BOFiP-Impôts",
  federal_register: "Federal Register (États-Unis)",
};
export const SOURCE_LICENCE: Record<string, string> = {
  legifrance: "Licence Ouverte (Etalab)", kali: "Licence Ouverte (Etalab)", bofip: "Licence Ouverte (Etalab)",
  eurlex: "© Union européenne, réutilisation autorisée", federal_register: "Domaine public (États-Unis)",
};

const asMatch = (m: Material) => ({ material: m, reason: "", via: "secteur" as const });

/**
 * Mise en cache (17/11/2026) : les prix changent une fois par mois et les textes une fois par jour, mais les pages sont
 * rendues à chaque visite (nonce de la politique de sécurité). Sans cache, une page prix mettait 1 à 3 s à répondre ;
 * les données sont donc gardées 6 h (prix) et 1 h (textes) entre deux lectures de la base.
 */
const PRICES_TTL = 21_600;
const TEXTS_TTL = 3_600;

/** Toutes les matières avec leur dernier relevé et leurs variations (page d'index). */
export const loadAllMaterials = unstable_cache(
  async (): Promise<MaterialView[]> => loadMaterialViews(createAdminClient(), MATERIALS.map(asMatch)),
  ["prix-toutes-matieres"], { revalidate: PRICES_TTL, tags: ["prix"] },
);

export type OfficialText = { id: string; title: string; published_at: string | null; source_id: string; source_url: string; summary: string | null; severity: number };

/** Une matière, avec ses coûts amont et les textes officiels récents qui la citent (liens vers la source officielle). */
export const loadMaterial = (m: Material) => loadMaterialById(m.id);

const loadMaterialById = unstable_cache(async (id: string): Promise<{ view: MaterialView | null; texts: OfficialText[] }> => {
  const m = MATERIALS.find((x) => x.id === id)!;
  const db = createAdminClient();
  const [view] = await loadMaterialViews(db, [asMatch(m)], true);
  if (!view) return { view: null, texts: [] };
  const ids = view.events.map((e) => e.id);
  const { data } = ids.length
    ? await db.from("external_events").select("id, title, published_at, source_id, source_url, summary, severity").in("id", ids)
    : { data: [] };
  return { view, texts: ((data ?? []) as OfficialText[]).filter((t) => SOURCE_LABEL[t.source_id]) };
}, ["prix-matiere"], { revalidate: PRICES_TTL, tags: ["prix"] });

/**
 * Textes officiels récents d'un thème (fonction de lecture) : les plus importants des 30 derniers jours d'abord, puis
 * les plus récents, au plus `limit`. Seulement les sources officielles réutilisables.
 */
export const loadThemeTexts = (theme: ThemeId, days = 30, limit = 30) => loadThemeTextsCached(theme, days, limit);

const loadThemeTextsCached = unstable_cache(async (theme: ThemeId, days: number, limit: number): Promise<OfficialText[]> => {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const { data, error } = await createAdminClient().from("external_events")
    .select("id, title, published_at, source_id, source_url, summary, severity")
    .contains("themes", [theme]).gte("published_at", since).in("source_id", Object.keys(SOURCE_LABEL))
    .order("severity", { ascending: false }).order("published_at", { ascending: false }).limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as OfficialText[];
}, ["veille-theme"], { revalidate: TEXTS_TTL, tags: ["textes"] });

/** Variation en pourcentage, signe compris (« +12,3 % »). */
export const pctLabel = (v: number | null) => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`);
export const monthLabel = (p: string | null) => (p ? new Date(`${p.slice(0, 10)}T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }) : "—");
