import type { Guide } from "@/lib/guides";

const INSEE_INDEXER = "https://www.insee.fr/fr/information/1300606";
const CMF = "https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006072026";
const SERIE_ACIER = "https://www.insee.fr/fr/statistiques/serie/010764962";
const SERIE_PVC = "https://www.insee.fr/fr/statistiques/serie/010763821";

/**
 * Formule de révision et indexation des prix sur les indices INSEE, relue le 14/11/2026 :
 * page INSEE « Indexer un contrat » (mise à jour le 17/04/2024), articles L112-1 et L112-2 du code monétaire et financier,
 * séries INSEE de l'acier (010764962) et du PVC (010763821). Exemple de calcul sur les valeurs de l'indice acier publiées
 * sur /prix/acier (octobre 2025 : 96,4 ; septembre 2026 : 107,9).
 */
export const REVISION_PRIX: Guide = {
  slug: "formule-revision-prix-indice-insee",
  title: "Formule de révision des prix : indexer un contrat d'achat sur les indices INSEE",
  seoTitle: "Formule de révision des prix : indices INSEE",
  description:
    "Formule de révision des prix : choisir l'indice INSEE, rédiger la clause, calculer la révision, coefficient de raccordement. Exemple sur l'acier.",
  targets: ["formule de révision des prix", "indexation des prix", "clause d'indexation", "indice insee contrat", "coefficient de raccordement insee"],
  published: "2026-11-14",
  updated: "2026-11-27",
  themeSlug: "achats-commerce-international",
  intro: [
    {
      type: "p",
      text: "**Une formule de révision des prix fait évoluer le prix d'un contrat en fonction d'un indice officiel, le plus souvent un indice de l'INSEE, au lieu de le renégocier à chaque hausse ou baisse des matières.** Elle protège les deux parties : le fournisseur répercute la hausse de ses coûts, l'acheteur profite automatiquement des baisses.",
    },
    {
      type: "p",
      text: "Entre entreprises, **le choix de l'indice et de la formule est libre**, dans deux limites fixées par le code monétaire et financier : l'indice doit avoir un **lien direct avec l'objet du contrat ou l'activité d'une des parties**, et la formule ne doit pas mesurer la variation de l'indice sur une période plus longue que l'intervalle entre deux révisions. Ce guide explique comment choisir l'indice, rédiger la clause et faire le calcul, avec un exemple sur l'acier.",
    },
  ],
  essentiel: {
    concerne: "Les acheteurs et les fournisseurs de PME industrielles qui signent des contrats de plusieurs mois sur des matières, des pièces ou de l'énergie dont le prix varie.",
    quand: "À la signature du contrat ou à son renouvellement ; la révision s'applique ensuite à chaque échéance prévue (mois, trimestre, année).",
    quoiFaire: "Choisir un indice INSEE lié à la matière, fixer la valeur de départ, une partie fixe, la fréquence et la série de remplacement, puis suivre l'indice chaque mois.",
    risque: "Une clause fondée sur un indice sans lien avec le contrat est interdite ; une période de variation plus longue que l'intervalle entre révisions est réputée non écrite.",
  },
  quiz: {
    rule: "any",
    questions: [
      "Avez-vous des contrats d'achat ou de vente de plus de six mois à prix ferme ?",
      "Une matière (acier, plastique, papier, cuivre, énergie) pèse-t-elle lourd dans le prix de ces contrats ?",
    ],
    yes: "Une formule de révision des prix vous est utile : elle évite de renégocier à chaque variation et appuie chaque hausse ou baisse sur un chiffre officiel.",
    no: "Une clause d'indexation n'est pas prioritaire pour vous. Elle le deviendra si vous signez des contrats longs sur des matières dont le prix varie.",
  },
  sections: [
    {
      id: "principe",
      title: "Le principe : le prix suit un indice officiel",
      blocks: [
        { type: "p", text: "L'INSEE donne la règle de base : le prix réévalué est égal au prix initial multiplié par la valeur de l'indice à la date de révision, divisée par sa valeur à la date initiale du contrat ([INSEE, Indexer un contrat](" + INSEE_INDEXER + "))." },
        {
          type: "quote",
          text: "La responsabilité du choix des indices et des formules d'indexation dans les contrats incombe aux seuls cocontractants.",
          cite: "INSEE, Indexer un contrat",
          url: INSEE_INDEXER,
        },
        { type: "p", text: "En pratique, la plupart des contrats industriels utilisent une formule avec une **partie fixe**, qui représente ce qui ne dépend pas de la matière (main-d'œuvre, frais, marge), et une **partie indexée**, qui suit l'indice :" },
        { type: "note", text: "P = P0 × (a + b × I / I0), avec P le prix révisé, P0 le prix de départ, I la valeur de l'indice à la date de révision, I0 sa valeur à la date de départ, a la partie fixe et b la partie indexée (a + b = 1)." },
        { type: "p", text: "Si plusieurs postes pèsent dans le coût (par exemple l'acier et l'énergie), la partie indexée se découpe en plusieurs termes, chacun avec son indice et son poids : P = P0 × (a + b × Acier / Acier0 + c × Énergie / Énergie0)." },
      ],
    },
    {
      id: "choisir-indice",
      title: "Choisir le bon indice INSEE",
      blocks: [
        { type: "p", text: "Pour les matières industrielles, deux familles de séries de l'INSEE servent le plus :" },
        {
          type: "list",
          items: [
            "les **indices de prix de production de l'industrie (IPPI)**, base 100 en 2021, par produit : produits sidérurgiques, PVC, papier et carton, électricité… Ils mesurent le prix de vente des producteurs ;",
            "les **cours des matières premières importées**, par exemple le cuivre ou l'aluminium cotés à la Bourse des métaux de Londres, convertis en euros.",
          ],
        },
        { type: "p", text: "Prenez l'indice **le plus proche de ce que vous achetez réellement**, mais assez large pour être publié durablement. Chaque série a un identifiant à 9 chiffres (« idbank ») : notez-le dans le contrat. Par exemple, l'indice des produits sidérurgiques de base porte l'identifiant [010764962](" + SERIE_ACIER + ") et celui du PVC l'identifiant [010763821](" + SERIE_PVC + ")." },
        { type: "p", text: "Le prix officiel de chaque matière, ses variations sur 3 et 12 mois et l'identifiant de la série sont publiés sur les pages prix de ShiftScope, par exemple [prix de l'acier](/prix/acier), [prix du PVC](/prix/pvc), [prix du cuivre](/prix/cuivre) ou [prix de l'aluminium](/prix/aluminium)." },
      ],
    },
    {
      id: "regles",
      title: "Les deux règles légales à respecter",
      blocks: [
        { type: "p", text: "Le [code monétaire et financier](" + CMF + ") encadre les clauses d'indexation dans tous les contrats :" },
        {
          type: "list",
          items: [
            "**Article L112-2 : un indice en lien avec le contrat.** Une clause fondée sur le SMIC, sur le niveau général des prix ou des salaires, ou sur le prix de biens sans relation directe avec l'objet du contrat ou l'activité d'une des parties est interdite. Un contrat de pièces en acier indexé sur l'indice de l'acier est valable ; indexé sur l'inflation générale, il ne l'est pas.",
            "**Article L112-1 : pas de distorsion de période.** Une clause qui mesure la variation de l'indice sur une période plus longue que l'intervalle entre deux révisions est réputée non écrite. Une révision trimestrielle compare donc l'indice sur un trimestre, pas sur un an.",
          ],
        },
        { type: "p", text: "Les marchés publics ont leurs propres règles de prix révisables (articles R2112-13 et R2112-14 du code de la commande publique) : si vous vendez à des acheteurs publics, suivez la formule prévue par le marché." },
      ],
    },
    {
      id: "exemple",
      title: "Exemple de calcul sur l'acier",
      blocks: [
        { type: "p", text: "Une PME de mécanique achète des tôles à 1 000 € la tonne, avec un contrat signé en octobre 2025 et révisé chaque année. La clause prévoit 15 % de partie fixe et 85 % indexés sur l'indice des produits sidérurgiques de base." },
        {
          type: "table",
          head: ["Élément", "Valeur"],
          rows: [
            ["Prix de départ P0", "1 000 € la tonne"],
            ["Indice de départ I0 (octobre 2025)", "96,4"],
            ["Indice à la révision I (septembre 2026)", "107,9"],
            ["Variation de l'indice", "+11,9 %"],
            ["Calcul", "1 000 × (0,15 + 0,85 × 107,9 / 96,4)"],
            ["Prix révisé P", "1 101,40 € la tonne (+10,1 %)"],
          ],
        },
        { type: "p", text: "Sans partie fixe, le prix aurait suivi tout l'indice et serait passé à 1 119,29 € la tonne. La partie fixe amortit les variations, à la hausse comme à la baisse. Valeurs de l'indice reprises de la [page prix de l'acier](/prix/acier) : vérifiez toujours la dernière valeur publiée, l'IPPI pouvant être révisé." },
        { type: "p", text: "Pour faire ce calcul sur vos propres chiffres, avec les valeurs officielles de plus de 70 indices : [calculateur gratuit de révision de prix](/outils/revision-prix)." },
      ],
    },
    {
      id: "rediger",
      title: "Rédiger la clause : les points à ne pas oublier",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Nommer l'indice sans ambiguïté", text: "Libellé exact, identifiant INSEE à 9 chiffres et base (par exemple base 100 en 2021)." },
            { title: "Fixer la valeur de départ", text: "Le mois de référence I0 : celui de l'offre, de la commande ou de la signature, à écrire en toutes lettres." },
            { title: "Choisir le mois de l'indice à la révision", text: "Les indices paraissent avec un décalage : prévoyez le dernier indice publié à la date de révision, ou celui d'un mois précis." },
            { title: "Définir la partie fixe et la fréquence", text: "Partie fixe (souvent entre 10 et 30 %), révision mensuelle, trimestrielle ou annuelle, sans distorsion de période." },
            { title: "Prévoir un seuil et un plafond si besoin", text: "Pas de révision sous 2 ou 3 % de variation, ou un plafond de hausse : c'est à négocier." },
            { title: "Prévoir l'indice de remplacement", text: "Si la série est arrêtée ou change de base, la série qui lui succède s'applique avec son coefficient de raccordement." },
          ],
        },
      ],
    },
    {
      id: "changement-base",
      title: "Changement de base et série arrêtée",
      blocks: [
        { type: "p", text: "L'INSEE change régulièrement la base de ses indices (aujourd'hui base 100 en 2021 pour les prix de production de l'industrie) et arrête parfois des séries. La série arrêtée indique alors en général une **série qui lui succède et un coefficient de raccordement** ([INSEE, Indexer un contrat](" + INSEE_INDEXER + "))." },
        { type: "p", text: "Le calcul devient : prix révisé = prix initial × valeur de la nouvelle série × coefficient de raccordement / valeur initiale de l'ancienne série. Si le contrat ne prévoit rien et que l'INSEE ne désigne pas de série de remplacement, les parties doivent s'accorder sur une nouvelle série par avenant." },
      ],
    },
    {
      // Ajouté le 27/11/2026 : recherche « tableau coefficient de raccordement indices insee » (Search Console, 9e position).
      id: "coefficient-raccordement",
      title: "Coefficient de raccordement INSEE : calcul et tableau d'exemple",
      blocks: [
        { type: "p", text: "**Le coefficient de raccordement permet de continuer un calcul de révision quand l'indice du contrat change de base ou est remplacé par une nouvelle série.** Il convertit les valeurs de la nouvelle série dans l'échelle de l'ancienne, pour que la formule du contrat reste comparable d'un bout à l'autre." },
        { type: "p", text: "**Utilisez d'abord le coefficient publié par l'INSEE** : il figure avec la série arrêtée ou avec la série qui lui succède, sur la page de la série à son identifiant à 9 chiffres ([INSEE, Indexer un contrat](" + INSEE_INDEXER + ")). S'il n'est pas publié, il se calcule sur un mois où les deux séries existent : **coefficient = valeur de l'ancienne série / valeur de la nouvelle série, pour le même mois**. Notez dans le contrat ou l'avenant le mois retenu et le nombre de décimales." },
        {
          type: "table",
          head: ["Étape", "Calcul", "Résultat (exemple fictif)"],
          rows: [
            ["1. Mois commun aux deux séries", "Ancienne série : 118,0 · nouvelle série : 100,4", "—"],
            ["2. Coefficient de raccordement", "118,0 / 100,4", "1,1753"],
            ["3. Nouvelle série au mois de révision", "Valeur publiée par l'INSEE", "104,0"],
            ["4. Valeur ramenée dans l'ancienne échelle", "104,0 × 1,1753", "122,23"],
            ["5. Prix révisé (contrat à 1 000 €, indice de départ 110,0)", "1 000 € × 122,23 / 110,0", "1 111,19 €"],
          ],
        },
        { type: "note", text: "Les valeurs de ce tableau sont fictives et servent seulement à montrer le calcul. Pour un vrai contrat, prenez les valeurs et le coefficient publiés par l'INSEE pour votre série. Si la formule a une partie fixe (P = P0 × (a + b × I / I0)), le coefficient ne s'applique qu'à la partie indexée." },
      ],
    },
  ],
  faq: [
    { q: "Qu'est-ce qu'une formule de révision des prix ?", a: "C'est une clause qui fait évoluer le prix d'un contrat selon un indice officiel, souvent un indice de l'INSEE. La forme la plus courante est P = P0 × (a + b × I / I0) : une partie fixe a, et une partie b qui suit la variation de l'indice entre la date de départ et la date de révision." },
    { q: "Quel indice INSEE choisir pour indexer un contrat d'achat ?", a: "L'indice le plus proche de ce que vous achetez : pour les matières industrielles, un indice de prix de production de l'industrie (IPPI) par produit, ou le cours d'une matière première importée (cuivre, aluminium). L'indice doit avoir un lien direct avec l'objet du contrat ou l'activité d'une des parties (article L112-2 du code monétaire et financier)." },
    { q: "Peut-on indexer un contrat sur l'inflation ?", a: "Pas entre entreprises, en règle générale : l'article L112-2 du code monétaire et financier interdit les clauses fondées sur le niveau général des prix ou des salaires, ou sur le SMIC, quand elles n'ont pas de relation directe avec l'objet du contrat ou l'activité d'une des parties." },
    { q: "Pourquoi prévoir une partie fixe dans la formule ?", a: "Parce qu'une partie du prix ne dépend pas de la matière : main-d'œuvre, frais, marge. La partie fixe, souvent entre 10 et 30 %, évite que tout le prix suive l'indice et amortit les variations à la hausse comme à la baisse." },
    { q: "Que faire si l'INSEE arrête l'indice prévu au contrat ?", a: "La série arrêtée indique en général une série qui lui succède et un coefficient de raccordement : le calcul continue avec la nouvelle série multipliée par ce coefficient. Sinon, les parties doivent choisir ensemble une nouvelle série par avenant. Le plus sûr est de prévoir ce cas dans la clause." },
    { q: "Comment calculer un coefficient de raccordement INSEE ?", a: "Prenez d'abord celui que publie l'INSEE avec la série. À défaut, divisez la valeur de l'ancienne série par celle de la nouvelle série pour un même mois où les deux existent. Multipliez ensuite chaque nouvelle valeur par ce coefficient pour la ramener dans l'échelle de l'ancienne série et continuer le calcul de révision." },
    { q: "Où trouver la valeur d'un indice INSEE ?", a: "Sur insee.fr, chaque série a une page à son identifiant à 9 chiffres. ShiftScope publie aussi, pour plus de 70 matières, la dernière valeur officielle, les variations sur 3 et 12 mois et l'identifiant de la série, sur ses pages prix." },
  ],
  sources: [
    { label: "Indexer un contrat (INSEE, mise à jour du 17 avril 2024)", url: INSEE_INDEXER },
    { label: "Code monétaire et financier, articles L112-1 et L112-2 (Légifrance)", url: CMF },
    { label: "Indice de prix de production de l'industrie française, produits sidérurgiques de base, série 010764962 (INSEE)", url: SERIE_ACIER },
    { label: "Indice de prix de production de l'industrie française, PVC et mélanges à base de PVC, série 010763821 (INSEE)", url: SERIE_PVC },
  ],
  related: [
    { href: "/prix", label: "prix officiels de plus de 70 matières" },
    { href: "/guides/clause-indexation-prix-modele", label: "modèle de clause d'indexation" },
    { href: "/guides/indice-insee-acier", label: "indice acier INSEE" },
    { href: "/prix/acier", label: "prix de l'acier" },
    { href: "/veille-reglementaire/achats-commerce-international", label: "veille achats et commerce international" },
  ],
  cta: {
    title: "Le prix officiel de vos matières, chaque mois",
    text: "ShiftScope suit plus de 70 indices et cours officiels (INSEE, Commission européenne, office statistique allemand). Indiquez vos matières : vous voyez leur évolution, les événements qui peuvent les faire bouger et le bon moment pour renégocier.",
  },
};
