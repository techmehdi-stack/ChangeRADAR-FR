/**
 * Pages du catalogue à revérifier régulièrement (`npm run verify:sources`) :
 * un site peut changer de structure ou se mettre à bloquer les robots.
 * Doit rester aligné avec les modèles « disponibles » de supabase/migrations/20261030030000_catalog.sql.
 */
export const CANDIDATES: Array<{ id: string; url: string }> = [
  { id: "aida-ineris", url: "https://aida.ineris.fr/" },
  { id: "ecologie-actualites", url: "https://www.ecologie.gouv.fr/actualites" },
  { id: "inrs-actualites", url: "https://www.inrs.fr/actualites.html" },
  { id: "anses-actualites", url: "https://www.anses.fr/fr/content/actualites" },
  { id: "easa-news", url: "https://www.easa.europa.eu/en/newsroom-and-events/news" },
  { id: "cen-news", url: "https://www.cencenelec.eu/news-events/news/" },
  { id: "bofip", url: "https://bofip.impots.gouv.fr/" },
  { id: "douane-actualites", url: "https://www.douane.gouv.fr/actualites" },
  { id: "service-public-pro", url: "https://entreprendre.service-public.fr/actualites" },
  { id: "cnil-actualites", url: "https://www.cnil.fr/fr/actualites" },
];
