import type { MetadataRoute } from "next";
import { MATERIALS } from "@/lib/prices/catalog";
import { THEME_PAGES, loadAllMaterials, materialSlug } from "@/lib/public-pages";
import { GUIDES } from "@/lib/guides";

/** Le plan du site est relu au plus toutes les 6 h (comme les prix). */
export const revalidate = 21600;

/**
 * Dates de dernière modification (18/11/2026) : la vraie date de mise à jour de chaque page, et non plus la date de
 * compilation, sinon Google voit « tout a changé » à chaque mise en ligne et finit par ignorer ces dates.
 * À METTRE À JOUR à la main quand le contenu d'une page change.
 * SHELL : dernière modification du cadre commun des pages publiques (pied de page, encadré d'appel à l'essai).
 */
const SHELL = "2026-11-18";
const UPDATED: Record<string, string> = {
  "/": "2026-11-18",
  "/prix": SHELL,
  "/logiciel-veille-reglementaire": "2026-11-17",
  "/guides": SHELL,
  "/outils/revision-prix": SHELL,
  "/rapport-gratuit": SHELL,
  "/lettre": "2026-11-17",
  "/demande-demo": "2026-11-17",
  "/a-propos": "2026-11-17",
  "/sources-donnees": "2026-11-17",
  "/mentions-legales": "2026-11-17",
  "/confidentialite": "2026-11-17",
  "/cgv": "2026-11-17",
};

/** Pages prix dont le texte propre a changé (titre ou encadré), en plus des nouveaux relevés. */
const PRICE_UPDATED: Record<string, string> = { papier_carton: "2026-11-27", etain: "2026-11-27" };

const day = (d: string) => new Date(`${d.slice(0, 10)}T00:00:00Z`);
const latest = (...d: Array<string | null | undefined>) => day(d.filter((x): x is string => !!x).sort().at(-1)!);

/** Plan du site pour les moteurs de recherche : pages publiques seulement (l'application est privée). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = (process.env.APP_URL ?? "https://www.shiftscope.fr").replace(/\/$/, "");
  // Date de la dernière publication de chaque indice (les pages prix changent quand un nouveau relevé arrive).
  const priceDate = new Map<string, string>();
  try {
    for (const v of await loadAllMaterials()) {
      const d = v.series?.inseeUpdatedAt ?? v.series?.lastPeriod;
      if (d) priceDate.set(v.material.id, d);
    }
  } catch {
    // Base injoignable : on garde la date du cadre commun.
  }
  const lastPrice = [...priceDate.values()].sort().at(-1);
  // Les pages de veille montrent les textes des 30 derniers jours : elles changent chaque jour.
  const today = new Date().toISOString().slice(0, 10);
  const page = (p: string, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"], priority: number) =>
    ({ url: `${base}${p}`, lastModified: day(UPDATED[p]), changeFrequency, priority });

  return [
    page("/", "weekly", 1),
    { url: `${base}/prix`, lastModified: latest(UPDATED["/prix"], lastPrice), changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/veille-reglementaire`, lastModified: day(today), changeFrequency: "daily", priority: 0.8 },
    ...THEME_PAGES.map((t) => ({ url: `${base}/veille-reglementaire/${t.slug}`, lastModified: day(today), changeFrequency: "daily" as const, priority: 0.7 })),
    page("/logiciel-veille-reglementaire", "monthly", 0.9),
    page("/guides", "weekly", 0.7),
    ...GUIDES.map((g) => ({ url: `${base}/guides/${g.slug}`, lastModified: latest(g.updated, SHELL), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...MATERIALS.map((m) => ({ url: `${base}/prix/${materialSlug(m)}`, lastModified: latest(SHELL, priceDate.get(m.id), PRICE_UPDATED[m.id]), changeFrequency: "monthly" as const, priority: 0.6 })),
    page("/outils/revision-prix", "monthly", 0.8),
    page("/rapport-gratuit", "monthly", 0.8),
    page("/lettre", "monthly", 0.6),
    page("/demande-demo", "monthly", 0.6),
    ...["/a-propos", "/sources-donnees", "/mentions-legales", "/confidentialite", "/cgv"].map((p) => page(p, "yearly", 0.2)),
  ];
}
