import type { Guide } from "@/lib/guides";

const ISO_NEWS = "https://www.iso.org/news/2026/04/iso-14001-2026-published";

/**
 * Guide pratique : ce que la norme ISO 14001 exige pour la veille réglementaire. Le texte de la norme est payant :
 * le guide cite les numéros et intitulés de clauses, sans reproduire leur rédaction. Édition 2026 publiée le
 * 15 avril 2026 (communiqué ISO) ; clauses 6.1.3 et 9.1.2 inchangées sur le fond par rapport à l'édition 2015.
 */
export const ISO14001: Guide = {
  slug: "veille-reglementaire-iso-14001",
  title: "Veille réglementaire ISO 14001 : obligations de conformité, évaluation et audit de certification",
  seoTitle: "Veille réglementaire ISO 14001 : méthode 2026",
  description:
    "Veille réglementaire ISO 14001 : ce qu'exigent les clauses 6.1.3 et 9.1.2, ce que vérifie l'auditeur, le registre de conformité et l'édition 2026.",
  targets: ["veille réglementaire iso 14001", "veille iso 14001", "obligations de conformité iso 14001", "évaluation de la conformité iso 14001", "iso 14001 exigences légales", "veille réglementaire iso 9001"],
  published: "2026-11-12",
  updated: "2026-11-17",
  themeSlug: "environnement-qhse",
  intro: [
    {
      type: "p",
      text: "**La veille réglementaire ISO 14001 est l'organisation qui permet à une entreprise certifiée de connaître ses « obligations de conformité » environnementales et de prouver qu'elle les respecte.** La norme ne fournit pas la liste des textes : elle exige que l'entreprise la détermine elle-même (clause 6.1.3), y accède, l'applique et évalue régulièrement sa conformité (clause 9.1.2).",
    },
    {
      type: "p",
      text: "C'est l'un des points que l'auditeur de certification examine à chaque visite. Une veille absente ou un registre qui n'est plus à jour se traduisent par un écart. La nouvelle édition **ISO 14001:2026**, publiée le 15 avril 2026, garde ces deux exigences sur le fond.",
    },
  ],
  essentiel: {
    concerne: "Toutes les entreprises certifiées ISO 14001 ou en cours de certification, quelle que soit leur taille. Même logique pour la santé et la sécurité avec ISO 45001.",
    quand: "En continu, et à chaque audit annuel. ISO 14001:2026 est publiée depuis le 15 avril 2026 ; les certificats basculent pendant une période de transition fixée par les organismes de certification.",
    quoiFaire: "Tenir un registre des obligations de conformité, le mettre à jour à chaque nouveau texte, évaluer et tracer la conformité, présenter les évolutions en revue de direction.",
    risque: "Écart d'audit pouvant aller jusqu'à la suspension du certificat, et surtout les sanctions propres à chaque texte non respecté.",
  },
  quiz: {
    rule: "any",
    questions: [
      "Êtes-vous certifié ISO 14001, ou en cours de certification ?",
      "Un de vos clients exige-t-il la certification ISO 14001 ou des preuves de conformité environnementale ?",
      "Êtes-vous certifié ISO 45001, qui demande la même démarche pour la santé et la sécurité ?",
    ],
    yes: "Votre certification vous impose une veille réglementaire tracée : registre des obligations de conformité, évaluation régulière et preuves à présenter à l'auditeur. Les étapes ci-dessous vous donnent la marche à suivre.",
    no: "La norme ne vous l'impose pas, mais les textes s'appliquent quand même. Le guide de la veille réglementaire pour les PME vous donne une méthode plus légère.",
  },
  sections: [
    {
      id: "exigences",
      title: "Ce que la norme ISO 14001 exige",
      blocks: [
        {
          type: "table",
          head: ["Clause", "Intitulé", "Ce qu'elle demande en pratique"],
          rows: [
            ["**6.1.3**", "Obligations de conformité", "Déterminer les exigences légales et les autres exigences liées à vos aspects environnementaux, savoir y accéder, savoir comment elles s'appliquent, et en tenir compte dans votre système de management. Les documenter."],
            ["**9.1.2**", "Évaluation de la conformité", "Définir comment et à quelle fréquence vous évaluez votre conformité, agir en cas d'écart, connaître votre état de conformité et conserver les résultats."],
            ["**9.3**", "Revue de direction", "Examiner notamment les évolutions des obligations de conformité."],
          ],
        },
        { type: "p", text: "Les « obligations de conformité » regroupent les **exigences légales** (lois, décrets, arrêtés, règlements européens, arrêtés préfectoraux d'une installation classée) et les **autres exigences** auxquelles l'entreprise souscrit : exigences de clients, engagements volontaires, accords avec une collectivité." },
        { type: "note", text: "ISO 45001 (santé et sécurité au travail) demande la même démarche pour les « exigences légales et autres exigences », avec les mêmes numéros de clauses (6.1.3 et 9.1.2) dans l'édition 2018." },
      ],
    },
    {
      id: "audit",
      title: "Ce que vérifie l'auditeur",
      blocks: [
        { type: "p", text: "En audit, la veille réglementaire se juge sur des preuves. Les questions auxquelles il faut pouvoir répondre, documents à l'appui :" },
        {
          type: "list",
          items: [
            "**Comment repérez-vous les nouveaux textes ?** Sources suivies, fréquence de lecture, personne responsable.",
            "**Où est la liste de vos obligations ?** Un registre à jour, avec la référence exacte de chaque texte.",
            "**Comment savez-vous qu'un texte vous concerne ?** La raison écrite : activité, seuil, substance, rubrique d'installation classée.",
            "**Quand avez-vous évalué votre conformité pour la dernière fois ?** Date, résultat et preuves (mesures, contrôles, registres).",
            "**Qu'avez-vous fait d'un texte récent ?** L'auditeur choisit souvent un texte publié dans l'année et demande comment il a été traité.",
            "**La direction est-elle informée ?** Trace des évolutions présentées en revue de direction.",
          ],
        },
      ],
    },
    {
      id: "points-fragiles",
      title: "Les points de fragilité les plus courants",
      blocks: [
        {
          type: "list",
          items: [
            "**Registre figé** : établi lors de la certification, jamais mis à jour depuis ; il cite des textes abrogés ou modifiés.",
            "**Liste sans évaluation** : les textes sont listés, mais rien ne montre que l'entreprise les respecte.",
            "**Veille sur un seul domaine** : les déchets sont suivis, mais pas les substances (REACH), les emballages (PPWR) ou l'arrêté préfectoral du site.",
            "**Dépendance à une seule personne** : la veille s'arrête pendant ses congés ou à son départ.",
            "**Aucune action** : un écart est constaté, mais sans responsable ni échéance pour le corriger.",
          ],
        },
      ],
    },
    {
      id: "registre",
      title: "Construire un registre de conformité utile",
      blocks: [
        {
          type: "table",
          head: ["Colonne", "Exemple"],
          rows: [
            ["Référence du texte", "Règlement (UE) 2025/40 (PPWR), article 5"],
            ["Ce qu'il impose", "Limites de PFAS dans les emballages au contact des aliments"],
            ["Pourquoi il vous concerne", "Emballages alimentaires achetés pour la ligne 2"],
            ["Site, service, responsable", "Usine principale, achats, responsable QHSE"],
            ["État de conformité", "Conforme, partiellement conforme, non conforme"],
            ["Preuve", "Attestation du fournisseur d'emballages"],
            ["Action et échéance", "Demande d'attestation à chaque nouveau fournisseur"],
            ["Date de la dernière évaluation", "12 novembre 2026"],
          ],
        },
        { type: "p", text: "Voir aussi la [méthode de veille réglementaire en 6 étapes](/guides/veille-reglementaire-pme), et les guides [PPWR](/guides/ppwr-reglement-emballages), [REACH](/guides/reach-reglement-substances-chimiques) et [règlement machines](/guides/reglement-machines-2023-1230)." },
      ],
    },
    {
      id: "iso-14001-2026",
      title: "ISO 14001:2026 : ce qui change pour la veille",
      blocks: [
        { type: "p", text: "L'ISO a publié la nouvelle édition le **15 avril 2026** ([communiqué de l'ISO](" + ISO_NEWS + ")). Elle ne réinvente pas la norme : elle clarifie sa rédaction et renforce la place du changement climatique, de la biodiversité, de l'utilisation des ressources et du rôle de la direction." },
        { type: "p", text: "Pour la veille réglementaire, les clauses **6.1.3** et **9.1.2** restent en place et ne changent pas sur le fond. La nouvelle édition demande aussi de planifier les changements du système de management : l'arrivée d'un texte important (un nouveau règlement européen, par exemple) en fait partie." },
        { type: "p", text: "Les entreprises certifiées selon l'édition 2015 ont une période de transition pour passer à l'édition 2026, fixée par les organismes d'accréditation. Demandez à votre organisme de certification à quel audit il prévoit la bascule." },
      ],
    },
    {
      id: "que-faire",
      title: "Que faire pour votre prochain audit ?",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Relire votre registre ligne par ligne", text: "Retirer les textes abrogés, mettre à jour les références modifiées, ajouter les textes de l'année." },
            { title: "Ajouter les règlements européens récents", text: "PPWR depuis le 12 août 2026, règlement machines le 20 janvier 2027, EUDR le 30 décembre 2026 : vérifiez s'ils vous concernent." },
            { title: "Dater et prouver chaque évaluation", text: "Une date, un résultat, une preuve pour chaque obligation." },
            { title: "Nommer un suppléant", text: "Pour que la veille continue quand le responsable est absent." },
            { title: "Préparer un exemple récent", text: "Un texte de l'année, de sa publication à l'action menée : c'est ce que l'auditeur demandera." },
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "La veille réglementaire est-elle aussi exigée par ISO 9001 ?", a: "Oui, sous une autre forme. ISO 9001 n'a pas de clause dédiée aux obligations de conformité comme ISO 14001, mais elle demande de déterminer et de respecter les exigences légales et réglementaires applicables à vos produits et services (notamment clauses 5.1.2 et 8.2.2). Un seul registre peut servir aux deux normes : une ligne par texte, avec ce qu'il impose aux produits (ISO 9001) ou à l'environnement (ISO 14001)." },
    { q: "Que dit la norme ISO 14001 sur la veille réglementaire ?", a: "ISO 14001 n'emploie pas le mot « veille », mais elle exige de déterminer ses obligations de conformité et d'y accéder (clause 6.1.3), puis d'évaluer régulièrement sa conformité et d'en conserver les résultats (clause 9.1.2). C'est ce qu'on appelle la veille réglementaire." },
    { q: "Qu'est-ce qu'une obligation de conformité au sens d'ISO 14001 ?", a: "C'est une exigence légale que l'entreprise doit respecter (loi, décret, arrêté, règlement européen, arrêté préfectoral d'une installation classée) ou une autre exigence qu'elle choisit de respecter (exigence d'un client, engagement volontaire, accord avec une collectivité)." },
    { q: "Faut-il un registre de conformité pour être certifié ISO 14001 ?", a: "La norme impose de documenter ses obligations de conformité et de conserver les résultats de l'évaluation de conformité. Le registre de conformité est la forme la plus courante de ces preuves : la liste des textes applicables, ce qu'ils imposent, l'état de conformité et la date de la dernière évaluation." },
    { q: "Qu'est-ce qui change avec ISO 14001:2026 ?", a: "L'édition 2026, publiée le 15 avril 2026, clarifie la norme et renforce la place du changement climatique, de la biodiversité, des ressources et de la direction. Les exigences sur les obligations de conformité (6.1.3) et l'évaluation de la conformité (9.1.2) restent les mêmes sur le fond." },
    { q: "À quelle fréquence évaluer sa conformité réglementaire ?", a: "La norme laisse l'entreprise fixer la fréquence (clause 9.1.2), en fonction de ses risques. En pratique, la veille des nouveaux textes se fait au moins chaque semaine, et l'évaluation complète du registre au moins une fois par an, avant l'audit." },
  ],
  sources: [
    { label: "ISO 14001:2026 publiée : communiqué de l'Organisation internationale de normalisation (15 avril 2026)", url: ISO_NEWS },
    { label: "ISO 45001:2018, Systèmes de management de la santé et de la sécurité au travail (ISO)", url: "https://www.iso.org/fr/standard/63787.html" },
    { label: "Légifrance : Journal officiel de la République française", url: "https://www.legifrance.gouv.fr/" },
    { label: "EUR-Lex : Journal officiel de l'Union européenne", url: "https://eur-lex.europa.eu/homepage.html?locale=fr" },
    { label: "AIDA (INERIS) : réglementation des installations classées", url: "https://aida.ineris.fr/" },
  ],
  related: [
    { href: "/guides/veille-reglementaire-pme", label: "la méthode de veille réglementaire pour les PME" },
    { href: "/veille-reglementaire/environnement-qhse", label: "veille environnement et QHSE" },
  ],
  cta: {
    title: "Un registre de conformité qui se met à jour tout seul",
    text: "ShiftScope lit chaque jour les journaux officiels français et européen, retient les textes qui touchent votre activité et vous indique l'action à mener, avec la source : de quoi arriver à l'audit avec une veille tracée.",
  },
};
