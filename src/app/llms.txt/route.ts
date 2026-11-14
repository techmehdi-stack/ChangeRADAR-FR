import { THEME_PAGES } from "@/lib/public-pages";
import { GUIDES } from "@/lib/guides";
import { siteBase } from "@/lib/structured-data";

/**
 * llms.txt : présentation du site pour les assistants et agents d'IA (format Markdown proposé sur llmstxt.org). Ne
 * décrit que les pages publiques ; l'application et les données des clients n'y figurent pas.
 */
export function GET() {
  const b = siteBase();
  const body = [
    "# ShiftScope",
    "",
    "> Veille réglementaire, fournisseurs et marchés pour les PME françaises : textes officiels qui s'appliquent à l'entreprise, prix des matières premières, actualité des fournisseurs, concurrents et clients, avec l'action à mener.",
    "",
    "ShiftScope est un logiciel en ligne édité en France (Tours). Les textes officiels viennent du Journal officiel (Légifrance), d'EUR-Lex, des conventions collectives et du BOFiP ; les prix des matières, des indices publiés par l'INSEE, la Commission européenne et Destatis. Les exemples présentés sur le site sont fictifs, sauf les textes et les indices, qui sont réels. ShiftScope fournit une veille informative et ne constitue pas un conseil juridique.",
    "",
    "## Pages principales",
    "",
    `- [Accueil](${b}/) : présentation, exemples concrets et questions fréquentes`,
    `- [Logiciel de veille réglementaire](${b}/logiciel-veille-reglementaire) : ce que fait ShiftScope, pour qui, questions fréquentes`,
    `- [Veille réglementaire](${b}/veille-reglementaire) : textes officiels récents par thème`,
    `- [Prix des matières premières](${b}/prix) : plus de 70 indices officiels et leur évolution`,
    `- [Lettre de veille](${b}/lettre) : lettre mensuelle gratuite, textes officiels, prix des matières et échéances pour l'industrie`,
    `- [Sources des données](${b}/sources-donnees) : origine des données et licences`,
    `- [À propos](${b}/a-propos) : qui édite ShiftScope, sources et limites`,
    `- [Texte complet des guides](${b}/llms-full.txt) : tous les guides pratiques en Markdown`,
    "",
    "## Veille réglementaire par thème",
    "",
    ...THEME_PAGES.map((t) => `- [${t.title}](${b}/veille-reglementaire/${t.slug})`),
    "",
    "## Guides pratiques",
    "",
    ...GUIDES.map((g) => `- [${g.title}](${b}/guides/${g.slug}) : ${g.description}`),
    "",
    "## Contact",
    "",
    `- [Demander une démonstration](${b}/demande-demo)`,
    `- [Demander un devis](${b}/demande-demo?type=devis)`,
    `- [Mentions légales](${b}/mentions-legales)`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
