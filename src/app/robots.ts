import type { MetadataRoute } from "next";

/** Moteurs de recherche : pages publiques indexables ; application, API et pages de compte exclues. */
export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL ?? "https://www.shiftscope.fr").replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: ["/", "/prix", "/veille-reglementaire", "/guides", "/logiciel-veille-reglementaire"], disallow: ["/api/", "/demo", "/auth/", "/onboarding", "/tableau-de-bord", "/parametres", "/connexion", "/inscription", "/mot-de-passe-oublie", "/nouveau-mot-de-passe"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
