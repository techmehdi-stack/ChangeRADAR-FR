import type { Guide } from "@/lib/guides";

/**
 * Guide méthodologique : aucune donnée chiffrée inventée. Les sources citées sont les sites officiels de publication
 * des textes ; les numéros de clauses ISO sont ceux des éditions 14001:2015 et 45001:2018.
 */
export const VEILLE: Guide = {
  slug: "veille-reglementaire-pme",
  title: "Veille réglementaire : définition, obligations et méthode pour une PME industrielle",
  seoTitle: "Veille réglementaire : la méthode pour une PME",
  description:
    "Veille réglementaire : définition, pourquoi elle est exigée (ISO 14001, ISO 45001), sources officielles, méthode en 6 étapes et outils pour une PME.",
  targets: ["veille réglementaire", "veille réglementaire pme", "veille réglementaire hse", "comment faire une veille réglementaire"],
  published: "2026-11-12",
  updated: "2026-11-12",
  themeSlug: "environnement-qhse",
  intro: [
    {
      type: "p",
      text: "**La veille réglementaire est l'activité qui consiste à repérer les textes officiels qui s'appliquent à une entreprise, à en évaluer l'impact et à vérifier que l'entreprise s'y conforme.** Elle couvre les lois, décrets, arrêtés, règlements européens, conventions collectives et normes rendues obligatoires.",
    },
    {
      type: "p",
      text: "Pour une PME industrielle, elle touche l'environnement (installations classées, déchets, substances), la santé et la sécurité au travail, le droit social, la fiscalité, les produits vendus et les achats. Elle se fait en six étapes : définir son périmètre, choisir ses sources, trier, analyser, agir et tracer.",
    },
  ],
  essentiel: {
    concerne: "Toutes les entreprises : un texte publié au Journal officiel s'applique dès son entrée en vigueur. Les entreprises certifiées ISO 14001 ou ISO 45001 doivent en plus le démontrer.",
    quand: "En continu : au moins une lecture hebdomadaire des journaux officiels français et européen.",
    quoiFaire: "Définir son périmètre, choisir ses sources, trier les textes applicables, analyser leur impact, agir et tracer le tout dans un registre de conformité.",
    risque: "Mise en demeure, amende, arrêt d'activité ou produit bloqué, et non-conformité lors de l'audit de certification.",
  },
  quiz: {
    rule: "any",
    questions: [
      "Êtes-vous certifié ISO 14001 ou ISO 45001, ou en cours de certification ?",
      "Exploitez-vous une installation classée (ICPE) ou utilisez-vous des produits chimiques ?",
      "Vos clients vous demandent-ils des preuves de conformité (questionnaires, déclarations, audits) ?",
      "Achetez-vous des matières ou des produits hors de l'Union ?",
    ],
    yes: "Vous avez besoin d'une veille réglementaire structurée, avec un registre de conformité à jour. La méthode en 6 étapes ci-dessous vous donne la marche à suivre.",
    no: "Votre veille peut rester légère, mais elle reste nécessaire : droit du travail, fiscalité et sécurité des produits évoluent pour toutes les entreprises.",
  },
  sections: [
    {
      id: "pourquoi",
      title: "Pourquoi la veille réglementaire est indispensable",
      blocks: [
        { type: "p", text: "Nul n'est censé ignorer la loi : un texte publié au Journal officiel s'applique à son entrée en vigueur, que l'entreprise l'ait vu ou non. Une évolution manquée peut coûter une mise en demeure, une amende, un arrêt d'activité ou un produit bloqué." },
        { type: "p", text: "Les normes de management l'exigent aussi. **ISO 14001** (environnement) demande de déterminer ses « obligations de conformité » (clause 6.1.3) puis d'évaluer sa conformité (clause 9.1.2). **ISO 45001** (santé et sécurité) fait de même avec les « exigences légales et autres exigences » (clauses 6.1.3 et 9.1.2). Lors d'un audit de certification, l'auditeur demande souvent comment ces exigences sont suivies." },
      ],
    },
    {
      id: "perimetre",
      title: "Quels textes surveiller ?",
      blocks: [
        { type: "p", text: "Le périmètre dépend de votre activité. Les grands domaines pour une PME industrielle :" },
        {
          type: "table",
          head: ["Domaine", "Exemples de sujets"],
          rows: [
            ["Environnement", "Installations classées (ICPE), déchets, eau, air, substances chimiques (REACH, CLP), emballages (PPWR)"],
            ["Santé et sécurité au travail", "Risques chimiques, machines, équipements de protection, document unique"],
            ["Droit social", "Convention collective et avenants, salaires minima, formation, seuils d'effectif"],
            ["Produits", "Sécurité des produits, marquage CE, étiquetage, contact alimentaire"],
            ["Achats et international", "Mesures antidumping, sanctions, douane, CBAM, EUDR"],
            ["Fiscalité", "TVA, impôts et taxes, facturation électronique, crédits d'impôt"],
          ],
        },
        { type: "p", text: "Voir les guides détaillés : [règlement PPWR](/guides/ppwr-reglement-emballages), [règlement REACH](/guides/reach-reglement-substances-chimiques), [CBAM](/guides/cbam-mecanisme-ajustement-carbone-frontieres), [EUDR](/guides/eudr-reglement-deforestation), [règlement machines](/guides/reglement-machines-2023-1230) et [veille réglementaire ISO 14001](/guides/veille-reglementaire-iso-14001)." },
      ],
    },
    {
      id: "sources",
      title: "Les sources officielles à suivre",
      blocks: [
        {
          type: "table",
          head: ["Source", "Ce qu'on y trouve"],
          rows: [
            ["[Légifrance](https://www.legifrance.gouv.fr/)", "Journal officiel de la République française (lois, décrets, arrêtés), codes, conventions collectives"],
            ["[EUR-Lex](https://eur-lex.europa.eu/homepage.html?locale=fr)", "Journal officiel de l'Union européenne : règlements, directives, décisions"],
            ["[BOFiP](https://bofip.impots.gouv.fr/)", "Doctrine fiscale de l'administration"],
            ["[AIDA (INERIS)](https://aida.ineris.fr/)", "Textes environnementaux applicables aux installations classées"],
            ["[INRS](https://www.inrs.fr/)", "Santé et sécurité au travail : réglementation et guides pratiques"],
          ],
        },
        { type: "note", text: "Les sites de presse et les newsletters aident à repérer un sujet, mais la référence reste toujours le texte publié au journal officiel." },
      ],
    },
    {
      id: "methode",
      title: "La méthode en 6 étapes",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Définir le périmètre", text: "Activités, sites, installations classées, substances utilisées, produits vendus, effectif, convention collective, pays d'achat." },
            { title: "Choisir les sources et le rythme", text: "Journaux officiels français et européen au minimum, avec une lecture au moins hebdomadaire." },
            { title: "Trier : applicable ou non", text: "Pour chaque texte, décider s'il vous concerne, avec la raison (activité, seuil, produit, substance)." },
            { title: "Analyser l'impact", text: "Ce qui change, à partir de quand, quels sites, quels services, quel coût." },
            { title: "Agir", text: "Une action par exigence, avec un responsable et une échéance." },
            { title: "Tracer et évaluer", text: "Tenir un registre des exigences applicables et revoir régulièrement votre conformité : c'est la preuve demandée en audit." },
          ],
        },
      ],
    },
    {
      id: "outils",
      title: "Faire sa veille seul, avec un cabinet ou avec un logiciel ?",
      blocks: [
        {
          type: "table",
          head: ["Option", "Avantages", "Limites"],
          rows: [
            ["En interne, à la main", "Aucun coût d'abonnement, maîtrise complète", "Temps important, risque d'oubli, dépend d'une seule personne"],
            ["Cabinet ou abonnement spécialisé", "Expertise, analyse rédigée", "Coût, périmètre souvent limité à un domaine (QHSE ou social)"],
            ["Logiciel de veille", "Collecte automatique des journaux officiels, tri selon votre profil, alertes, traçabilité", "Demande de bien renseigner son profil au départ"],
          ],
        },
        { type: "p", text: "Une PME peut combiner : un logiciel pour ne rien manquer et tracer, un expert ponctuel pour les sujets les plus lourds. Voir [le logiciel de veille réglementaire ShiftScope](/logiciel-veille-reglementaire)." },
      ],
    },
    {
      id: "registre",
      title: "Le registre de conformité",
      blocks: [
        { type: "p", text: "Le registre (ou tableau de conformité) liste chaque exigence applicable avec : la référence du texte, ce qu'il impose, le site ou le service concerné, l'état de conformité, l'action prévue, le responsable et la date de la dernière évaluation." },
        { type: "p", text: "C'est le document central d'une veille réglementaire. Il montre à un auditeur ou à un client que l'entreprise connaît ses obligations et les suit." },
      ],
    },
  ],
  faq: [
    { q: "Qu'est-ce que la veille réglementaire ?", a: "La veille réglementaire consiste à repérer les textes officiels qui s'appliquent à une entreprise (lois, décrets, arrêtés, règlements européens, conventions collectives), à en évaluer l'impact et à vérifier que l'entreprise s'y conforme. Elle couvre notamment l'environnement, la santé et la sécurité, le droit social, la fiscalité et les produits." },
    { q: "La veille réglementaire est-elle obligatoire ?", a: "Aucune loi n'impose en tant que telle une « veille réglementaire », mais chaque texte s'applique dès son entrée en vigueur, qu'il ait été repéré ou non. Les normes ISO 14001 et ISO 45001 exigent de déterminer les obligations de conformité et d'évaluer la conformité (clauses 6.1.3 et 9.1.2) : une entreprise certifiée doit donc pouvoir montrer sa veille." },
    { q: "Quelles sources utiliser pour sa veille réglementaire ?", a: "Les sources de référence sont Légifrance (Journal officiel de la République française, codes, conventions collectives) et EUR-Lex (Journal officiel de l'Union européenne). Le BOFiP pour la fiscalité, AIDA (INERIS) pour les installations classées et l'INRS pour la santé et la sécurité complètent utilement." },
    { q: "Comment faire une veille réglementaire dans une PME ?", a: "En six étapes : définir le périmètre (activités, sites, substances, effectif), choisir les sources et le rythme, trier les textes applicables, analyser leur impact, décider des actions avec un responsable et une échéance, puis tracer le tout dans un registre de conformité revu régulièrement." },
    { q: "Qu'est-ce qu'un registre de conformité réglementaire ?", a: "C'est le tableau qui liste chaque exigence applicable avec la référence du texte, ce qu'il impose, le site concerné, l'état de conformité, l'action prévue, le responsable et la date de la dernière évaluation. C'est la preuve de la veille lors d'un audit." },
  ],
  sources: [
    { label: "Légifrance : Journal officiel de la République française et conventions collectives", url: "https://www.legifrance.gouv.fr/" },
    { label: "EUR-Lex : Journal officiel de l'Union européenne", url: "https://eur-lex.europa.eu/homepage.html?locale=fr" },
    { label: "AIDA (INERIS) : réglementation des installations classées", url: "https://aida.ineris.fr/" },
    { label: "ISO 14001:2015, Systèmes de management environnemental (ISO)", url: "https://www.iso.org/fr/standard/60857.html" },
    { label: "ISO 45001:2018, Systèmes de management de la santé et de la sécurité au travail (ISO)", url: "https://www.iso.org/fr/standard/63787.html" },
  ],
  related: [
    { href: "/veille-reglementaire", label: "les textes officiels récents par thème" },
    { href: "/veille-reglementaire/environnement-qhse", label: "veille environnement et QHSE" },
  ],
  cta: {
    title: "Votre veille réglementaire, triée pour votre entreprise",
    text: "Tapez le nom de votre entreprise : ShiftScope retrouve votre secteur, votre convention collective et vos installations, lit chaque jour les journaux officiels et ne vous signale que les textes qui vous concernent, avec la source et l'action à mener.",
  },
};
