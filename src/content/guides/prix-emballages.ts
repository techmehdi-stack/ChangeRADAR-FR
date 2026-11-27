import type { Guide } from "@/lib/guides";

const PPWR = "https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=OJ:L_202500040";
const SERIE_PAPIER = "https://www.insee.fr/fr/statistiques/serie/010764911";
const SERIE_CARTON = "https://www.insee.fr/fr/statistiques/serie/010764913";
const SERIE_EMB_PLASTIQUE = "https://www.insee.fr/fr/statistiques/serie/010764945";
const SERIE_GRANULES = "https://www.insee.fr/fr/statistiques/serie/010764925";
const SERIE_PATE = "https://www.insee.fr/fr/statistiques/serie/010761827";

/**
 * Prix des emballages pour 2027, rédigé le 27/11/2026 avec les valeurs publiées sur shiftscope.fr (relevés INSEE) :
 * papier et carton 010764911 (oct. 2026 : 120,6 ; +4,6 % sur 3 mois, +8,5 % sur un an), carton ondulé et emballages
 * 010764913 (oct. 2026 : 119,2 ; +2,1 % / +2,5 %), emballages en plastique 010764945 (sept. 2026 : 111,1 ; -4,4 % / -3 %),
 * granulés plastiques 010764925 (oct. 2026 : 103,3 ; +0,6 % / +16,6 %), pâte à papier 010761827 (-3,2 % / -5,3 %).
 * Dates PPWR reprises du guide PPWR (règlement (UE) 2025/40, JOUE du 22/01/2025). Aucune prévision de prix : des repères.
 */
