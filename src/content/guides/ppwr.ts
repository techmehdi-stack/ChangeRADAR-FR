import type { Guide } from "@/lib/guides";

const OJ = "https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=OJ:L_202500040";
const art = (n: number) => `${OJ}#art_${n}`;

/** Règlement (UE) 2025/40 (PPWR), relu dans le texte publié au JOUE le 22 janvier 2025. */
export const PPWR: Guide = {
  slug: "ppwr-reglement-emballages",
  title: "Règlement PPWR (UE) 2025/40 : ce que le règlement européen sur les emballages change pour les PME",
  seoTitle: "Règlement PPWR 2025/40 : le guide des PME",
  description:
    "PPWR, règlement (UE) 2025/40 sur les emballages : dates 2026-2040, PFAS, plastique recyclé, réemploi, obligations des fabricants et microentreprises.",
  targets: ["ppwr", "règlement ppwr", "règlement emballages", "ppwr 2025/40", "réglementation emballages ppwr agec"],
  published: "2026-11-11",
  updated: "2026-11-17",
  themeSlug: "environnement-qhse",
  intro: [
    {
      type: "p",
      text: "**Le PPWR (Packaging and Packaging Waste Regulation) est le règlement (UE) 2025/40 relatif aux emballages et aux déchets d'emballages.** Il remplace la directive 94/62/CE de 1994. Il est applicable depuis le **12 août 2026** et s'impose directement en France, sans loi de transposition.",
    },
    {
      type: "p",
      text: "L'essentiel en quatre points pour une PME industrielle : les PFAS sont déjà limités dans les emballages alimentaires ; les fabricants doivent tenir une documentation technique et une déclaration UE de conformité ; une étiquette harmonisée arrive en 2028 ; recyclabilité, plastique recyclé, réemploi et formats interdits s'appliquent en 2030.",
    },
  ],
  essentiel: {
    concerne: "Toute entreprise qui fabrique, remplit, importe, distribue ou expédie des emballages : de vente, groupés ou de transport, quel que soit le matériau.",
    quand: "Applicable depuis le 12 août 2026. Étiquette harmonisée le 12 août 2028 ; recyclabilité, plastique recyclé et formats interdits le 1er janvier 2030.",
    quoiFaire: "Inventorier vos emballages, demander les preuves PFAS à vos fournisseurs, préparer la documentation technique si vous fabriquez des emballages, viser le plastique recyclé de 2030.",
    risque: "Sanctions fixées par chaque État membre au plus tard le 12 février 2027, dont des amendes administratives pour les règles des articles 24 à 29 (article 68).",
  },
  quiz: {
    rule: "any",
    questions: [
      "Fabriquez-vous des emballages, ou les faites-vous fabriquer sous votre nom ou votre marque ?",
      "Remplissez-vous des emballages avec vos produits (produits alimentaires, cosmétiques, chimiques…) ?",
      "Importez-vous des emballages ou des produits emballés depuis un pays hors de l'Union ?",
      "Expédiez-vous vos produits sur palettes, en cartons, en caisses ou sous film ?",
    ],
    yes: "Le PPWR vous concerne : au minimum pour vos emballages de transport, et pour toutes les obligations de conformité si vous fabriquez ou remplissez des emballages. Commencez par l'inventaire décrit plus bas.",
    no: "Vous êtes probablement peu concerné par le PPWR. Vos fournisseurs d'emballages devront toutefois le respecter : vérifiez avec eux ce qui change.",
  },
  sections: [
    {
      id: "qui-est-concerne",
      title: "Qui est concerné par le règlement PPWR ?",
      blocks: [
        { type: "p", text: "Toute entreprise qui fabrique, remplit, importe, distribue ou expédie des emballages. Le règlement couvre tous les emballages : de vente, groupés, de transport et du commerce en ligne, quel que soit le matériau." },
        { type: "p", text: "Le **fabricant** est l'entreprise qui fabrique l'emballage. C'est aussi celle qui le fait concevoir ou fabriquer sous son propre nom ou sa propre marque ([article 15](" + art(15) + "))." },
        { type: "list", items: ["**Plasturgie et emballage** : fabricants d'emballages, soumis aux obligations de conformité.", "**Agroalimentaire, cosmétique, chimie** : entreprises qui remplissent des emballages et les mettent sur le marché.", "**Toute PME qui expédie** : emballages de transport, palettes, caisses, film de palettisation."] },
      ],
    },
    {
      id: "calendrier",
      title: "Le calendrier du PPWR, de 2025 à 2040",
      blocks: [
        {
          type: "table",
          head: ["Date", "Ce qui change", "Article"],
          rows: [
            ["11 février 2025", "Entrée en vigueur du règlement, vingt jours après sa publication du 22 janvier 2025.", "art. 71"],
            ["12 août 2026", "Application générale. Limites de PFAS pour les emballages au contact des aliments. Documentation technique et déclaration UE de conformité exigées des fabricants.", "art. 5, 15 et 71"],
            ["12 février 2028", "Espace vide des emballages de vente réduit au minimum nécessaire.", "art. 24"],
            ["12 août 2028", "Étiquette harmonisée sur les matériaux de l'emballage (ou 24 mois après l'acte d'exécution, si c'est plus tard).", "art. 12"],
            ["1er janvier 2030", "Emballages recyclables (classes A, B ou C), plastique recyclé minimal, poids et volume réduits, espace vide de 50 % au plus, formats interdits, premiers objectifs de réemploi.", "art. 6, 7, 10, 24, 25 et 29"],
            ["1er janvier 2035", "Recyclage « à l'échelle » exigé (ou cinq ans après les actes d'exécution, si c'est plus tard).", "art. 6"],
            ["1er janvier 2038", "Seules les classes de recyclabilité A et B restent autorisées.", "art. 6"],
            ["1er janvier 2040", "Plastique recyclé relevé jusqu'à 65 % et objectifs de réemploi plus élevés.", "art. 7 et 29"],
          ],
        },
      ],
    },
    {
      id: "pfas",
      title: "PFAS : ce qui est déjà interdit dans les emballages alimentaires",
      blocks: [
        { type: "p", text: "Depuis le 12 août 2026, un emballage destiné au contact des denrées alimentaires ne peut plus être mis sur le marché s'il atteint l'une de ces trois valeurs ([article 5, paragraphe 5](" + art(5) + ")) :" },
        { type: "list", items: ["**25 ppb** pour un PFAS donné, mesuré par analyse ciblée (PFAS polymères exclus) ;", "**250 ppb** pour la somme des PFAS mesurés par analyse ciblée (PFAS polymères exclus) ;", "**50 ppm** pour l'ensemble des PFAS, polymères compris."] },
        {
          type: "quote",
          text: "À partir du 12 août 2026, les emballages destinés à entrer en contact avec des denrées alimentaires ne sont pas mis sur le marché s'ils contiennent une concentration de substances per- et polyfluoroalkylées (PFAS) égale ou supérieure aux valeurs limites suivantes",
          cite: "Règlement (UE) 2025/40, article 5, paragraphe 5",
          url: art(5),
        },
        { type: "p", text: "Si le fluor total dépasse 50 mg/kg, le fournisseur de la matière doit pouvoir prouver, sur demande, quelle part de ce fluor provient de PFAS. Ce qui compte est la date de **mise sur le marché** de l'emballage : en cas de doute sur un stock, vérifiez avec votre fournisseur." },
      ],
    },
    {
      id: "recyclabilite",
      title: "Recyclabilité : les classes A, B et C",
      blocks: [
        { type: "p", text: "**Tous les emballages devront être recyclables** ([article 6](" + art(6) + ")). À partir du 1er janvier 2030, un emballage hors des classes A, B ou C ne pourra plus être mis sur le marché. L'échéance recule si les critères arrivent tard : elle tombe alors 24 mois après les actes délégués." },
        { type: "p", text: "À partir du 1er janvier 2038, seules les classes A et B resteront autorisées. La Commission doit fixer les critères détaillés au plus tard le 1er janvier 2028. C'est le texte à surveiller pour classer vos emballages." },
      ],
    },
    {
      id: "plastique-recycle",
      title: "Plastique recyclé : les minimums de 2030 et 2040",
      blocks: [
        { type: "p", text: "La partie en plastique de chaque emballage devra contenir une part minimale de plastique recyclé issu de déchets post-consommation, en moyenne par usine et par an ([article 7](" + art(7) + "))." },
        {
          type: "table",
          head: ["Type d'emballage", "2030", "2040"],
          rows: [
            ["Emballages sensibles au contact en PET (hors bouteilles de boisson)", "30 %", "50 %"],
            ["Emballages sensibles au contact dans un autre plastique (hors bouteilles de boisson)", "10 %", "25 %"],
            ["Bouteilles de boisson en plastique à usage unique", "30 %", "65 %"],
            ["Autres emballages en plastique", "35 %", "65 %"],
          ],
        },
        { type: "note", text: "L'échéance de 2030 peut glisser à trois ans après l'acte d'exécution sur la méthode de calcul. Sont notamment exclus : les emballages en plastique compostables, certains emballages de médicaments et de dispositifs médicaux, et toute partie en plastique de moins de 5 % de la masse de l'emballage." },
      ],
    },
    {
      id: "minimisation",
      title: "Moins d'emballage, moins de vide",
      blocks: [
        { type: "p", text: "D'ici au 1er janvier 2030, le fabricant ou l'importateur réduit le poids et le volume de ses emballages au minimum nécessaire ([article 10](" + art(10) + "))." },
        { type: "p", text: "À la même date, les emballages groupés, de transport et du commerce en ligne ne doivent pas dépasser **50 % d'espace vide**. Pour les emballages de vente, l'espace vide est réduit au minimum dès le 12 février 2028 ([article 24](" + art(24) + "))." },
      ],
    },
    {
      id: "formats-interdits",
      title: "Les formats de plastique à usage unique interdits en 2030",
      blocks: [
        { type: "p", text: "L'annexe V interdit à partir du 1er janvier 2030 plusieurs formats de plastique à usage unique ([article 25](" + art(25) + ")), notamment :" },
        { type: "list", items: ["les emballages groupés au point de vente, comme les films de fardelage, sauf s'ils sont nécessaires à la manipulation ;", "les emballages de moins de 1,5 kg de fruits et légumes frais non transformés, avec des dérogations possibles ;", "la vaisselle et les emballages jetables pour les repas consommés sur place ;", "les portions individuelles (sauces, confitures, sucre, crème pour café) servies dans la restauration, sauf exceptions."] },
      ],
    },
    {
      id: "reemploi",
      title: "Emballages de transport : 40 % réutilisables en 2030",
      blocks: [
        { type: "p", text: "À partir du 1er janvier 2030, les entreprises qui transportent des produits dans l'Union avec des palettes, caisses, bacs, boîtes pliables, fûts, bidons ou films de palettisation doivent utiliser **au moins 40 % d'emballages réutilisables**. L'objectif passe à 70 % en 2040 ([article 29](" + art(29) + "))." },
        { type: "p", text: "La règle est plus stricte pour deux flux. Entre vos propres sites, et pour livrer une autre entreprise dans le même État membre, ces emballages doivent être réutilisables. Des exceptions existent, par exemple pour les marchandises dangereuses." },
      ],
    },
    {
      id: "obligations-fabricants",
      title: "Les obligations des fabricants d'emballages",
      blocks: [
        { type: "p", text: "Avant de mettre un emballage sur le marché, le fabricant réalise l'évaluation de la conformité. Il établit la documentation technique (annexe VII) puis la **déclaration UE de conformité** ([article 15](" + art(15) + "))." },
        { type: "p", text: "Il conserve ces documents cinq ans pour un emballage à usage unique et dix ans pour un emballage réutilisable." },
        { type: "p", text: "Chaque producteur s'inscrit au registre des producteurs de chaque État membre où il met des emballages à disposition pour la première fois ([article 44](" + art(44) + "))." },
      ],
    },
    {
      id: "microentreprises",
      title: "Microentreprises : les aménagements prévus",
      blocks: [
        { type: "list", items: ["Une microentreprise qui fait fabriquer ses emballages sous sa marque par un fournisseur établi dans l'Union n'est pas le fabricant : c'est le fournisseur qui l'est (article 15, paragraphe 12).", "Une microentreprise qui met à disposition au plus 1 000 kg d'emballages par an dans un État membre est exemptée des objectifs de réemploi pour cette année (article 29, paragraphe 13).", "Les États membres peuvent autoriser les microentreprises de la restauration à garder certains emballages à usage unique, si leur remplacement est techniquement impossible (article 25, paragraphe 4)."] },
        { type: "note", text: "Une microentreprise compte moins de 10 personnes et un chiffre d'affaires ou un bilan annuel de 2 millions d'euros au plus (recommandation 2003/361/CE)." },
      ],
    },
    {
      id: "que-faire",
      title: "Que faire dès maintenant ?",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Faire l'inventaire de vos emballages", text: "Pour chaque référence : matériau, poids, part de plastique, usage (vente, groupé, transport) et fournisseur." },
            { title: "Demander les preuves PFAS à vos fournisseurs", text: "Pour les emballages au contact des aliments, la limite s'applique déjà." },
            { title: "Préparer la documentation technique", text: "Si vous fabriquez des emballages ou les faites fabriquer sous votre marque : évaluation de la conformité, annexe VII, déclaration UE de conformité." },
            { title: "Mesurer votre part de plastique recyclé", text: "Comparez la situation actuelle aux minimums de 2030 : un changement de matière se négocie des années à l'avance." },
            { title: "Regarder vos emballages de transport", text: "40 % réutilisables en 2030, et la totalité entre vos sites ou pour livrer un client en France." },
            { title: "Suivre les textes d'application", text: "Critères de recyclabilité (au plus tard le 1er janvier 2028), méthode du plastique recyclé (au plus tard le 31 décembre 2026), étiquette harmonisée et espace vide." },
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "PPWR ou loi AGEC : quelle règle s'applique ?", a: "Les deux coexistent. La loi AGEC (loi n° 2020-105 du 10 février 2020 relative à la lutte contre le gaspillage et à l'économie circulaire) reste en vigueur en France ; le PPWR est un règlement européen, directement applicable, qui prime sur une règle nationale contraire. Pour chaque obligation française sur vos emballages (filière REP, interdictions de plastiques à usage unique, information du consommateur), vérifiez donc qu'elle n'est pas remplacée ou modifiée par le PPWR et ses textes d'application." },
    { q: "Qu'est-ce que le PPWR ?", a: "Le PPWR est le règlement (UE) 2025/40 relatif aux emballages et aux déchets d'emballages. Il remplace la directive 94/62/CE et s'applique directement en France, sans transposition. Il encadre les substances dans les emballages, leur recyclabilité, leur part de plastique recyclé, leur poids, leur étiquetage et leur réemploi." },
    { q: "Depuis quand le règlement PPWR s'applique-t-il ?", a: "Le règlement a été publié au Journal officiel de l'Union européenne le 22 janvier 2025 et il est applicable depuis le 12 août 2026 (article 71). Plusieurs obligations ont des dates plus tardives : étiquetage harmonisé à partir du 12 août 2028, recyclabilité, contenu recyclé, réduction du poids et du volume, formats interdits et objectifs de réemploi à partir du 1er janvier 2030." },
    { q: "Les PFAS sont-ils interdits dans les emballages alimentaires ?", a: "Depuis le 12 août 2026, les emballages destinés à entrer en contact avec des denrées alimentaires ne peuvent plus être mis sur le marché s'ils atteignent l'une de ces valeurs : 25 ppb pour un PFAS mesuré par analyse ciblée, 250 ppb pour la somme des PFAS mesurés par analyse ciblée, ou 50 ppm pour l'ensemble des PFAS, polymères compris (article 5, paragraphe 5)." },
    { q: "Quelle part de plastique recyclé faudra-t-il en 2030 ?", a: "À partir du 1er janvier 2030 (ou trois ans après l'acte d'exécution sur la méthode de calcul, si c'est plus tard), la partie en plastique des emballages devra contenir au minimum 30 % de plastique recyclé pour les emballages sensibles au contact en PET, 10 % pour les emballages sensibles au contact dans un autre plastique, 30 % pour les bouteilles de boisson à usage unique et 35 % pour les autres emballages en plastique (article 7)." },
    { q: "Les microentreprises sont-elles exemptées du PPWR ?", a: "Pas en totalité. Une microentreprise qui fait fabriquer ses emballages auprès d'un fournisseur établi dans l'Union n'est pas considérée comme le fabricant, c'est le fournisseur qui l'est (article 15, paragraphe 12) ; une microentreprise qui met à disposition au plus 1 000 kg d'emballages par an dans un État membre est exemptée des objectifs de réemploi (article 29, paragraphe 13)." },
  ],
  sources: [
    { label: "Règlement (UE) 2025/40 du 19 décembre 2024 relatif aux emballages et aux déchets d'emballages, JOUE du 22 janvier 2025 (EUR-Lex)", url: OJ },
    { label: "Article 5 : substances dans les emballages et limites PFAS", url: art(5) },
    { label: "Article 7 : contenu recyclé minimal dans les emballages en plastique", url: art(7) },
    { label: "Article 29 : objectifs de réemploi", url: art(29) },
    { label: "Recommandation 2003/361/CE : définition des micro, petites et moyennes entreprises (EUR-Lex)", url: "https://eur-lex.europa.eu/eli/reco/2003/361/oj?locale=fr" },
  ],
  related: [
    { href: "/veille-reglementaire/environnement-qhse", label: "veille environnement et QHSE" },
    { href: "/prix/plastiques-primaires", label: "prix des plastiques" },
    { href: "/prix/emballages-carton", label: "prix des emballages en carton" },
  ],
  cta: {
    title: "Les textes d'application du PPWR, dès leur publication",
    text: "Critères de recyclabilité, étiquette harmonisée, méthode de calcul du plastique recyclé : ShiftScope suit le Journal officiel de l'Union européenne et le Journal officiel français, et vous signale les textes qui concernent vos emballages, avec la source et l'action à mener.",
  },
};
