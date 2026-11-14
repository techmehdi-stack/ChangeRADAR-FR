import type { Guide } from "@/lib/guides";

const IMPOTS = "https://www.impots.gouv.fr/professionnel/je-passe-la-facturation-electronique";
const GUIDE_DGFIP =
  "https://www.impots.gouv.fr/sites/default/files/media/1_metier/2_professionnel/EV/2_gestion/290_facturation_electronique/guide_pratique_facturation_electronique.pdf";
const PLATEFORMES = "https://www.impots.gouv.fr/je-consulte-la-liste-des-plateformes-agreees";

/**
 * Facturation électronique entre entreprises (articles 289 bis, 290 et 290 A du CGI), relue le 14/11/2026 dans la page
 * impots.gouv (modifiée le 01/09/2026), le « guide pratique de démarrage au 1er septembre 2026 » de la DGFiP et la liste
 * des plateformes agréées (modifiée le 09/11/2026). Montants des amendes volontairement non chiffrés : renvoi à l'article 1737 du CGI.
 */
export const FACTURATION_ELECTRONIQUE: Guide = {
  slug: "facturation-electronique-pme",
  title: "Facturation électronique 2026-2027 : ce qui change pour une PME industrielle",
  seoTitle: "Facturation électronique : guide PME 2026-2027",
  description:
    "Facturation électronique : réception obligatoire depuis septembre 2026, émission et e-reporting des PME en septembre 2027. Calendrier, mentions, étapes.",
  targets: ["facturation électronique", "facture électronique pme", "facturation électronique 2027", "plateforme agréée"],
  published: "2026-11-14",
  updated: "2026-11-14",
  themeSlug: "fiscalite-comptabilite",
  intro: [
    {
      type: "p",
      text: "**La facturation électronique oblige les entreprises assujetties à la TVA établies en France à échanger leurs factures entre elles sous forme de données structurées, par l'intermédiaire d'une plateforme agréée** ([article 289 bis du CGI](" + IMPOTS + ")). Un PDF envoyé par e-mail n'est pas une facture électronique au sens de la réforme.",
    },
    {
      type: "p",
      text: "**Depuis le 1er septembre 2026, toutes les entreprises concernées doivent pouvoir recevoir des factures électroniques.** Les grandes entreprises et les entreprises de taille intermédiaire (ETI) les émettent déjà. **Pour les PME, TPE et micro-entreprises, l'émission et la transmission des données (e-reporting) deviennent obligatoires le 1er septembre 2027.** Une PME industrielle reçoit donc déjà des factures électroniques de ses grands fournisseurs, et doit préparer ses propres factures pour l'an prochain.",
    },
  ],
  essentiel: {
    concerne: "Toutes les entreprises assujetties à la TVA établies en France, pour leurs factures entre entreprises en France ; les autres opérations (export, ventes aux particuliers) passent par l'e-reporting.",
    quand: "Réception obligatoire pour toutes depuis le 1er septembre 2026. Émission et e-reporting : grandes entreprises et ETI depuis le 1er septembre 2026, PME, TPE et micro-entreprises au 1er septembre 2027.",
    quoiFaire: "Choisir une plateforme agréée pour recevoir vos factures, vérifier les données de vos clients (SIREN, SIRET des sites), adapter vos modèles de factures et préparer l'émission avec votre éditeur ou votre expert-comptable.",
    risque: "Une amende par facture non émise électroniquement (article 1737 du CGI) et des amendes pour les données non transmises (article 1788 D) ; pour la réception, une mise en demeure de trois mois avant l'amende.",
  },
  quiz: {
    rule: "any",
    questions: [
      "Votre entreprise est-elle assujettie à la TVA et établie en France ?",
      "Facturez-vous d'autres entreprises établies en France, ou achetez-vous auprès d'elles ?",
    ],
    yes: "La facturation électronique vous concerne : vous devez déjà pouvoir recevoir des factures électroniques par une plateforme agréée, et vous devrez les émettre au plus tard le 1er septembre 2027 si vous êtes une PME.",
    no: "La réforme ne semble pas vous concerner directement. Vérifiez votre situation avec votre expert-comptable : l'e-reporting peut s'appliquer à certaines opérations même sans facture entre entreprises françaises.",
  },
  sections: [
    {
      id: "definition",
      title: "Qu'est-ce qu'une facture électronique au sens de la réforme ?",
      blocks: [
        { type: "p", text: "Une facture électronique est émise, transmise et reçue **sous une forme structurée**, lisible par un logiciel, et passe par une **plateforme agréée** : un opérateur de dématérialisation immatriculé par l'État ([liste officielle des plateformes agréées](" + PLATEFORMES + ")). La plateforme de l'émetteur envoie la facture à la plateforme du client et transmet les données utiles à l'administration (article 289 E du CGI)." },
        { type: "p", text: "Trois formats de base sont prévus par la réforme : **UBL** et **CII**, purement structurés, et **Factur-X**, un PDF lisible qui contient les données structurées. Un PDF classique, un scan ou une facture papier ne suffisent plus pour une entreprise soumise à l'obligation." },
        { type: "p", text: "Pour savoir vers quelle plateforme envoyer une facture, les plateformes consultent un **annuaire** qui recense, pour chaque entreprise (SIREN, SIRET), sa plateforme de réception. D'où l'importance, pour une entreprise à plusieurs sites, de vérifier les informations de chacun de ses établissements." },
        { type: "note", text: "Les factures adressées aux acheteurs publics (État, collectivités, hôpitaux) passent déjà par Chorus Pro depuis 2020 : ce circuit reste propre à la sphère publique." },
      ],
    },
    {
      id: "calendrier",
      title: "Le calendrier de la facturation électronique",
      blocks: [
        {
          type: "table",
          head: ["Date", "Qui", "Ce qui devient obligatoire"],
          rows: [
            ["1er septembre 2026", "Toutes les entreprises concernées", "Pouvoir recevoir des factures électroniques par une plateforme agréée."],
            ["1er septembre 2026", "Grandes entreprises et ETI", "Émettre leurs factures électroniques et transmettre les données d'e-reporting."],
            ["1er septembre 2027", "PME, TPE et micro-entreprises", "Émettre leurs factures électroniques et transmettre les données d'e-reporting."],
          ],
        },
        { type: "p", text: "La catégorie d'entreprise suit la définition économique du décret n° 2008-1354 : une **PME** occupe moins de 250 personnes et réalise un chiffre d'affaires annuel d'au plus 50 millions d'euros ou un total de bilan d'au plus 43 millions d'euros. Une filiale d'un groupe s'apprécie avec le groupe : une PME détenue par une ETI peut être classée ETI. En cas de doute, faites confirmer votre catégorie par votre expert-comptable." },
        {
          type: "quote",
          text: "Pour les PME, TPE et micro-entreprises, cette obligation d'émission s'applique à compter du 1er septembre 2027.",
          cite: "DGFiP, Facturation électronique : guide pratique de démarrage au 1er septembre 2026, question 17",
          url: GUIDE_DGFIP,
        },
      ],
    },
    {
      id: "pme-industrielle",
      title: "Ce que cela change concrètement pour une PME industrielle",
      blocks: [
        { type: "p", text: "Pour une PME industrielle, la réforme touche deux circuits distincts, avec deux échéances." },
        {
          type: "list",
          items: [
            "**Vos achats, dès maintenant.** Vos fournisseurs de matières premières, d'énergie, de transport ou de maintenance qui sont des grandes entreprises ou des ETI vous envoient déjà des factures électroniques. Votre plateforme de réception doit les recevoir et votre comptabilité fournisseurs les intégrer.",
            "**Vos ventes, au 1er septembre 2027.** Vos factures à vos clients industriels et distributeurs établis en France devront partir par votre plateforme agréée, au bon format, avec les nouvelles mentions.",
            "**Vos exportations et vos ventes hors du champ.** Les ventes à des clients établis hors de France ne passent pas par une facture électronique au sens de la réforme : leurs données sont transmises à l'administration par l'e-reporting.",
            "**Vos sites et vos dépôts.** Chaque établissement (SIRET) qui reçoit des factures doit être correctement renseigné, sinon les factures de vos fournisseurs risquent d'arriver au mauvais endroit ou d'être rejetées.",
          ],
        },
        { type: "p", text: "La réforme ne change pas les règles de fond : une facture reste due si l'opération est réelle, et une facture reçue par un autre canal pendant le démarrage ne doit pas être écartée pour ce seul motif ([guide pratique de la DGFiP, question 3](" + GUIDE_DGFIP + "))." },
      ],
    },
    {
      id: "mentions",
      title: "Les nouvelles mentions à prévoir sur vos factures",
      blocks: [
        { type: "p", text: "En plus des mentions habituelles (article 242 nonies A de l'annexe II au CGI), la réforme ajoute quatre informations à faire figurer sur les factures :" },
        {
          type: "list",
          items: [
            "le **numéro SIREN du client** ;",
            "l'**adresse de livraison des biens**, si elle est différente de l'adresse de facturation (fréquent quand vous livrez un site de production ou un entrepôt de votre client) ;",
            "la **nature des opérations** : livraison de biens, prestation de services, ou les deux ;",
            "l'**option pour le paiement de la TVA d'après les débits**, si votre entreprise a choisi ce régime.",
          ],
        },
        { type: "note", text: "Demandez à votre éditeur de logiciel de gestion ou d'ERP à partir de quelle version ces champs sont gérés, et complétez dès maintenant le SIREN de vos clients dans votre fichier clients." },
      ],
    },
    {
      id: "e-reporting",
      title: "L'e-reporting : les données à transmettre en plus des factures",
      blocks: [
        { type: "p", text: "L'e-reporting est la transmission à l'administration, par la plateforme agréée, des données des opérations qui ne passent pas par une facture électronique entre entreprises établies en France ([articles 290 et 290 A du CGI](" + GUIDE_DGFIP + ")) : ventes à des clients établis à l'étranger, achats auprès de fournisseurs étrangers, ventes à des particuliers." },
        { type: "p", text: "Il porte sur des **données de transaction** et, dans certains cas, sur des **données de paiement**, notamment pour les prestations de services, dont la TVA est exigible à l'encaissement. Pour une PME, il s'applique au 1er septembre 2027, en même temps que l'émission." },
      ],
    },
    {
      id: "sanctions",
      title: "Sanctions et tolérance au démarrage",
      blocks: [
        { type: "p", text: "Les textes prévoient trois sanctions ([guide pratique de la DGFiP, question 29](" + GUIDE_DGFIP + ")) :" },
        {
          type: "list",
          items: [
            "une **amende par facture** non émise électroniquement, dans les limites de l'article 1737 du CGI ;",
            "des **amendes pour les données d'e-reporting** non transmises, selon l'article 1788 D du CGI ;",
            "pour la **réception**, une **mise en demeure de se conformer dans un délai de trois mois** avant toute amende, si l'entreprise n'a pas désigné de plateforme agréée (article 1737, IV bis du CGI).",
          ],
        },
        { type: "p", text: "Pendant la phase de démarrage, l'administration indique qu'elle n'appliquera pas de sanctions aux entreprises qui rencontrent des difficultés mais sont **engagées dans une trajectoire sérieuse de mise en conformité**. Ce n'est ni un report ni une suspension : il faut pouvoir montrer les démarches engagées (choix de la plateforme, échanges avec le prestataire, calendrier)." },
        {
          type: "quote",
          text: "Cette approche ne constitue ni un report ni une suspension de l'obligation.",
          cite: "DGFiP, Facturation électronique : guide pratique de démarrage au 1er septembre 2026",
          url: GUIDE_DGFIP,
        },
      ],
    },
    {
      id: "que-faire",
      title: "Que faire dès maintenant ? Le plan en six étapes",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Désigner votre plateforme agréée de réception", text: "Directement ou par votre logiciel de gestion, votre expert-comptable ou votre banque. C'est déjà obligatoire : gardez la trace de la démarche." },
            { title: "Vérifier vos établissements dans l'annuaire", text: "Un SIRET par site qui reçoit des factures : siège, usines, dépôts. Indiquez à vos fournisseurs où facturer." },
            { title: "Compléter votre fichier clients", text: "SIREN de chaque client, adresses de livraison, catégorie biens ou services. Ce sont les données qui manqueront le jour de l'émission." },
            { title: "Faire le point avec votre éditeur d'ERP ou de gestion commerciale", text: "Formats (Factur-X, UBL, CII), nouvelles mentions, raccordement à une plateforme agréée, date de disponibilité." },
            { title: "Recenser vos opérations soumises à l'e-reporting", text: "Exportations, achats à l'étranger, ventes à des particuliers, prestations de services payées plus tard." },
            { title: "Tester avant septembre 2027", text: "L'émission volontaire est possible dès maintenant : commencez avec quelques clients pour roder le circuit." },
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "Quand la facturation électronique devient-elle obligatoire pour une PME ?", a: "Une PME doit pouvoir recevoir des factures électroniques depuis le 1er septembre 2026. Elle devra les émettre, et transmettre les données d'e-reporting, à partir du 1er septembre 2027. Les grandes entreprises et les ETI émettent déjà depuis le 1er septembre 2026." },
    { q: "Un PDF envoyé par e-mail est-il une facture électronique ?", a: "Non. Au sens de la réforme, une facture électronique est une facture structurée (formats UBL, CII ou Factur-X) émise, transmise et reçue par l'intermédiaire d'une plateforme agréée. Un PDF simple, un scan ou une facture papier ne répondent pas à l'obligation." },
    { q: "Qu'est-ce qu'une plateforme agréée ?", a: "Une plateforme agréée est un opérateur de dématérialisation immatriculé par l'État. Elle émet, transmet et reçoit les factures électroniques, et transmet à l'administration les données de transaction et de paiement. La liste officielle est publiée sur impots.gouv.fr." },
    { q: "Un client peut-il m'imposer la facture électronique avant 2027 ?", a: "Pas au titre de l'obligation légale : une PME peut continuer à émettre ses factures selon ses modalités habituelles jusqu'au 1er septembre 2027, et un client ne doit pas refuser une facture au seul motif qu'elle n'est pas électronique. Un accord commercial peut en revanche organiser un échange dématérialisé." },
    { q: "Que risque une entreprise qui n'est pas prête ?", a: "Les textes prévoient une amende par facture non émise électroniquement (article 1737 du CGI) et des amendes pour les données non transmises (article 1788 D du CGI). Pendant le démarrage, l'administration n'applique pas de sanctions aux entreprises engagées dans une trajectoire sérieuse de mise en conformité, mais l'obligation n'est ni reportée ni suspendue." },
    { q: "Quelles nouvelles mentions faut-il ajouter sur les factures ?", a: "Le numéro SIREN du client, l'adresse de livraison des biens si elle diffère de l'adresse de facturation, la nature des opérations (biens, services ou les deux) et, le cas échéant, l'option pour le paiement de la TVA d'après les débits." },
  ],
  sources: [
    { label: "Je passe à la facturation électronique (impots.gouv.fr, page modifiée le 1er septembre 2026)", url: IMPOTS },
    { label: "Facturation électronique : guide pratique de démarrage au 1er septembre 2026 (DGFiP, PDF)", url: GUIDE_DGFIP },
    { label: "Liste des plateformes agréées (impots.gouv.fr)", url: PLATEFORMES },
  ],
  related: [
    { href: "/veille-reglementaire/fiscalite-comptabilite", label: "veille fiscalité et comptabilité" },
    { href: "/guides/veille-reglementaire-pme", label: "organiser sa veille réglementaire" },
  ],
  cta: {
    title: "Fiscalité, TVA, facturation : les textes qui changent vos obligations",
    text: "ShiftScope suit chaque jour le Journal officiel et les actualités de la doctrine fiscale (BOFiP). Vous recevez seulement les textes qui concernent votre entreprise, avec la source et l'action à mener.",
  },
};