export const PRIX_EMBALLAGES: Guide = {
  slug: "prix-emballages-2027",
  title: "Prix des emballages en 2027 : carton, plastique, et ce que le PPWR va changer",
  seoTitle: "Prix des emballages 2027 : carton, plastique",
  description:
    "Prix des emballages : évolution officielle du carton, du papier et du plastique en 2026, échéances du règlement PPWR et points à prévoir pour 2027.",
  targets: ["prix des emballages", "prix emballage carton 2027", "hausse prix emballages", "prix carton ondulé", "prix emballage plastique"],
  published: "2026-11-27",
  updated: "2026-11-27",
  themeSlug: "environnement-qhse",
  intro: [
    {
      type: "p",
      text: "**Les prix des emballages ont évolué en sens contraire en 2026 : le papier et le carton sont en hausse, les emballages en plastique en baisse.** Sur un an, l'indice INSEE du papier et carton a progressé de 8,5 % (octobre 2026), celui du carton ondulé et des emballages en carton de 2,5 %, tandis que les emballages en plastique ont reculé de 3 % (septembre 2026).",
    },
    {
      type: "p",
      text: "Pour 2027, personne ne peut annoncer un prix. Mais deux éléments sont connus : les indices officiels, qui donnent la tendance et servent à réviser vos contrats, et le **règlement européen sur les emballages (PPWR)**, applicable depuis le 12 août 2026, dont les échéances de 2028 et 2030 vont peser sur la conception et le coût des emballages. Ce guide fait le point sur les deux, avec les chiffres officiels.",
    },
  ],
  essentiel: {
    concerne: "Les acheteurs d'emballages (caisses, cartons, films, sacs, palettes) et les entreprises qui expédient leurs produits, dans toutes les industries.",
    quand: "Indices publiés chaque mois par l'INSEE ; PPWR applicable depuis le 12 août 2026, sanctions nationales au plus tard le 12 février 2027, grandes échéances en 2028 et 2030.",
    quoiFaire: "Suivre l'indice de chaque famille d'emballages, indexer les contrats sur le bon indice, et anticiper avec vos fournisseurs les changements de conception imposés par le PPWR.",
    risque: "Des hausses subies faute de clause d'indexation, et des emballages à reconcevoir dans l'urgence s'ils ne sont pas recyclables au 1er janvier 2030.",
  },
  quiz: {
    rule: "any",
    questions: [
      "Achetez-vous des emballages en carton, en papier ou en plastique pour expédier vos produits ?",
      "Les emballages représentent-ils un poste d'achat important dans votre budget ?",
      "Fabriquez-vous ou faites-vous fabriquer des emballages sous votre nom ?",
    ],
    yes: "Le prix des emballages vous concerne : suivez les indices officiels de chaque famille et préparez avec vos fournisseurs les échéances du PPWR, qui peuvent changer la conception et le coût de vos emballages.",
    no: "Le prix des emballages pèse peu pour vous. Gardez un œil sur le PPWR si vous expédiez des produits : il touche aussi les emballages de transport.",
  },
  sections: [
    {
      id: "chiffres-2026",
      title: "Le prix des emballages en 2026 : les indices officiels",
      blocks: [
        {
          type: "table",
          head: ["Famille", "Dernière valeur", "Sur 3 mois", "Sur un an"],
          rows: [
            ["Papier et carton (INSEE 010764911)", "120,6 (octobre 2026)", "+4,6 %", "+8,5 %"],
            ["Carton ondulé et emballages en carton (INSEE 010764913)", "119,2 (octobre 2026)", "+2,1 %", "+2,5 %"],
            ["Emballages en plastique (INSEE 010764945)", "111,1 (septembre 2026)", "-4,4 %", "-3 %"],
            ["Granulés plastiques, matière première (INSEE 010764925)", "103,3 (octobre 2026)", "+0,6 %", "+16,6 %"],
            ["Pâte à papier, cours mondial (INSEE 010761827)", "octobre 2026", "-3,2 %", "-5,3 %"],
          ],
        },
        { type: "p", text: "Les indices sont en base 100 en 2021 : ils donnent une évolution, pas un prix à la tonne ou à l'unité. Valeurs relevées le 27 novembre 2026 ; elles sont mises à jour chaque mois sur nos pages [papier et carton](/prix/papier-carton), [carton ondulé et emballages](/prix/emballages-carton), [emballages en plastique](/prix/emballages-plastique) et [granulés plastiques](/prix/plastiques-primaires)." },
      ],
    },
    {
      id: "carton",
      title: "Carton et papier : une hausse continue depuis le printemps",
      blocks: [
        { type: "p", text: "L'indice du papier et carton est passé de 107,4 en mars 2026 à 120,6 en octobre 2026, soit plus de 12 % en sept mois ([série 010764911](" + SERIE_PAPIER + ")). Les emballages en carton ont suivi plus modérément : de 112,7 en mars à 119,2 en octobre ([série 010764913](" + SERIE_CARTON + "))." },
        { type: "p", text: "Fait notable, le cours mondial de la pâte à papier a baissé sur la même période (-5,3 % sur un an en octobre 2026, [série 010761827](" + SERIE_PATE + ")). La hausse du papier et du carton en France ne s'explique donc pas par la fibre seule : l'énergie, la collecte de papier recyclé et les capacités des papeteries comptent aussi. Pour un acheteur, c'est un argument à connaître en négociation : le coût de la pâte ne justifie pas, à lui seul, une hausse." },
      ],
    },
    {
      id: "plastique",
      title: "Plastique : la matière a flambé, les emballages ont baissé",
      blocks: [
        { type: "p", text: "Les granulés plastiques ont connu une forte volatilité : de 86,2 en janvier 2026 à 115,6 en mai, puis 103,3 en octobre ([série 010764925](" + SERIE_GRANULES + ")). Sur un an, la matière première reste en hausse de 16,6 %." },
        { type: "p", text: "Les emballages en plastique finis n'ont pas suivi : leur indice a culminé à 117,7 en mai 2026 avant de redescendre à 111,1 en septembre, en baisse de 3 % sur un an ([série 010764945](" + SERIE_EMB_PLASTIQUE + ")). L'indice des emballages finis n'a suivi qu'une partie de la hausse de la résine, puis sa baisse. Si votre contrat d'emballages plastiques est indexé sur les granulés plutôt que sur l'indice des emballages finis, le résultat peut être très différent : vérifiez l'indice retenu." },
      ],
    },
    {
      id: "ppwr",
      title: "Le règlement PPWR : les échéances qui pèsent sur les prix",
      blocks: [
        { type: "p", text: "Le règlement (UE) 2025/40 relatif aux emballages et aux déchets d'emballages (PPWR) s'applique depuis le 12 août 2026 ([texte au Journal officiel de l'Union](" + PPWR + ")). Ses échéances obligent à reconcevoir une partie des emballages, ce qui a un coût, partagé entre fabricants d'emballages et clients :" },
        {
          type: "table",
          head: ["Date", "Ce qui change"],
          rows: [
            ["12 août 2026", "Application générale ; documentation technique et déclaration UE de conformité pour les fabricants ; limites de PFAS dans les emballages alimentaires."],
            ["12 février 2027", "Date limite pour que chaque État membre fixe les sanctions."],
            ["12 février 2028", "Espace vide des emballages de vente réduit au minimum nécessaire."],
            ["12 août 2028", "Étiquette harmonisée indiquant les matériaux de l'emballage."],
            ["1er janvier 2030", "Emballages recyclables obligatoires, plastique recyclé minimal, 50 % d'espace vide au plus pour les emballages de transport, formats interdits, 40 % d'emballages de transport réutilisables."],
          ],
        },
        { type: "p", text: "Notre [guide du règlement PPWR](/guides/ppwr-reglement-emballages) détaille chaque obligation." },
      ],
    },
    {
      id: "2027",
      title: "Ce qu'il faut prévoir pour 2027",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Indexer vos contrats sur le bon indice", text: "Carton ondulé pour les caisses, emballages en plastique pour les films et sacs, et pas seulement la matière première. Notre [modèle de clause d'indexation](/guides/clause-indexation-prix-modele) donne les réglages utiles (seuil, plafond)." },
            { title: "Demander à vos fournisseurs leur feuille de route PPWR", text: "Quels emballages seront recyclables en 2030 ? Lesquels changent de matière ou de format, et avec quel coût ?" },
            { title: "Réduire les volumes", text: "L'espace vide et le poids des emballages devront baisser : c'est aussi une économie de matière et de transport." },
            { title: "Préparer les emballages de transport réutilisables", text: "Palettes, caisses et bacs réutilisables : l'objectif de 40 % en 2030 se prépare avec vos clients et vos transporteurs." },
            { title: "Suivre les indices chaque mois", text: "Une hausse de plus de 10 % sur 3 mois justifie de rouvrir la discussion avec vos fournisseurs ou vos clients." },
          ],
        },
        { type: "note", text: "Ce guide ne fait pas de prévision de prix : il s'appuie sur les indices publiés et les échéances fixées par les textes. Les tendances peuvent s'inverser d'un mois à l'autre, comme l'ont montré les granulés plastiques en 2026." },
      ],
    },
  ],
  faq: [
    { q: "Le prix des emballages en carton va-t-il augmenter en 2027 ?", a: "Personne ne peut l'affirmer. Les indices officiels montrent une hausse en 2026 : +8,5 % sur un an pour le papier et carton et +2,5 % pour le carton ondulé et les emballages en carton (octobre 2026). Les échéances du règlement PPWR peuvent aussi peser sur les coûts de conception." },
    { q: "Quel indice utiliser pour indexer un contrat d'emballages en carton ?", a: "L'indice INSEE du carton ondulé et des emballages en papier ou carton (série 010764913) est le plus proche des caisses et cartons achetés par une entreprise industrielle. L'indice du papier et carton (010764911) suit plutôt la matière." },
    { q: "Pourquoi les emballages plastiques baissent-ils alors que les granulés ont augmenté ?", a: "L'indice des emballages finis n'a suivi qu'une partie de la flambée des granulés du printemps 2026, puis leur baisse : la matière n'est qu'une partie du coût d'un emballage. Sur un an, l'indice des granulés est en hausse de 16,6 % (octobre 2026) et celui des emballages en plastique en baisse de 3 % (septembre 2026)." },
    { q: "Le règlement PPWR va-t-il faire augmenter le prix des emballages ?", a: "Il impose de reconcevoir une partie des emballages : recyclabilité, plastique recyclé et espace vide réduit en 2030, étiquette harmonisée en 2028. Ces changements ont un coût, mais la réduction de poids et de volume peut aussi faire économiser de la matière et du transport." },
    { q: "Où suivre le prix des emballages chaque mois ?", a: "Sur insee.fr, à l'identifiant de chaque série, ou sur les pages prix de ShiftScope : papier et carton, carton ondulé et emballages, emballages en plastique et granulés plastiques, avec la courbe sur deux ans et les variations sur 3 et 12 mois." },
  ],
  sources: [
    { label: "Indice de prix de production, papier et carton, série 010764911 (INSEE)", url: SERIE_PAPIER },
    { label: "Indice de prix de production, carton ondulé et emballages en papier ou carton, série 010764913 (INSEE)", url: SERIE_CARTON },
    { label: "Indice de prix de production, emballages en matières plastiques, série 010764945 (INSEE)", url: SERIE_EMB_PLASTIQUE },
    { label: "Indice de prix de production, matières plastiques de base, série 010764925 (INSEE)", url: SERIE_GRANULES },
    { label: "Cours de la pâte à papier, série 010761827 (INSEE)", url: SERIE_PATE },
    { label: "Règlement (UE) 2025/40 relatif aux emballages et aux déchets d'emballages (EUR-Lex)", url: PPWR },
  ],
  related: [
    { href: "/guides/ppwr-reglement-emballages", label: "règlement PPWR" },
    { href: "/prix/emballages-carton", label: "prix du carton ondulé et des emballages" },
    { href: "/prix/papier-carton", label: "cours du papier et du carton" },
    { href: "/prix/emballages-plastique", label: "prix des emballages en plastique" },
  ],
  cta: {
    title: "Le prix de vos emballages et les textes qui les concernent",
    text: "ShiftScope suit chaque mois les indices du carton, du papier et du plastique, vous signale les variations de plus de 10 % sur 3 mois et vous envoie les textes officiels sur les emballages (PPWR, PFAS, recyclage) qui concernent votre activité.",
  },
};
