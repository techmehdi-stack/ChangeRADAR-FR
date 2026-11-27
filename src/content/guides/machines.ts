import type { Guide } from "@/lib/guides";

const CONSO = "https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:02023R1230-20260727";

/**
 * Règlement (UE) 2023/1230 (machines), relu dans la version consolidée du 27 juillet 2026 sur EUR-Lex
 * (modifié par les règlements 2024/2748 et 2026/1744 ; dates corrigées par le rectificatif JO L 169 du 4.7.2023).
 */
export const MACHINES: Guide = {
  slug: "reglement-machines-2023-1230",
  title: "Règlement machines (UE) 2023/1230 : ce qui change le 20 janvier 2027 pour les fabricants et les utilisateurs",
  seoTitle: "Règlement machines UE : sécurité des machines",
  description:
    "Règlement machines (UE) 2023/1230 : applicable le 20 janvier 2027, il remplace la directive 2006/42/CE. Notice numérique, cybersécurité, modifications.",
  targets: ["règlement machines", "règlement (ue) 2023/1230", "nouveau règlement machines", "directive machines 2006/42/ce", "règlement européen sécurité des machines"],
  published: "2026-11-12",
  updated: "2026-11-17",
  themeSlug: "environnement-qhse",
  intro: [
    {
      type: "p",
      text: "**Le règlement machines est le règlement (UE) 2023/1230 du 14 juin 2023 : c'est le règlement européen sur la sécurité des machines.** Il fixe les exigences de santé et de sécurité pour concevoir et construire les machines, les produits connexes (composants de sécurité, accessoires de levage, chaînes, câbles et sangles…) et les quasi-machines vendus ou mis en service dans l'Union. Il remplace la directive machines 2006/42/CE.",
    },
    {
      type: "p",
      text: "Il s'applique **à partir du 20 janvier 2027** et, comme tout règlement, directement en France, sans loi de transposition. Les principales nouveautés pour une PME : la notice d'instructions peut être numérique, la machine doit être protégée contre la corruption de ses logiciels et de ses données, et une entreprise qui modifie substantiellement une machine en devient le fabricant.",
    },
  ],
  essentiel: {
    concerne: "Les fabricants, importateurs et distributeurs de machines, de quasi-machines et de produits connexes, et toute entreprise qui construit une machine pour son propre usage ou qui modifie substantiellement une machine.",
    quand: "Applicable le 20 janvier 2027. La directive 2006/42/CE est abrogée à la même date ; les machines mises sur le marché avant restent vendables.",
    quoiFaire: "Repérer vos machines visées par l'annexe I, mettre à jour documentation technique et déclarations, préparer la notice numérique, vérifier la protection des logiciels de sécurité.",
    risque: "Sanctions fixées par chaque État membre, effectives, proportionnées et dissuasives, et pouvant être pénales pour les infractions graves (article 50).",
  },
  quiz: {
    rule: "any",
    questions: [
      "Fabriquez-vous des machines, des quasi-machines ou des équipements interchangeables vendus dans l'Union ?",
      "Fabriquez-vous des composants de sécurité, des accessoires de levage, des chaînes, câbles ou sangles ?",
      "Construisez-vous des machines pour votre propre usine, ou modifiez-vous des machines existantes (ajout de protecteurs, changement du système de commande) ?",
      "Importez-vous ou revendez-vous des machines fabriquées par d'autres ?",
    ],
    yes: "Le règlement machines vous concerne à partir du 20 janvier 2027. Vos obligations dépendent de votre rôle : fabricant, importateur, distributeur, ou entreprise qui modifie substantiellement une machine et devient alors son fabricant.",
    no: "Le règlement machines ne vous concerne probablement pas comme fabricant. Pour les machines que vous utilisez, ce sont les règles de sécurité au travail qui s'appliquent, et vos fournisseurs devront livrer des machines conformes au nouveau règlement.",
  },
  sections: [
    {
      id: "qui-est-concerne",
      title: "Qui est concerné par le règlement machines ?",
      blocks: [
        { type: "p", text: "Le règlement couvre les machines et cinq familles de produits connexes : équipements interchangeables, composants de sécurité, accessoires de levage, chaînes, câbles et sangles, dispositifs amovibles de transmission mécanique. Il couvre aussi les quasi-machines ([article 2](" + CONSO + "))." },
        {
          type: "table",
          head: ["Votre rôle", "Ce que le règlement vous demande"],
          rows: [
            ["**Fabricant** de machines ou de produits connexes, y compris sous votre marque", "Conception conforme à l'annexe III, documentation technique, évaluation de la conformité, déclaration UE de conformité et marquage CE (article 10)."],
            ["**Fabricant de quasi-machines**", "Documentation technique de l'annexe IV, partie B, déclaration UE d'incorporation et notice d'assemblage (articles 11 et 22)."],
            ["**Entreprise qui construit une machine pour son propre usage**", "Elle est fabricant au sens du règlement (article 3, point 18) : mêmes obligations que pour une machine vendue."],
            ["**Importateur**", "Ne mettre sur le marché que des machines conformes et vérifier que le fabricant a fait son travail : évaluation de la conformité, documentation, marquage CE (article 13)."],
            ["**Distributeur**", "Vérifier le marquage CE et les documents qui accompagnent la machine (article 15)."],
          ],
        },
        { type: "note", text: "Pour les machines que vous utilisez dans votre atelier sans les modifier, ce sont les règles de sécurité au travail (code du travail) qui s'appliquent, pas le règlement machines." },
      ],
    },
    {
      id: "calendrier",
      title: "Le calendrier du règlement machines",
      blocks: [
        {
          type: "table",
          head: ["Date", "Ce qui change", "Article"],
          rows: [
            ["29 juin 2023", "Publication au Journal officiel de l'Union européenne (JO L 165).", "—"],
            ["20 janvier 2024", "Règles sur les organismes notifiés.", "art. 54"],
            ["20 octobre 2026", "Date limite pour que les États membres notifient leur régime de sanctions.", "art. 50 et 54"],
            ["**20 janvier 2027**", "**Application du règlement. Abrogation de la directive 2006/42/CE.**", "art. 51 et 54"],
          ],
        },
        { type: "p", text: "Les dates du texte publié en juin 2023 (14 janvier 2027) ont été corrigées par un rectificatif publié au Journal officiel du 4 juillet 2023 : la date à retenir est bien le **20 janvier 2027**." },
        {
          type: "quote",
          text: "Les États membres n'empêchent pas la mise à disposition sur le marché des produits qui ont été mis sur le marché conformément à la directive 2006/42/CE avant le 20 janvier 2027.",
          cite: "Règlement (UE) 2023/1230 consolidé, article 52",
          url: CONSO,
        },
      ],
    },
    {
      id: "machines-a-risque",
      title: "Machines à haut risque : l'annexe I et l'évaluation de la conformité",
      blocks: [
        { type: "p", text: "La procédure d'évaluation de la conformité dépend de la catégorie de la machine ([article 25](" + CONSO + ")) :" },
        {
          type: "table",
          head: ["Catégorie", "Exemples", "Procédure"],
          rows: [
            ["**Annexe I, partie A**", "Dispositifs amovibles de transmission mécanique et leurs protecteurs, ponts élévateurs pour véhicules, machines portatives de fixation à charge explosive, composants et systèmes de sécurité à comportement auto-évolutif (apprentissage automatique)", "Organisme notifié obligatoire : examen UE de type, assurance complète de la qualité ou vérification à l'unité."],
            ["**Annexe I, partie B**", "Scies circulaires et à ruban pour le bois ou la viande, dégauchisseuses, raboteuses, toupies et autres machines de l'annexe", "Contrôle interne possible seulement si la machine suit entièrement les normes harmonisées ; sinon, organisme notifié."],
            ["**Toutes les autres machines**", "La grande majorité des machines industrielles", "Contrôle interne de la production (module A) par le fabricant."],
          ],
        },
        { type: "p", text: "Les certificats d'examen CE de type délivrés sous la directive 2006/42/CE restent valides jusqu'à leur expiration (article 52)." },
      ],
    },
    {
      id: "nouveautes",
      title: "Les nouveautés par rapport à la directive machines",
      blocks: [
        {
          type: "list",
          items: [
            "**Notice d'instructions numérique** : elle est permise, à condition d'indiquer sur la machine comment y accéder, de pouvoir l'imprimer et la télécharger, et de la garder en ligne au moins dix ans. Le client professionnel peut demander une version papier gratuite, envoyée sous un mois (article 10, paragraphe 7).",
            "**Protection contre la corruption** : le raccordement d'un autre appareil, y compris à distance, ne doit pas créer de situation dangereuse. Les logiciels et données essentiels à la sécurité doivent être protégés contre une corruption accidentelle ou volontaire (annexe III, point 1.1.9).",
            "**Modification substantielle** : une modification non prévue par le fabricant, physique ou numérique, qui crée un nouveau danger ou augmente le risque, fait de son auteur le fabricant (article 18).",
            "**Intelligence artificielle** : les composants et systèmes de sécurité qui apprennent seuls entrent dans l'annexe I, partie A, avec un organisme notifié obligatoire. Le règlement (UE) 2026/1744 relie en outre ces exigences à celles du règlement européen sur l'IA.",
            "**Documentation** : documentation technique et déclaration UE de conformité tenues au moins dix ans à la disposition des autorités (article 10, paragraphe 3).",
          ],
        },
      ],
    },
    {
      id: "modification-substantielle",
      title: "Modifier une machine : quand devient-on fabricant ?",
      blocks: [
        { type: "p", text: "C'est le point qui concerne le plus d'usines. Une **modification substantielle** est une modification d'une machine déjà en service, par des moyens physiques ou numériques, qui n'était pas prévue par le fabricant et qui crée un nouveau danger ou augmente un risque existant, au point d'exiger de nouveaux protecteurs touchant au système de commande de sécurité, ou d'autres mesures de protection ([article 3, point 16](" + CONSO + "))." },
        {
          type: "quote",
          text: "Une personne physique ou morale qui apporte une modification substantielle à une machine ou à un produit connexe est considérée comme un fabricant aux fins du présent règlement",
          cite: "Règlement (UE) 2023/1230 consolidé, article 18",
          url: CONSO,
        },
        { type: "p", text: "L'entreprise qui réaménage une ligne, change un automate de sécurité ou ajoute une fonction automatique doit donc évaluer les risques et, si la modification est substantielle, refaire l'évaluation de la conformité, la déclaration et le marquage CE de la machine concernée." },
      ],
    },
    {
      id: "que-faire",
      title: "Que faire avant le 20 janvier 2027 ?",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Lister vos machines et votre rôle pour chacune", text: "Fabricant, fabricant pour usage propre, importateur, distributeur, ou entreprise qui modifie des machines." },
            { title: "Vérifier l'annexe I", text: "Une machine de la partie A ou B peut demander un organisme notifié : prenez rendez-vous tôt." },
            { title: "Mettre à jour la documentation technique", text: "Nouvelle référence au règlement (UE) 2023/1230 dans les déclarations UE de conformité et d'incorporation, conservation dix ans." },
            { title: "Préparer la notice numérique", text: "Accès indiqué sur la machine, version imprimable et téléchargeable, papier gratuit sur demande sous un mois." },
            { title: "Contrôler la protection des logiciels de sécurité", text: "Accès à distance, mises à jour, données de sécurité : protection contre la corruption et traces des interventions." },
            { title: "Encadrer les modifications de machines", text: "Une procédure interne pour évaluer chaque modification avant de la faire." },
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "Qu'est-ce que le règlement machines ?", a: "Le règlement (UE) 2023/1230 du 14 juin 2023 fixe les exigences de santé et de sécurité pour la conception et la construction des machines, des produits connexes et des quasi-machines mis sur le marché ou mis en service dans l'Union. Il remplace la directive machines 2006/42/CE." },
    { q: "Quand le règlement machines s'applique-t-il ?", a: "À partir du 20 janvier 2027, date à laquelle la directive 2006/42/CE est abrogée (articles 51 et 54, dates corrigées par le rectificatif du 4 juillet 2023). Les machines mises sur le marché conformément à la directive avant cette date peuvent continuer à être vendues (article 52)." },
    { q: "La notice d'instructions peut-elle être seulement numérique ?", a: "Oui. Le fabricant indique sur la machine comment y accéder, la propose dans un format imprimable et téléchargeable et la garde en ligne au moins dix ans. À la demande de l'utilisateur au moment de l'achat, il fournit gratuitement une version papier dans un délai d'un mois (article 10, paragraphe 7)." },
    { q: "Une entreprise qui modifie une machine devient-elle fabricant ?", a: "Oui, si la modification est substantielle : non prévue par le fabricant, physique ou numérique, elle crée un nouveau danger ou augmente un risque existant au point d'exiger de nouvelles mesures de protection. L'auteur de la modification a alors les obligations du fabricant pour cette machine (articles 3 et 18)." },
    { q: "Faut-il un organisme notifié avec le nouveau règlement machines ?", a: "Seulement pour les catégories de l'annexe I. Pour la partie A (dont les systèmes de sécurité à apprentissage automatique), l'organisme notifié est obligatoire. Pour la partie B, le contrôle interne reste possible si la machine suit entièrement les normes harmonisées. Les autres machines relèvent du contrôle interne de la production (article 25)." },
  ],
  sources: [
    { label: "Règlement (UE) 2023/1230 sur les machines, version consolidée du 27 juillet 2026 (EUR-Lex)", url: CONSO },
    { label: "Fiche du règlement, rectificatif et actes modificatifs (EUR-Lex)", url: "https://eur-lex.europa.eu/legal-content/FR/ALL/?uri=CELEX:32023R1230" },
  ],
  related: [
    { href: "/veille-reglementaire/environnement-qhse", label: "veille environnement et QHSE" },
    { href: "/guides/reach-reglement-substances-chimiques", label: "le règlement REACH" },
  ],
  cta: {
    title: "Normes harmonisées, actes délégués : suivez la suite du règlement machines",
    text: "ShiftScope lit chaque jour le Journal officiel de l'Union européenne et le Journal officiel français. Vous recevez les textes qui touchent vos machines et votre activité, avec la source et l'action à mener.",
  },
};
