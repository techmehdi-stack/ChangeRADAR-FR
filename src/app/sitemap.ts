import type { MetadataRoute } from "next";
import { MATERIALS } from "@/lib/prices/catalog";
import { THEME_PAGES, materialSlug } from "@/lib/public-pages";

/** Plan du site pour les moteurs de recherche : pages publiques seulement (l'application est privée). */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = (process.env.APP_URL ?? "https://changeradar-fr.vercel.app").replace(/\/$/, "");
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/prix`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/veille-reglementaire`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    ...THEME_PAGES.map((t) => ({ url: `${base}/veille-reglementaire/${t.slug}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.7 })),
    ...MATERIALS.map((m) => ({ url: `${base}/prix/${materialSlug(m)}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...["/sources-donnees", "/mentions-legales", "/confidentialite", "/cgv"].map((p) => ({ url: `${base}${p}`, lastModified: now, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
