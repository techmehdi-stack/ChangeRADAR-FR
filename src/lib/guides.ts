/**
 * Guides pratiques publics (articles de fond pour le référencement). Les métadonnées et la FAQ sont ici pour être
 * partagées entre la page, l'index des guides, le plan du site, llms.txt et les données structurées.
 * Chaque date et chaque chiffre d'un guide vient du texte officiel cité dans `source`.
 */
export type Guide = {
  slug: string;
  title: string;
  seoTitle: string;
  description: string;
  updated: string;
  /** Thème de veille auquel le guide est relié (pages /veille-reglementaire/<slug>). */
  themeSlug: string;
  source: { label: string; url: string };
  faq: Array<{ q: string; a: string }>;
};

export const GUIDES: Guide[] = [
  {
    slug: "ppwr-reglement-emballages",
    title: "PPWR : ce que le règlement européen sur les emballages change pour les PME industrielles",
    seoTitle: "PPWR : le règlement emballages pour les PME",
    description:
      "Règlement emballages (UE) 2025/40 : calendrier 2026-2040, PFAS, plastique recyclé, réemploi, obligations des fabricants et cas des microentreprises.",
    updated: "2026-11-11",
    themeSlug: "environnement-qhse",
    source: { label: "Règlement (UE) 2025/40 du 19 décembre 2024, Journal officiel de l'Union européenne du 22 janvier 2025 (EUR-Lex)", url: "https://eur-lex.europa.eu/eli/reg/2025/40/oj?locale=fr" },
    faq: [
      {
        q: "Qu'est-ce que le PPWR ?",
        a: "Le PPWR est le règlement (UE) 2025/40 relatif aux emballages et aux déchets d'emballages. Comme tout règlement européen, il s'applique directement en France, sans loi de transposition. Il fixe des exigences sur les substances présentes dans les emballages, leur recyclabilité, leur contenu en plastique recyclé, leur poids et leur volume, leur étiquetage et leur réemploi.",
      },
      {
        q: "Depuis quand le PPWR s'applique-t-il ?",
        a: "Le règlement a été publié au Journal officiel de l'Union européenne le 22 janvier 2025 et il est applicable depuis le 12 août 2026 (article 71). Plusieurs obligations ont des dates plus tardives : étiquetage harmonisé à partir du 12 août 2028, recyclabilité, contenu recyclé, réduction du poids et du volume, formats interdits et objectifs de réemploi à partir du 1er janvier 2030.",
      },
      {
        q: "Les PFAS sont-ils interdits dans les emballages alimentaires ?",
        a: "Depuis le 12 août 2026, les emballages destinés à entrer en contact avec des denrées alimentaires ne peuvent plus être mis sur le marché s'ils atteignent l'une de ces valeurs : 25 ppb pour un PFAS mesuré par analyse ciblée, 250 ppb pour la somme des PFAS mesurés par analyse ciblée, ou 50 ppm pour l'ensemble des PFAS, polymères compris (article 5, paragraphe 5).",
      },
      {
        q: "Quelle part de plastique recyclé faudra-t-il en 2030 ?",
        a: "À partir du 1er janvier 2030 (ou trois ans après l'acte d'exécution sur la méthode de calcul, si c'est plus tard), la partie en plastique des emballages devra contenir au minimum 30 % de plastique recyclé pour les emballages sensibles au contact en PET, 10 % pour les emballages sensibles au contact dans un autre plastique, 30 % pour les bouteilles de boisson à usage unique et 35 % pour les autres emballages en plastique (article 7).",
      },
      {
        q: "Les microentreprises sont-elles exemptées du PPWR ?",
        a: "Pas en totalité. Le texte prévoit des aménagements : une microentreprise qui fait fabriquer ses emballages auprès d'un fournisseur établi dans l'Union n'est pas considérée comme le fabricant, c'est le fournisseur qui l'est (article 15, paragraphe 12) ; une microentreprise qui met à disposition au plus 1 000 kg d'emballages par an dans un État membre est exemptée des objectifs de réemploi (article 29, paragraphe 13).",
      },
    ],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug) ?? null;
export const guidesForTheme = (themeSlug: string) => GUIDES.filter((g) => g.themeSlug === themeSlug);

/** Date d'un guide en toutes lettres : « 11 novembre 2026 ». */
export const guideDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "UTC" });
