import type { Guide } from "@/lib/guides";

const CONSO = "https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:02023R1115-20260918";

/** Règlement (UE) 2023/1115 (EUDR), relu dans la version consolidée du 18 septembre 2026 sur EUR-Lex. */
export const EUDR: Guide = {
  slug: "eudr-reglement-deforestation",
  title: "EUDR : le règlement européen contre la déforestation expliqué aux PME",
  seoTitle: "EUDR : le règlement déforestation expliqué",
  description:
    "EUDR, règlement déforestation (UE) 2023/1115 : bois, soja, cacao, caoutchouc… Applicable le 30 décembre 2026, le 30 juin 2027 pour les petites entreprises.",
  targets: ["eudr", "règlement déforestation", "rdue", "règlement (ue) 2023/1115"],
  published: "2026-11-12",
  updated: "2026-11-12",
  themeSlug: "achats-commerce-international",
  intro: [
    {
      type: "p",
      text: "**L'EUDR (EU Deforestation Regulation) est le règlement (UE) 2023/1115 sur les produits associés à la déforestation et à la dégradation des forêts.** Il interdit de mettre sur le marché de l'Union, ou d'en exporter, sept produits de base et leurs dérivés s'ils ne sont pas « zéro déforestation » : bovins, cacao, café, palmier à huile, caoutchouc, soja et bois.",
    },
    {
      type: "p",
      text: "Après deux reports, le règlement s'applique **à partir du 30 décembre 2026**, et **à partir du 30 juin 2027 pour les micro et petites entreprises** établies au 31 décembre 2024, sauf pour les produits du bois déjà couverts par l'ancien règlement bois (article 38).",
    },
  ],
  essentiel: {
    concerne: "Les entreprises qui mettent sur le marché de l'Union, transforment, revendent ou exportent du bois, du papier, du caoutchouc, du soja, de l'huile de palme, du cacao, du café, des bovins ou des produits qui en sont issus.",
    quand: "À partir du 30 décembre 2026 ; le 30 juin 2027 pour les micro et petites entreprises établies au 31 décembre 2024 (hors produits du bois de l'ancien règlement bois).",
    quoiFaire: "Repérer vos produits visés par code douanier, identifier votre rôle (opérateur, opérateur en aval, commerçant), demander les numéros de déclaration à vos fournisseurs et tout conserver 5 ans.",
    risque: "Sanctions fixées par chaque État membre : amende maximale d'au moins 4 % du chiffre d'affaires dans l'Union, confiscation, exclusion des marchés publics jusqu'à 12 mois (article 25).",
  },
  quiz: {
    rule: "all",
    questions: [
      "Achetez-vous, transformez-vous ou vendez-vous du bois, du papier ou carton, du caoutchouc naturel, du soja, de l'huile de palme, du cacao, du café, de la viande bovine, ou des produits qui en contiennent (meubles, caisses en bois, pneus, chocolat…) ?",
      "Ces produits sont-ils mis sur le marché de l'Union ou exportés par votre entreprise ?",
    ],
    yes: "L'EUDR vous concerne. Vos obligations dépendent de votre rôle : diligence raisonnée si vous mettez le produit le premier sur le marché, sinon conservation pendant 5 ans des informations sur vos fournisseurs et vos clients.",
    partial: "Vous manipulez des produits visés : vérifiez avec vos fournisseurs et vos clients qui les met sur le marché. Si c'est vous, l'EUDR s'applique.",
    no: "L'EUDR ne vous concerne probablement pas. Vérifiez tout de même vos emballages et palettes en bois, visés dans certaines conditions par l'annexe I.",
  },
  sections: [
    {
      id: "produits",
      title: "Quels produits sont concernés par l'EUDR ?",
      blocks: [
        { type: "p", text: "L'annexe I liste les produits par code douanier. Elle couvre les sept produits de base et de nombreux produits transformés ([article 1er et annexe I](" + CONSO + ")) :" },
        {
          type: "table",
          head: ["Produit de base", "Exemples de produits visés"],
          rows: [
            ["Bois", "Bois sciés, meubles en bois, papiers et cartons, caisses et cageots en bois"],
            ["Caoutchouc", "Caoutchouc naturel, pneumatiques neufs"],
            ["Soja", "Fèves, farine et huile de soja"],
            ["Palmier à huile", "Huile de palme et ses fractions"],
            ["Cacao", "Fèves, pâte, beurre et poudre de cacao, chocolat"],
            ["Café", "Café, même torréfié ou décaféiné"],
            ["Bovins", "Animaux vivants, viandes, abats"],
          ],
        },
        { type: "note", text: "Les emballages utilisés seulement pour soutenir, protéger ou porter un autre produit sont exclus dans certaines conditions : lisez la rédaction exacte de l'annexe I pour vos codes." },
      ],
    },
    {
      id: "conditions",
      title: "Les trois conditions pour mettre un produit sur le marché",
      blocks: [
        { type: "p", text: "Un produit visé n'est mis sur le marché, mis à disposition ou exporté que si les trois conditions suivantes sont remplies ([article 3](" + CONSO + ")) :" },
        { type: "list", ordered: true, items: ["il est **zéro déforestation** : produit sur des terres qui n'ont pas été déboisées **après le 31 décembre 2020** ;", "il a été produit **conformément à la législation du pays de production** ;", "il fait l'objet d'une **déclaration de diligence raisonnée** ou d'une déclaration simplifiée."] },
        {
          type: "quote",
          text: "Les produits de base en cause et les produits en cause ne sont pas mis sur le marché ou mis à disposition sur le marché ou exportés, à moins que toutes les conditions suivantes ne soient remplies",
          cite: "Règlement (UE) 2023/1115 consolidé, article 3",
          url: CONSO,
        },
      ],
    },
    {
      id: "calendrier",
      title: "Le calendrier de l'EUDR",
      blocks: [
        {
          type: "table",
          head: ["Date", "Ce qui change", "Texte"],
          rows: [
            ["9 juin 2023", "Publication du règlement (UE) 2023/1115.", "JOUE"],
            ["23 décembre 2024", "Premier report de l'application.", "Règlement (UE) 2024/3234"],
            ["23 décembre 2025", "Second report et simplifications (opérateurs en aval, petits producteurs).", "Règlement (UE) 2025/2650"],
            ["30 décembre 2026", "Application des obligations pour les opérateurs, opérateurs en aval et commerçants.", "art. 38"],
            ["30 juin 2027", "Application pour les micro et petites entreprises établies au 31 décembre 2024 (hors produits du bois de l'ancien règlement bois).", "art. 38"],
          ],
        },
      ],
    },
    {
      id: "qui-fait-quoi",
      title: "Opérateur, opérateur en aval, commerçant : qui fait quoi ?",
      blocks: [
        {
          type: "table",
          head: ["Votre rôle", "Vos obligations"],
          rows: [
            ["**Opérateur** : vous mettez le premier un produit visé sur le marché de l'Union, ou vous l'exportez", "Diligence raisonnée (collecte d'informations, géolocalisation des parcelles, analyse et atténuation du risque) et déclaration de diligence raisonnée avant la mise sur le marché (articles 4 et 8)."],
            ["**Micro ou petit opérateur primaire** : vous produisez vous-même la matière", "Une déclaration unique simplifiée dans le système d'information (article 4 bis)."],
            ["**Opérateur en aval** : vous transformez des produits déjà couverts par une déclaration", "Recueillir et conserver 5 ans les coordonnées de vos fournisseurs et clients, et les numéros de référence des déclarations quand le fournisseur est un opérateur (article 5)."],
            ["**Commerçant** : vous revendez sur le marché de l'Union", "Mêmes informations à recueillir et conserver 5 ans (article 5)."],
          ],
        },
        { type: "p", text: "Les opérateurs en aval et les commerçants **qui ne sont pas des PME** s'enregistrent en plus dans le système d'information européen avant de mettre les produits sur le marché (article 5, paragraphe 2)." },
      ],
    },
    {
      id: "sanctions",
      title: "Sanctions",
      blocks: [
        { type: "p", text: "Les sanctions sont fixées par chaque État membre ([article 25](" + CONSO + ")). Elles comprennent des amendes dont le montant maximal est, pour une entreprise, **d'au moins 4 % de son chiffre d'affaires annuel dans l'Union**, la confiscation des produits et des revenus, et une exclusion temporaire, jusqu'à douze mois, des marchés publics et des financements publics." },
      ],
    },
    {
      id: "que-faire",
      title: "Que faire dès maintenant ?",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Repérer vos produits visés par code douanier", text: "Bois, papier-carton, caoutchouc, soja, cacao, café, huile de palme et viande bovine : comparez vos codes à l'annexe I." },
            { title: "Déterminer votre rôle", text: "Opérateur, opérateur en aval ou commerçant : les obligations ne sont pas les mêmes." },
            { title: "Vérifier votre taille et votre date", text: "30 décembre 2026, ou 30 juin 2027 si vous êtes une micro ou petite entreprise établie au 31 décembre 2024." },
            { title: "Écrire à vos fournisseurs", text: "Demandez la géolocalisation des parcelles ou le numéro de référence de leur déclaration de diligence raisonnée." },
            { title: "Organiser l'archivage", text: "Fournisseurs, clients et numéros de déclaration, conservés au moins 5 ans." },
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "Qu'est-ce que l'EUDR ?", a: "L'EUDR (EU Deforestation Regulation) est le règlement (UE) 2023/1115. Il interdit de mettre sur le marché de l'Union ou d'exporter les bovins, le cacao, le café, l'huile de palme, le caoutchouc, le soja, le bois et leurs dérivés s'ils ne sont pas zéro déforestation, légaux dans le pays de production et couverts par une déclaration de diligence raisonnée." },
    { q: "Quand l'EUDR entre-t-il en application ?", a: "Après deux reports (règlements 2024/3234 et 2025/2650), les obligations s'appliquent à partir du 30 décembre 2026, et à partir du 30 juin 2027 pour les micro et petites entreprises établies au 31 décembre 2024, sauf pour les produits du bois déjà couverts par l'ancien règlement bois (article 38)." },
    { q: "Que veut dire « zéro déforestation » ?", a: "Un produit est zéro déforestation s'il provient de terres qui n'ont pas fait l'objet de déforestation après le 31 décembre 2020 ; pour le bois, il doit en plus avoir été récolté sans dégradation des forêts (article 2)." },
    { q: "Une PME qui achète du bois ou du carton en France est-elle concernée ?", a: "Oui, si elle met sur le marché ou revend des produits visés. Si ses fournisseurs sont eux-mêmes des opérateurs ou des opérateurs en aval, elle recueille et conserve pendant 5 ans leurs coordonnées, celles de ses clients et, quand le fournisseur est un opérateur, les numéros de référence des déclarations (article 5)." },
    { q: "Quelles sont les sanctions de l'EUDR ?", a: "Chaque État membre fixe les sanctions. Elles comprennent des amendes dont le maximum est, pour une entreprise, d'au moins 4 % de son chiffre d'affaires annuel dans l'Union, la confiscation des produits et des revenus, et une exclusion temporaire des marchés publics jusqu'à douze mois (article 25)." },
  ],
  sources: [
    { label: "Règlement (UE) 2023/1115 relatif aux produits associés à la déforestation, version consolidée du 18 septembre 2026 (EUR-Lex)", url: CONSO },
    { label: "Fiche du règlement et historique de ses modifications (EUR-Lex)", url: "https://eur-lex.europa.eu/legal-content/FR/ALL/?uri=CELEX:32023R1115" },
  ],
  related: [
    { href: "/veille-reglementaire/achats-commerce-international", label: "veille achats et commerce international" },
    { href: "/prix/panneaux-bois", label: "prix des panneaux de bois" },
    { href: "/prix/emballages-carton", label: "prix des emballages en carton" },
  ],
  cta: {
    title: "Les textes EUDR et ceux de vos fournisseurs, au même endroit",
    text: "ShiftScope suit les journaux officiels français et européen, et l'actualité de vos fournisseurs. Vous savez quand un texte touche vos matières et quand un fournisseur est en difficulté, avec la source et l'action à mener.",
  },
};
