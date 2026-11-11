import type { Guide } from "@/lib/guides";

const CONSO = "https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:02006R1907-20260622";

/** Règlement (CE) n° 1907/2006 (REACH), relu dans la version consolidée du 22 juin 2026 sur EUR-Lex. */
export const REACH: Guide = {
  slug: "reach-reglement-substances-chimiques",
  title: "Règlement REACH : ce que les PME industrielles doivent savoir sur les substances chimiques",
  seoTitle: "Règlement REACH : obligations des PME",
  description:
    "Règlement REACH (CE) 1907/2006 : enregistrement dès 1 tonne par an, substances SVHC à plus de 0,1 %, autorisation, restrictions et obligations des PME.",
  targets: ["reach", "règlement reach", "reach substances chimiques", "svhc"],
  published: "2026-11-12",
  updated: "2026-11-12",
  themeSlug: "environnement-qhse",
  intro: [
    {
      type: "p",
      text: "**REACH est le règlement (CE) n° 1907/2006 sur l'enregistrement, l'évaluation et l'autorisation des substances chimiques, ainsi que les restrictions applicables à ces substances.** Il s'applique dans toute l'Union européenne et il est géré par l'Agence européenne des produits chimiques (ECHA).",
    },
    {
      type: "p",
      text: "Son principe tient en une phrase : **« pas de données, pas de marché »** (article 5). Une substance fabriquée ou importée à 1 tonne ou plus par an doit être enregistrée avant d'être mise sur le marché.",
    },
  ],
  essentiel: {
    concerne: "Toute entreprise qui fabrique, importe ou utilise des produits chimiques, et tout fabricant ou importateur d'articles (pièces, emballages, produits finis).",
    quand: "En vigueur depuis 2007. La liste des substances très préoccupantes est mise à jour régulièrement : chaque ajout peut créer une obligation d'information.",
    quoiFaire: "Repérer vos achats hors Union, appliquer les fiches de données de sécurité, demander à vos fournisseurs les substances très préoccupantes présentes au-delà de 0,1 % et informer vos clients.",
    risque: "Sanctions fixées par chaque État membre, effectives, proportionnées et dissuasives (article 126), et substances interdites de marché faute d'enregistrement (article 5).",
  },
  quiz: {
    rule: "any",
    questions: [
      "Importez-vous des produits chimiques, des mélanges ou des matières depuis un pays hors de l'Union ?",
      "Utilisez-vous des produits chimiques dans votre production (peintures, solvants, huiles, colles, bains de traitement) ?",
      "Fabriquez-vous ou importez-vous des articles : pièces, composants, emballages ou produits finis ?",
    ],
    yes: "REACH vous concerne. Selon votre rôle : enregistrement dès 1 tonne par an pour vos importations hors Union, respect des fiches de données de sécurité, ou information de vos clients sur les substances très préoccupantes au-delà de 0,1 % dans vos articles.",
    no: "REACH vous concerne peu directement. Vos fournisseurs restent tenus de vous transmettre les informations utiles sur leurs produits.",
  },
  sections: [
    {
      id: "qui-est-concerne",
      title: "Qui est concerné par REACH ?",
      blocks: [
        { type: "p", text: "REACH ne vise pas que la chimie. Une PME peut être concernée de quatre façons :" },
        {
          type: "table",
          head: ["Votre rôle", "Ce que REACH vous demande"],
          rows: [
            ["**Fabricant ou importateur** d'une substance (telle quelle ou dans un mélange)", "Enregistrer la substance auprès de l'ECHA dès 1 tonne par an (article 6)."],
            ["**Utilisateur en aval** (vous utilisez des produits chimiques dans votre production)", "Appliquer les mesures de la fiche de données de sécurité, respecter les autorisations et restrictions."],
            ["**Producteur ou importateur d'articles** (pièces, emballages, produits finis)", "Notifier les substances très préoccupantes au-delà de certains seuils (article 7) et informer vos clients (article 33)."],
            ["**Distributeur**", "Transmettre les informations reçues (fiches de données de sécurité, informations sur les articles)."],
          ],
        },
        { type: "note", text: "Hors de l'Union, un fournisseur non européen ne s'enregistre pas lui-même : c'est l'importateur européen qui porte l'obligation, sauf s'il existe un représentant exclusif." },
      ],
    },
    {
      id: "enregistrement",
      title: "L'enregistrement : la règle du « pas de données, pas de marché »",
      blocks: [
        { type: "p", text: "Tout fabricant ou importateur d'une substance, telle quelle ou contenue dans un mélange, en quantités de **1 tonne ou plus par an**, soumet une demande d'enregistrement à l'ECHA ([article 6](" + CONSO + ")). Sans enregistrement, la substance ne peut être ni fabriquée ni mise sur le marché (article 5)." },
        {
          type: "quote",
          text: "des substances telles quelles ou contenues dans des mélanges ou des articles ne sont pas fabriquées dans la Communauté ou mises sur le marché si elles n'ont pas été enregistrées conformément aux dispositions pertinentes du présent titre, lorsque cela est exigé",
          cite: "Règlement (CE) n° 1907/2006, article 5",
          url: CONSO,
        },
        { type: "p", text: "Pour une PME qui achète ses matières en Europe, l'enregistrement est en principe fait en amont par le fabricant ou l'importateur. Le point de vigilance : **vos achats hors Union**, pour lesquels vous devenez l'importateur." },
      ],
    },
    {
      id: "articles-svhc",
      title: "Substances très préoccupantes (SVHC) dans vos articles : le seuil de 0,1 %",
      blocks: [
        { type: "p", text: "Les substances extrêmement préoccupantes (SVHC) sont identifiées sur la **liste des substances candidates** établie selon l'article 59. Deux obligations en découlent pour les articles." },
        { type: "list", items: ["**Informer vos clients** : tout fournisseur d'un article contenant une SVHC à plus de **0,1 % masse/masse** donne au destinataire les informations utiles à une utilisation sûre, avec au moins le nom de la substance (article 33).", "**Répondre aux consommateurs** : sur demande d'un consommateur, ces informations sont fournies gratuitement **dans les 45 jours** (article 33).", "**Notifier l'ECHA** : si une SVHC est présente à plus de 0,1 % et à plus de 1 tonne par an au total dans vos articles, vous la notifiez, sauf si l'exposition peut être exclue (article 7)."] },
        { type: "note", text: "La liste des substances candidates est complétée régulièrement. Chaque ajout peut créer une obligation d'information pour vos articles déjà en vente." },
      ],
    },
    {
      id: "autorisation-restriction",
      title: "Autorisation (annexe XIV) et restrictions (annexe XVII)",
      blocks: [
        { type: "p", text: "**Autorisation** : une substance inscrite à l'annexe XIV ne peut plus être mise sur le marché ni utilisée, sauf pour un usage autorisé ou exempté (article 56). C'est l'étape qui suit souvent l'inscription sur la liste des substances candidates." },
        { type: "p", text: "**Restriction** : une substance visée à l'annexe XVII, telle quelle ou dans un mélange ou un article, n'est fabriquée, mise sur le marché ou utilisée que si elle respecte les conditions de la restriction (article 67). Les restrictions visent des usages précis : un seuil dans les jouets, une interdiction dans un type de produit, etc." },
      ],
    },
    {
      id: "fds",
      title: "La fiche de données de sécurité (FDS)",
      blocks: [
        { type: "p", text: "Le fournisseur d'une substance ou d'un mélange dangereux transmet une **fiche de données de sécurité** établie selon l'annexe II (article 31). Pour une PME utilisatrice, c'est le document clé : il dit comment stocker, manipuler et protéger les salariés." },
        { type: "p", text: "Vérifiez que vous disposez de la FDS à jour pour chaque produit chimique utilisé, en français, et que les mesures qu'elle prévoit sont appliquées dans vos ateliers." },
      ],
    },
    {
      id: "sanctions",
      title: "Contrôles et sanctions",
      blocks: [
        { type: "p", text: "Les sanctions sont fixées par chaque État membre ; elles doivent être « effectives, proportionnées et dissuasives » (article 126)." },
      ],
    },
    {
      id: "que-faire",
      title: "Que faire dès maintenant ?",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Lister vos produits chimiques et leurs fournisseurs", text: "Pour chacun : FDS à jour, pays d'origine, quantité achetée par an." },
            { title: "Repérer vos importations hors Union", text: "Au-delà de 1 tonne par an d'une substance, l'enregistrement vous revient si personne ne l'a fait pour vous." },
            { title: "Interroger vos fournisseurs sur les SVHC", text: "Demandez s'ils contiennent une substance de la liste candidate à plus de 0,1 %, et gardez les réponses." },
            { title: "Préparer la réponse aux clients", text: "Une fiche par article concerné, prête à envoyer, et un délai de 45 jours pour les consommateurs." },
            { title: "Suivre les mises à jour", text: "Ajouts à la liste candidate, nouvelles inscriptions à l'annexe XIV, nouvelles restrictions de l'annexe XVII." },
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "Qu'est-ce que le règlement REACH ?", a: "REACH est le règlement (CE) n° 1907/2006 sur l'enregistrement, l'évaluation et l'autorisation des substances chimiques, ainsi que les restrictions applicables à ces substances. Il s'applique dans toute l'Union européenne et il est géré par l'Agence européenne des produits chimiques (ECHA)." },
    { q: "À partir de quelle quantité faut-il enregistrer une substance ?", a: "Tout fabricant ou importateur d'une substance, telle quelle ou contenue dans un mélange, en quantités de 1 tonne ou plus par an, soumet une demande d'enregistrement à l'ECHA (article 6). Sans enregistrement, la substance ne peut pas être mise sur le marché (article 5)." },
    { q: "Qu'est-ce qu'une substance SVHC et quel est le seuil de 0,1 % ?", a: "Une SVHC est une substance extrêmement préoccupante inscrite sur la liste des substances candidates (article 59). Tout fournisseur d'un article qui en contient plus de 0,1 % masse/masse doit en informer son client, avec au moins le nom de la substance, et répondre gratuitement à un consommateur dans les 45 jours (article 33)." },
    { q: "Une PME qui n'est pas dans la chimie est-elle concernée par REACH ?", a: "Oui, souvent. Une PME qui importe des matières hors de l'Union peut devoir les enregistrer ; une PME qui vend des articles (pièces, emballages, produits finis) doit informer ses clients des SVHC à plus de 0,1 % ; une PME qui utilise des produits chimiques doit appliquer les fiches de données de sécurité et respecter autorisations et restrictions." },
    { q: "Quelle différence entre autorisation et restriction ?", a: "Une substance de l'annexe XIV ne peut plus être utilisée ni mise sur le marché sauf usage autorisé ou exempté (article 56). Une restriction de l'annexe XVII encadre ou interdit des usages précis d'une substance, telle quelle, dans un mélange ou dans un article (article 67)." },
  ],
  sources: [
    { label: "Règlement (CE) n° 1907/2006 (REACH), version consolidée du 22 juin 2026 (EUR-Lex)", url: CONSO },
    { label: "Fiche du règlement REACH et historique de ses modifications (EUR-Lex)", url: "https://eur-lex.europa.eu/legal-content/FR/ALL/?uri=CELEX:32006R1907" },
    { label: "Agence européenne des produits chimiques (ECHA)", url: "https://echa.europa.eu/fr/" },
  ],
  related: [
    { href: "/veille-reglementaire/environnement-qhse", label: "veille environnement et QHSE" },
    { href: "/guides/ppwr-reglement-emballages", label: "guide du règlement PPWR" },
    { href: "/prix/chimie-organique", label: "prix des produits chimiques organiques" },
  ],
  cta: {
    title: "Les nouvelles substances et restrictions REACH qui vous concernent",
    text: "ShiftScope suit chaque jour le Journal officiel de l'Union européenne et le Journal officiel français. Indiquez les substances et les familles de produits de votre entreprise : vous ne recevez que les textes qui les touchent, avec la source et l'action à mener.",
  },
};
