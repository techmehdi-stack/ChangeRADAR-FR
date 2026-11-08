import { toJsonLd } from "@/lib/structured-data";

/** Données structurées pour les moteurs de recherche (bloc de données, jamais exécuté). */
export function JsonLd({ graph }: { graph: object[] }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toJsonLd(graph) }} />;
}
