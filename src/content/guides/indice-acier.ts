import type { Guide } from "@/lib/guides";

const SERIE_ACIER = "https://www.insee.fr/fr/statistiques/serie/010764962";
const SERIE_TUBES = "https://www.insee.fr/fr/statistiques/serie/010764963";
const SERIE_MINERAI = "https://www.insee.fr/fr/statistiques/serie/010002059";
const INSEE_INDEXER = "https://www.insee.fr/fr/information/1300606";
const CMF = "https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006072026";

/**
 * Indice INSEE de l'acier, rédigé le 27/11/2026 avec les valeurs publiées sur shiftscope.fr (relevés INSEE) :
 * produits sidérurgiques de base 010764962 (oct. 2025 : 96,4 ; nov. 2025 : 95,5 ; juil. 2026 : 108,3 ; sept. 2026 : 107,9,
 * +11,7 % sur un an), tubes et profilés 010764963 (oct. 2026 : 116,0, +0,8 % sur un an), minerai de fer 010002059
 * (oct. 2026 : 90,8 $/t, -12,3 % sur un an).
 */
export const INDICE_ACIER: Guide = {
  slug: "indice-insee-acier",
  title: "Indice acier INSEE : où trouver la valeur officielle et comment l'utiliser dans un contrat",
  seoTitle: "Indice acier INSEE 2026 : valeurs et usage",
  description:
    "Indice acier INSEE : quelle série choisir (produits sidérurgiques, tubes, minerai), dernières valeurs 2026, lecture de l'indice et calcul d'une révision.",
  targets: ["indice acier", "indice insee acier", "indice acier 2026", "indice prix acier", "indice sidérurgie insee"],
  published: "2026-11-27",
  updated: "2026-11-27",
  themeSlug: "achats-commerce-international",
  intro: [
    {
      type: "p",
      text: "**L'indice acier de référence en France est l'indice de prix de production de l'industrie française des « produits sidérurgiques de base », publié chaque mois par l'INSEE sous l'identifiant 010764962.** Il mesure l'évolution des prix de vente des producteurs d'acier (tôles, barres, produits plats et longs), en base 100 en 2021.",
    },
    {
      type: "p",
      text: "En **septembre 2026, il valait 107,9, en hausse de 11,7 % sur un an**. C'est l'indice le plus utilisé pour réviser le prix d'un contrat d'achat de pièces ou de produits en acier. Ce guide explique quelle série choisir selon ce que vous achetez, comment lire l'indice, et comment l'utiliser dans une formule de révision, avec un exemple chiffré.",
    },
  ],
  essentiel: {
    concerne: "Les acheteurs et les fournisseurs de pièces, de structures ou de produits en acier : mécanique, chaudronnerie, métallerie, construction métallique, fabricants de machines.",
    quand: "L'INSEE publie chaque mois la valeur du mois précédent ou d'avant ; les dernières valeurs peuvent être révisées pendant quelques mois.",
    quoiFaire: "Choisir la série la plus proche de vos achats, noter son identifiant à 9 chiffres, fixer l'indice de départ dans le contrat et suivre la valeur chaque mois.",
    risque: "Un indice mal choisi fausse la révision ; un indice sans lien avec le contrat rend la clause d'indexation illégale (article L112-2 du code monétaire et financier).",
  },
  quiz: {
    rule: "any",
    questions: [
      "Achetez-vous de l'acier, des tubes, des profilés ou des pièces dont l'acier représente une part importante du prix ?",
      "Vendez-vous des produits en acier avec des contrats de plusieurs mois ?",
    ],
    yes: "L'indice acier de l'INSEE vous concerne : il sert de référence pour suivre vos coûts et pour réviser vos prix d'achat ou de vente sans renégocier à chaque variation.",
    no: "L'indice acier ne vous concerne pas directement. Nos pages prix suivent plus de 70 autres matières si vous cherchez un autre indice.",
  },
  sections: [
    {
      id: "quelle-serie",
      title: "Quel indice acier choisir ?",
      blocks: [
        { type: "p", text: "L'INSEE publie plusieurs séries liées à l'acier. Choisissez la plus proche de ce que vous achetez réellement :" },
        {
          type: "table",
          head: ["Série INSEE", "Identifiant", "Pour quels achats", "Dernière valeur"],
          rows: [
            ["Produits sidérurgiques de base (prix de production, France)", "010764962", "Tôles, bobines, barres, poutrelles, produits plats et longs", "107,9 (septembre 2026)"],
            ["Tubes et profilés en acier (prix de production, France)", "010764963", "Tubes, tuyaux, profilés creux", "116,0 (octobre 2026)"],
            ["Minerai de fer (cours mondial)", "010002059", "Repère amont : le coût de la matière première des aciéries", "90,8 $ la tonne (octobre 2026)"],
          ],
        },
        { type: "p", text: "Les deux premières séries sont des **indices** (base 100 en 2021) : elles donnent une évolution, pas un prix à la tonne. Le minerai de fer est un **cours** en dollars par tonne : il annonce parfois les mouvements des produits sidérurgiques, mais ne s'utilise pas directement pour indexer des pièces ([série 010764962](" + SERIE_ACIER + "), [série 010764963](" + SERIE_TUBES + "), [série 010002059](" + SERIE_MINERAI + "))." },
      ],
    },
    {
      id: "evolution",
      title: "L'indice acier en 2025-2026 : ce que disent les chiffres",
      blocks: [
        {
          type: "table",
          head: ["Mois", "Produits sidérurgiques de base", "Tubes et profilés"],
          rows: [
            ["Octobre 2025", "96,4", "—"],
            ["Novembre 2025", "95,5", "113,8"],
            ["Janvier 2026", "97,8", "112,5"],
            ["Avril 2026", "104,6", "113,9"],
            ["Juillet 2026", "108,3", "114,3"],
            ["Septembre 2026", "107,9", "115,4"],
            ["Octobre 2026", "pas encore publiée", "116,0"],
          ],
        },
        { type: "p", text: "**L'indice des produits sidérurgiques de base a gagné plus de 12 points entre novembre 2025 (95,5) et juillet 2026 (108,3)**, puis s'est stabilisé autour de 108. Sur un an, de septembre 2025 à septembre 2026, la hausse atteint 11,7 %. Les tubes et profilés ont beaucoup moins bougé : +0,8 % sur un an en octobre 2026." },
        { type: "p", text: "Dans le même temps, le cours du minerai de fer a reculé (-12,3 % sur un an en octobre 2026) : la hausse de l'acier en France ne s'explique donc pas par la matière première : d'autres facteurs jouent, comme l'énergie, les capacités de production ou les mesures commerciales européennes. C'est un exemple de la différence entre un cours mondial et un prix de production français." },
        { type: "note", text: "Valeurs relevées le 27 novembre 2026. Les dernières valeurs sont à jour chaque mois sur nos pages [prix de l'acier](/prix/acier) et [tubes et profilés en acier](/prix/tubes-acier)." },
      ],
    },
    {
      id: "lire",
      title: "Comment lire l'indice acier",
      blocks: [
        {
          type: "list",
          items: [
            "**Base 100 en 2021** : une valeur de 107,9 signifie que les prix de production sont 7,9 % plus élevés qu'en moyenne sur 2021.",
            "**Variation entre deux dates** : on divise les deux valeurs. De 96,4 à 107,9, la hausse est de 107,9 / 96,4 - 1 = 11,9 %.",
            "**Délai de publication** : la valeur d'un mois est publiée environ un à deux mois plus tard. Votre contrat doit dire quel mois retenir à chaque révision.",
            "**Révisions** : les dernières valeurs publiées peuvent être corrigées. Le contrat peut retenir la première valeur publiée, ou la dernière connue à la date de calcul : précisez-le.",
          ],
        },
      ],
    },
    {
      id: "contrat",
      title: "Utiliser l'indice acier dans une formule de révision",
      blocks: [
        { type: "p", text: "La formule courante est **P = P0 × (a + b × I / I0)** : P0 est le prix de départ, a la partie fixe (main-d'œuvre, frais, marge), b la partie qui suit l'acier, I0 l'indice du mois de départ et I celui du mois de révision." },
        {
          type: "steps",
          items: [
            { title: "Prix de départ", text: "Un lot de pièces en acier acheté 10 000 € en octobre 2025." },
            { title: "Partie fixe et partie indexée", text: "15 % fixe, 85 % indexés sur les produits sidérurgiques de base." },
            { title: "Valeurs de l'indice", text: "I0 = 96,4 (octobre 2025) ; I = 107,9 (septembre 2026)." },
            { title: "Calcul", text: "10 000 € × (0,15 + 0,85 × 107,9 / 96,4) = 11 014,00 €, soit +10,1 %." },
          ],
        },
        { type: "p", text: "La partie fixe amortit la hausse : le prix monte de 10,1 % quand l'indice monte de 11,9 %. Notre [calculateur de révision de prix](/outils/revision-prix) fait ce calcul avec les dernières valeurs officielles, et notre [modèle de clause d'indexation](/guides/clause-indexation-prix-modele) détaille les réglages à prévoir." },
        { type: "note", text: "L'indice doit avoir un lien direct avec l'objet du contrat ou l'activité d'une des parties ([article L112-2 du code monétaire et financier](" + CMF + ")) : pour des pièces en acier, l'indice des produits sidérurgiques s'y prête ; un indice général des prix, en principe non." },
      ],
    },
    {
      id: "trouver",
      title: "Où trouver la valeur officielle de l'indice acier ?",
      blocks: [
        { type: "p", text: "Sur insee.fr, chaque série a une page à son identifiant : tapez 010764962 dans la recherche du site, ou ouvrez directement la [page de la série](" + SERIE_ACIER + "). Vous y trouvez toutes les valeurs mensuelles, téléchargeables. L'INSEE explique aussi comment utiliser ses indices dans un contrat ([Indexer un contrat](" + INSEE_INDEXER + "))." },
        { type: "p", text: "ShiftScope reprend ces valeurs sur la page [prix de l'acier](/prix/acier), avec la courbe sur deux ans, les variations sur 3 et 12 mois et les textes officiels récents (mesures de sauvegarde, droits antidumping) qui peuvent faire bouger le prix." },
      ],
    },
  ],
  faq: [
    { q: "Quel est l'indice INSEE de l'acier ?", a: "L'indice de référence est l'indice de prix de production de l'industrie française des produits sidérurgiques de base, identifiant 010764962, en base 100 en 2021. Pour les tubes et profilés, l'INSEE publie une série distincte, 010764963." },
    { q: "Quelle est la valeur de l'indice acier en 2026 ?", a: "L'indice des produits sidérurgiques de base valait 107,9 en septembre 2026, en hausse de 11,7 % sur un an. Il était de 95,5 en novembre 2025 et a culminé à 108,3 en juillet 2026 (valeurs relevées le 27 novembre 2026)." },
    { q: "L'indice acier donne-t-il un prix à la tonne ?", a: "Non. C'est un indice en base 100 en 2021 : il donne l'évolution des prix de production, pas un prix à la tonne. Pour suivre votre propre prix, appliquez-lui la variation de l'indice entre deux dates." },
    { q: "Comment calculer une révision de prix avec l'indice acier ?", a: "Avec la formule P = P0 × (a + b × I / I0). Exemple : 10 000 € en octobre 2025 (indice 96,4), 15 % fixe et 85 % indexés, révisés avec l'indice de septembre 2026 (107,9) : 10 000 × (0,15 + 0,85 × 107,9 / 96,4) = 11 014,00 €." },
    { q: "Pourquoi l'acier augmente-t-il alors que le minerai de fer baisse ?", a: "Le prix de production de l'acier en France dépend aussi de l'énergie, des salaires, des capacités et des mesures commerciales européennes. En 2026, le minerai de fer a baissé de 12,3 % sur un an alors que l'indice des produits sidérurgiques de base a progressé de 11,7 %." },
  ],
  sources: [
    { label: "Indice de prix de production de l'industrie française, produits sidérurgiques de base, série 010764962 (INSEE)", url: SERIE_ACIER },
    { label: "Indice de prix de production de l'industrie française, tubes et profilés en acier, série 010764963 (INSEE)", url: SERIE_TUBES },
    { label: "Cours du minerai de fer, série 010002059 (INSEE)", url: SERIE_MINERAI },
    { label: "Indexer un contrat (INSEE)", url: INSEE_INDEXER },
    { label: "Code monétaire et financier, article L112-2 (Légifrance)", url: CMF },
  ],
  related: [
    { href: "/prix/acier", label: "prix de l'acier" },
    { href: "/prix/tubes-acier", label: "prix des tubes et profilés en acier" },
    { href: "/guides/formule-revision-prix-indice-insee", label: "formule de révision des prix" },
    { href: "/guides/cbam-mecanisme-ajustement-carbone-frontieres", label: "CBAM pour les importateurs d'acier" },
  ],
  cta: {
    title: "Soyez prévenu quand l'acier bouge",
    text: "ShiftScope suit chaque mois l'indice acier et les autres matières que vous achetez, vous signale toute variation de plus de 10 % sur 3 mois et relie chaque hausse aux textes officiels (mesures de sauvegarde, antidumping, CBAM).",
  },
};
