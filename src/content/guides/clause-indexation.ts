import type { Guide } from "@/lib/guides";

const INSEE_INDEXER = "https://www.insee.fr/fr/information/1300606";
const CMF = "https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006072026";
const CODE_CIVIL = "https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006070721";
const SERIE_CARTON = "https://www.insee.fr/fr/statistiques/serie/010764913";
const SERIE_PLASTIQUES = "https://www.insee.fr/fr/statistiques/serie/010764925";

/**
 * Clause d'indexation des prix dans un contrat fournisseur, rédigé le 27/11/2026 : articles L112-1 et L112-2 du code
 * monétaire et financier, article 1195 du code civil (imprévision), page INSEE « Indexer un contrat ». Exemples chiffrés
 * sur les valeurs publiées sur /prix/emballages-carton (nov. 2025 : 116,0 ; oct. 2026 : 119,2) et /prix/plastiques-primaires
 * (nov. 2025 : 86,6 ; oct. 2026 : 103,3). Recherches visées : Search Console (« clause d'indexation », « indexation des prix »).
 */
export const CLAUSE_INDEXATION: Guide = {
  slug: "clause-indexation-prix-modele",
  title: "Clause d'indexation des prix : modèle pour un contrat fournisseur et règles à respecter",
  seoTitle: "Clause d'indexation des prix : modèle et règles",
  description:
    "Clause d'indexation des prix : modèle pour contrat fournisseur, indice INSEE, seuil, plafond, partie fixe, règles légales, exemples chiffrés.",
  targets: ["clause d'indexation", "clause d'indexation des prix", "modèle clause d'indexation", "clause de révision de prix", "indexation contrat fournisseur"],
  published: "2026-11-27",
  updated: "2026-11-27",
  themeSlug: "achats-commerce-international",
  intro: [
    {
      type: "p",
      text: "**Une clause d'indexation des prix fait varier automatiquement le prix d'un contrat selon un indice convenu à la signature, le plus souvent un indice publié par l'INSEE.** Elle évite de renégocier à chaque hausse ou baisse des matières et donne aux deux parties une règle connue d'avance.",
    },
    {
      type: "p",
      text: "Entre entreprises, son contenu est libre, dans les limites des articles L112-1 et L112-2 du code monétaire et financier. Ce guide donne un **modèle de clause à adapter**, explique chaque réglage (indice, partie fixe, seuil de déclenchement, plafond, série de remplacement) et montre, chiffres officiels à l'appui, comment ces réglages changent le résultat. Pour le calcul pas à pas, voir aussi notre [guide de la formule de révision des prix](/guides/formule-revision-prix-indice-insee).",
    },
  ],
  essentiel: {
    concerne: "Les acheteurs et les commerciaux de PME industrielles qui signent des contrats de plusieurs mois sur des matières, des pièces ou des emballages dont le prix varie.",
    quand: "À la signature ou au renouvellement du contrat ; la clause joue ensuite à chaque échéance prévue (mois, trimestre, semestre ou année).",
    quoiFaire: "Choisir un indice lié à l'objet du contrat, fixer l'indice de départ, la partie fixe, la fréquence, un éventuel seuil et un plafond, et prévoir la série de remplacement.",
    risque: "Un indice sans lien avec le contrat rend la clause nulle ; une période de variation plus longue que l'intervalle entre deux révisions est réputée non écrite.",
  },
  quiz: {
    rule: "any",
    questions: [
      "Signez-vous des contrats d'achat ou de vente de plus de six mois à prix ferme ?",
      "Le prix d'une matière (acier, plastique, carton, cuivre, énergie) pèse-t-il lourd dans ces contrats ?",
      "Avez-vous déjà dû renégocier en urgence après une forte hausse ou baisse d'une matière ?",
    ],
    yes: "Une clause d'indexation vous est utile : elle remplace la renégociation au cas par cas par une règle fondée sur un chiffre officiel. Le modèle ci-dessous est un point de départ à faire relire par votre conseil.",
    no: "Une clause d'indexation n'est pas prioritaire pour vous. Elle le deviendra si vous signez des contrats longs sur des matières dont le prix varie.",
  },
  sections: [
    {
      id: "definition",
      title: "Clause d'indexation, clause de révision, clause de renégociation : les différences",
      blocks: [
        { type: "p", text: "Trois mécanismes sont souvent confondus. Ils n'ont pas le même effet :" },
        {
          type: "list",
          items: [
            "**La clause d'indexation** (ou d'échelle mobile) applique automatiquement une formule : le prix suit l'indice, sans discussion.",
            "**La clause de révision** prévoit un réexamen du prix à date fixe, souvent en appliquant une formule indexée, parfois en ouvrant une discussion. Dans la pratique, les deux termes désignent souvent la même chose.",
            "**La clause de renégociation** (ou de sauvegarde) oblige seulement les parties à se revoir si un événement prévu se produit, par exemple une hausse de plus de 15 % d'une matière. Elle ne fixe pas le nouveau prix.",
          ],
        },
        { type: "p", text: "Sans aucune clause, le prix reste ferme. Seul l'article 1195 du code civil (imprévision) permet alors de demander une renégociation, à des conditions strictes : un changement de circonstances imprévisible lors de la conclusion du contrat, qui rend l'exécution excessivement onéreuse pour une partie qui n'avait pas accepté d'en assumer le risque ([code civil](" + CODE_CIVIL + ")). Les contrats d'affaires écartent souvent cet article : vérifiez vos conditions générales." },
      ],
    },
    {
      id: "regles",
      title: "Les deux règles légales à respecter",
      blocks: [
        { type: "p", text: "Le code monétaire et financier encadre toute indexation automatique des prix ([code monétaire et financier](" + CMF + ")) :" },
        {
          type: "list",
          items: [
            "**Un indice en relation directe avec le contrat** (article L112-2) : l'indice doit être lié à l'objet du contrat ou à l'activité de l'une des parties. Sont interdites les clauses fondées sur le SMIC, ou sur le niveau général des prix ou des salaires, quand ils n'ont pas ce lien. Pour un contrat de pièces en acier, un indice de prix de l'acier convient ; l'indice des prix à la consommation, en règle générale, non.",
            "**Une période de variation égale à l'intervalle entre deux révisions** (article L112-1) : si le prix est révisé chaque année, la formule compare l'indice sur un an, pas sur deux. Une clause qui prend en compte une période plus longue est réputée non écrite.",
          ],
        },
        { type: "note", text: "Une clause qui ne joue qu'à la hausse est fragile : les juges ont déjà écarté des clauses à sens unique, notamment en matière de baux commerciaux. Une clause symétrique, qui fait aussi baisser le prix, est la plus sûre." },
      ],
    },
    {
      id: "modele",
      title: "Modèle de clause d'indexation à adapter",
      blocks: [
        { type: "p", text: "Le modèle ci-dessous convient à un contrat d'achat de matières ou de pièces révisé chaque trimestre. Les passages entre crochets sont à compléter. Il ne remplace pas la relecture par votre avocat ou votre juriste, surtout pour un contrat important." },
        {
          type: "list",
          ordered: true,
          items: [
            "**Formule.** Le prix unitaire est révisé à chaque échéance selon la formule P = P0 × (a + b × I / I0), où P0 est le prix de base fixé au contrat, a la partie fixe [par exemple 0,20], b la partie indexée [par exemple 0,80], avec a + b = 1.",
            "**Indice.** I0 est la valeur de l'indice [nom exact et identifiant INSEE à 9 chiffres] publiée pour le mois [de la signature] ; I est la valeur du même indice publiée pour le [dernier mois connu avant l'échéance]. Les valeurs retenues sont les premières publiées, sans tenir compte des révisions ultérieures [ou : les dernières valeurs publiées à la date de calcul].",
            "**Fréquence.** La révision s'applique le premier jour de chaque trimestre civil, aux commandes passées à partir de cette date.",
            "**Seuil de déclenchement.** Le prix n'est révisé que si la variation de I / I0 depuis la dernière révision dépasse [3 %], à la hausse comme à la baisse.",
            "**Plafond.** La variation du prix appliquée à une échéance ne peut excéder [10 %] à la hausse comme à la baisse ; au-delà, les parties se rencontrent dans les [15] jours pour convenir d'un ajustement.",
            "**Série de remplacement.** Si l'indice cesse d'être publié ou change de base, la série désignée par l'INSEE pour lui succéder s'applique, avec le coefficient de raccordement publié. À défaut, les parties conviennent d'un indice de remplacement par avenant dans un délai de [30] jours.",
            "**Information.** Le fournisseur communique à chaque échéance le calcul détaillé, avec les valeurs d'indice et leur source.",
          ],
        },
      ],
    },
    {
      id: "choisir-indice",
      title: "Choisir l'indice : le plus proche de ce que vous achetez",
      blocks: [
        { type: "p", text: "Plus l'indice est proche de la matière réellement achetée, plus la clause est juste et solide juridiquement. L'INSEE publie des indices de prix de production de l'industrie par produit (acier, aluminium transformé, carton ondulé, emballages en plastique…) et les cours de matières premières importées (cuivre, nickel, pâte à papier) ([INSEE, Indexer un contrat](" + INSEE_INDEXER + "))." },
        {
          type: "table",
          head: ["Vous achetez", "Indice possible", "Où le suivre"],
          rows: [
            ["Tôles, barres, produits plats en acier", "Produits sidérurgiques de base (INSEE 010764962)", "/prix/acier"],
            ["Tubes et profilés en acier", "Tubes et profilés en acier (INSEE 010764963)", "/prix/tubes-acier"],
            ["Caisses et emballages en carton", "Carton ondulé et emballages en papier ou carton (INSEE 010764913)", "/prix/emballages-carton"],
            ["Granulés plastiques", "Matières plastiques de base (INSEE 010764925)", "/prix/plastiques-primaires"],
            ["Fils et pièces en cuivre", "Cours du cuivre (INSEE 010767327)", "/prix/cuivre"],
          ],
        },
        { type: "p", text: "Pour une pièce qui combine plusieurs coûts, la formule peut associer plusieurs indices, par exemple 50 % acier, 20 % énergie et 30 % fixe. Chaque indice doit alors garder un lien avec le contrat. Toutes ces séries sont reprises sur nos [pages prix](/prix), avec leur identifiant INSEE." },
      ],
    },
    {
      id: "exemples",
      title: "Seuil et plafond : deux exemples sur les chiffres officiels",
      blocks: [
        { type: "p", text: "Prenons un contrat signé en novembre 2025 et révisé en octobre 2026, avec une partie fixe de 20 %." },
        {
          type: "table",
          head: ["", "Emballages en carton", "Granulés plastiques"],
          rows: [
            ["Indice de novembre 2025 (I0)", "116,0", "86,6"],
            ["Indice d'octobre 2026 (I)", "119,2", "103,3"],
            ["Variation de l'indice", "+2,8 %", "+19,3 %"],
            ["Variation du prix sans seuil ni plafond (80 % indexé)", "+2,2 %", "+15,4 %"],
            ["Avec un seuil de 3 %", "Pas de révision", "Révision"],
            ["Avec un plafond de 10 %", "—", "+10 %, puis rencontre des parties"],
          ],
        },
        { type: "p", text: "Le carton a peu bougé ([série INSEE 010764913](" + SERIE_CARTON + ")) : avec un seuil de 3 %, le prix ne change pas, ce qui évite des avenants pour quelques dixièmes de point. Les granulés plastiques ont bondi en 2026 ([série INSEE 010764925](" + SERIE_PLASTIQUES + ")) : sans plafond, le prix aurait augmenté de 15,4 % d'un coup ; avec un plafond de 10 %, la hausse est contenue et la clause impose une discussion sur le reste." },
        { type: "note", text: "Calcul : 0,20 + 0,80 × 119,2 / 116,0 = 1,022 (+2,2 %) ; 0,20 + 0,80 × 103,3 / 86,6 = 1,154 (+15,4 %). Notre [calculateur de révision de prix](/outils/revision-prix) fait ce calcul avec les dernières valeurs officielles." },
      ],
    },
    {
      id: "erreurs",
      title: "Les erreurs les plus fréquentes",
      blocks: [
        {
          type: "list",
          items: [
            "**Indice mal identifié** : « indice INSEE de l'acier » ne suffit pas. Indiquez le libellé exact et l'identifiant à 9 chiffres de la série.",
            "**Mois de référence flou** : précisez le mois de l'indice de départ et le mois retenu à chaque révision, en tenant compte du délai de publication (un à deux mois).",
            "**Pas de série de remplacement** : les séries changent de base ou s'arrêtent ; sans clause de remplacement, il faut un avenant.",
            "**Toute la valeur indexée** : sans partie fixe, la main-d'œuvre et la marge suivent aussi la matière, ce qui amplifie les variations.",
            "**Clause à sens unique** : une clause qui ne fait que monter est contestable et mal acceptée par les acheteurs.",
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "Qu'est-ce qu'une clause d'indexation des prix ?", a: "C'est une clause qui fait varier automatiquement le prix d'un contrat en fonction d'un indice convenu, souvent un indice de prix publié par l'INSEE. La forme courante est P = P0 × (a + b × I / I0), avec une partie fixe a et une partie indexée b." },
    { q: "Une clause d'indexation est-elle légale entre entreprises ?", a: "Oui, si l'indice a une relation directe avec l'objet du contrat ou l'activité d'une des parties (article L112-2 du code monétaire et financier) et si la période de variation de l'indice ne dépasse pas l'intervalle entre deux révisions (article L112-1)." },
    { q: "Peut-on indexer un contrat fournisseur sur l'inflation ?", a: "En règle générale non : l'article L112-2 du code monétaire et financier interdit les clauses fondées sur le niveau général des prix ou des salaires, ou sur le SMIC, quand ils n'ont pas de relation directe avec l'objet du contrat ou l'activité d'une des parties." },
    { q: "À quoi sert un seuil de déclenchement ?", a: "Il évite de réviser le prix pour de petites variations : tant que l'indice bouge de moins de 3 % (par exemple) depuis la dernière révision, le prix ne change pas. Il réduit les avenants et les calculs inutiles." },
    { q: "Faut-il prévoir un plafond ?", a: "C'est recommandé pour les matières volatiles : le plafond limite la hausse ou la baisse appliquée à une échéance, et peut renvoyer à une discussion au-delà. En 2026, l'indice des granulés plastiques a progressé de 19,3 % entre novembre 2025 et octobre 2026 : un plafond aurait étalé le choc." },
    { q: "Que se passe-t-il sans clause d'indexation ?", a: "Le prix reste ferme jusqu'à la fin du contrat. Seul l'article 1195 du code civil (imprévision) permet de demander une renégociation, en cas de changement imprévisible rendant l'exécution excessivement onéreuse, et beaucoup de contrats d'affaires l'écartent." },
  ],
  sources: [
    { label: "Code monétaire et financier, articles L112-1 et L112-2 (Légifrance)", url: CMF },
    { label: "Code civil, article 1195 (Légifrance)", url: CODE_CIVIL },
    { label: "Indexer un contrat (INSEE)", url: INSEE_INDEXER },
    { label: "Indice de prix de production, carton ondulé et emballages en papier ou carton, série 010764913 (INSEE)", url: SERIE_CARTON },
    { label: "Indice de prix de production, matières plastiques de base, série 010764925 (INSEE)", url: SERIE_PLASTIQUES },
  ],
  related: [
    { href: "/guides/formule-revision-prix-indice-insee", label: "formule de révision des prix" },
    { href: "/outils/revision-prix", label: "calculateur de révision de prix" },
    { href: "/prix", label: "prix officiels de plus de 70 matières" },
  ],
  cta: {
    title: "Le prix officiel de vos matières, chaque mois",
    text: "ShiftScope suit chaque mois les indices de prix des matières que vous achetez, vous signale toute variation de plus de 10 % sur 3 mois et vous donne les valeurs à appliquer dans vos clauses d'indexation.",
  },
};
