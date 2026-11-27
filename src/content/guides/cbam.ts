import type { Guide } from "@/lib/guides";

const CONSO = "https://eur-lex.europa.eu/legal-content/FR/TXT/HTML/?uri=CELEX:02023R0956-20251020";

const PRIX = "https://taxation-customs.ec.europa.eu/carbon-border-adjustment-mechanism/price-cbam-certificates_en";
const DGEC = "https://www.ecologie.gouv.fr/politiques-publiques/mecanisme-dajustement-carbone-aux-frontieres-macf";
const WEBINAIRE = "https://www.ecologie.gouv.fr/sites/default/files/documents/20251211_Webinaire7_DGEC_DGDDI%20vF.pdf";
const PORTAIL = "https://www.douane.gouv.fr/service-en-ligne/portail-dacces-national-au-registre-europeen-macfcbam-periode-definitive";

/**
 * Règlement (UE) 2023/956 (CBAM / MACF), relu dans la version consolidée du 20 octobre 2025 sur EUR-Lex.
 * Mise à jour du 27/11/2026 : démarches en France d'après le webinaire DGEC/DGDDI du 11/12/2025 (statut délivré par la DGEC,
 * registre MACF via douane.gouv.fr, demandes avant le 31/03/2026) ; prix des certificats 2026 d'après la page de la
 * Commission (T1 75,36 €, T2 75,28 €, T3 82,32 € publié le 05/10/2026 ; prix hebdomadaire à partir de 2027).
 */
export const CBAM: Guide = {
  slug: "cbam-mecanisme-ajustement-carbone-frontieres",
  title: "CBAM (MACF) : le mécanisme d'ajustement carbone aux frontières expliqué aux importateurs",
  seoTitle: "CBAM 2026 : douane, prix et déclarant autorisé",
  description:
    "CBAM ou MACF : produits visés, seuil de 50 tonnes, statut de déclarant autorisé en douane, prix des certificats en 2026, déclaration en 2027.",
  targets: ["cbam", "mécanisme d'ajustement carbone", "macf", "taxe carbone aux frontières", "cbam douane", "prix certificat cbam", "déclarant macf autorisé"],
  published: "2026-11-12",
  updated: "2026-11-27",
  themeSlug: "achats-commerce-international",
  intro: [
    {
      type: "p",
      text: "**Le CBAM (Carbon Border Adjustment Mechanism), ou MACF en français, est le mécanisme d'ajustement carbone aux frontières créé par le règlement (UE) 2023/956.** Il fait payer aux importateurs le carbone émis pour produire, hors de l'Union, certaines marchandises très émettrices : ciment, fer et acier, aluminium, engrais, électricité et hydrogène.",
    },
    {
      type: "p",
      text: "La phase de déclaration seule s'est terminée fin 2025. **Depuis le 1er janvier 2026, le régime définitif s'applique** : seul un déclarant MACF autorisé peut importer ces marchandises, avec une déclaration annuelle et des certificats à restituer, pour la première fois en 2027. Un seuil de 50 tonnes par an exempte les petits importateurs.",
    },
  ],
  essentiel: {
    concerne: "Les importateurs de ciment, fer et acier, aluminium, engrais, électricité et hydrogène produits hors de l'Union, au-delà de 50 tonnes par an.",
    quand: "Régime définitif depuis le 1er janvier 2026. Certificats vendus à partir du 1er février 2027. Première déclaration annuelle au 30 septembre 2027.",
    quoiFaire: "Lister vos importations hors Union par code douanier, calculer votre masse nette annuelle, désigner le déclarant autorisé, demander les données d'émissions à vos fournisseurs.",
    risque: "Une amende pour chaque certificat non restitué, alignée sur l'amende pour émissions excédentaires du système européen de quotas (article 26).",
  },
  quiz: {
    rule: "all",
    questions: [
      "Importez-vous depuis un pays hors de l'Union du ciment, de la fonte, du fer, de l'acier, de l'aluminium, des engrais ou de l'hydrogène, y compris sous forme de produits (tubes, vis, profilés…) ?",
      "Ces importations dépassent-elles 50 tonnes au total sur l'année ?",
    ],
    yes: "Le CBAM vous concerne pleinement : vous, ou votre représentant en douane, devez être déclarant MACF autorisé, déclarer vos importations chaque année et restituer des certificats à partir de 2027.",
    partial: "Vous êtes sans doute exempté par le seuil de 50 tonnes par an. Surveillez vos volumes : au-delà, toutes les importations de l'année deviennent soumises au CBAM.",
    no: "Le CBAM ne vous concerne pas directement. Vos fournisseurs qui importent ces matières pourront toutefois en répercuter le coût dans leurs prix.",
  },
  sections: [
    {
      id: "produits",
      title: "Quels produits sont concernés par le CBAM ?",
      blocks: [
        { type: "p", text: "Le CBAM vise les marchandises de l'annexe I, originaires d'un pays tiers et importées dans l'Union, ainsi que les produits transformés qui en sont issus sous perfectionnement actif ([article 2](" + CONSO + ")). Les familles concernées :" },
        { type: "list", items: ["**ciment** (dont le clinker) ;", "**fonte, fer et acier**, y compris de nombreux produits en acier (tubes, profilés, vis, boulons…) ;", "**aluminium** et produits en aluminium ;", "**engrais** ;", "**électricité** ;", "**hydrogène**."] },
        { type: "note", text: "La liste exacte se lit par code de la nomenclature combinée (NC) dans l'annexe I. Vérifiez vos codes douaniers : un même produit fini peut être visé ou non selon son code." },
      ],
    },
    {
      id: "seuil",
      title: "Le seuil de 50 tonnes : qui est exempté ?",
      blocks: [
        { type: "p", text: "Un importateur est exempté des obligations du CBAM lorsque la **masse nette de ses importations de l'année civile ne dépasse pas 50 tonnes**, tous codes NC confondus ([article 2 bis et annexe VII](" + CONSO + ")). Il déclare cette exemption dans sa déclaration en douane." },
        { type: "p", text: "Si le seuil est dépassé en cours d'année, **toutes les importations de l'année** deviennent soumises au CBAM, pas seulement celles au-delà de 50 tonnes. L'exemption ne s'applique pas à l'électricité ni à l'hydrogène." },
        {
          type: "quote",
          text: "Le seuil unique fondé sur la masse visé à l'article 2 bis est fixé à 50 tonnes de masse nette.",
          cite: "Règlement (UE) 2023/956 consolidé, annexe VII, point 1",
          url: CONSO,
        },
      ],
    },
    {
      id: "calendrier",
      title: "Le calendrier du CBAM",
      blocks: [
        {
          type: "table",
          head: ["Date", "Ce qui change", "Article"],
          rows: [
            ["1er octobre 2023", "Début de la période transitoire : déclarations d'émissions, sans paiement.", "art. 36"],
            ["1er janvier 2026", "Régime définitif : importation par un déclarant MACF autorisé, seuil de 50 tonnes, obligations de déclaration.", "art. 2 bis, 4, 6 et 36"],
            ["31 mars 2026", "Date limite pour qu'une demande de statut en cours d'instruction permette de continuer à importer en attendant la décision.", "DGEC"],
            ["2026, chaque trimestre", "Publication du prix des certificats : 75,36 € (1er trimestre), 75,28 € (2e), 82,32 € (3e, publié le 5 octobre 2026).", "art. 21"],
            ["1er février 2027", "Début de la vente des certificats MACF sur une plateforme commune.", "art. 20"],
            ["À partir de 2027", "À chaque fin de trimestre, détenir des certificats couvrant au moins 50 % des émissions importées depuis le début de l'année.", "art. 22"],
            ["30 septembre 2027", "Première déclaration annuelle (pour 2026) et première restitution de certificats.", "art. 6 et 22"],
          ],
        },
      ],
    },
    {
      id: "declarant",
      title: "Le statut de déclarant MACF autorisé",
      blocks: [
        { type: "p", text: "Les marchandises visées ne peuvent être importées que par un **déclarant MACF autorisé** ([article 4](" + CONSO + ")). L'importateur établi dans un État membre demande ce statut avant d'importer (article 5)." },
        { type: "p", text: "Un représentant en douane indirect peut aussi obtenir ce statut et agir pour le compte de l'importateur. Pour une PME qui passe par un transitaire, c'est la première question à lui poser." },
      ],
    },
    {
      id: "douane-france",
      title: "CBAM et douane en France : demander le statut de déclarant autorisé",
      blocks: [
        { type: "p", text: "En France, **le statut de déclarant MACF autorisé est délivré par la Direction générale de l'énergie et du climat (DGEC)**, après instruction de la demande déposée sur le registre européen MACF ; la douane (DGDDI) contrôle les importations ([webinaire DGEC et DGDDI du 11 décembre 2025](" + WEBINAIRE + "))." },
        {
          type: "steps",
          items: [
            { title: "Avoir un compte douane.gouv.fr certifié", text: "Le compte doit être certifié et habilité à se connecter au registre MACF." },
            { title: "Se connecter au registre MACF", text: "Par le [portail d'accès national au registre européen MACF](" + PORTAIL + ") sur douane.gouv.fr, en suivant strictement la procédure décrite." },
            { title: "Déposer la demande avec l'EORI du SIREN", text: "Une demande déposée avec un numéro EORI rattaché à un SIRET (un établissement) est refusée." },
            { title: "Suivre la demande", text: "Une fois accordée, l'autorisation apparaît avec un numéro de compte de la forme « CBAM-FR-… » au statut « active »." },
          ],
        },
        { type: "p", text: "**Au-dessus du seuil de 50 tonnes et sans autorisation, la marchandise n'est pas libérée en douane** avant la mise en conformité, et l'importateur risque une amende douanière. Les importateurs qui avaient déposé leur demande avant le 31 mars 2026 peuvent continuer à importer pendant son instruction. Le guide pratique de l'importateur et une calculatrice de coût sont publiés [sur le site de la DGEC](" + DGEC + ")." },
      ],
    },
    {
      id: "prix-certificats",
      title: "Prix des certificats CBAM et coût pour l'importateur",
      blocks: [
        { type: "p", text: "Le prix d'un certificat MACF suit celui des quotas du système européen d'échange de quotas d'émission (SEQE-UE). **En 2026, la Commission publie un prix par trimestre ; à partir de 2027, un prix par semaine** ([Commission européenne, prix des certificats](" + PRIX + "))." },
        {
          type: "table",
          head: ["Période d'importation", "Prix d'un certificat (1 tonne de CO2)", "Publié le"],
          rows: [
            ["1er trimestre 2026", "75,36 €", "7 avril 2026"],
            ["2e trimestre 2026", "75,28 €", "6 juillet 2026"],
            ["3e trimestre 2026", "82,32 €", "5 octobre 2026"],
          ],
        },
        { type: "p", text: "Le nombre de certificats à restituer correspond aux émissions intrinsèques des marchandises importées, diminuées du prix du carbone déjà payé dans le pays d'origine et d'un ajustement qui reflète l'allocation gratuite dont bénéficient encore les producteurs européens (facteur MACF de 97,5 % en 2026, qui diminue ensuite). Cet ajustement se calcule sur des référentiels, pas sur vos émissions réelles : la DGEC met en garde contre l'idée que seules 2,5 % des émissions seraient payantes." },
        { type: "note", text: "Sans données d'émissions réelles de vos fournisseurs, ce sont des valeurs par défaut, majorées, qui s'appliquent : demander ces données reste le meilleur moyen de limiter le coût." },
      ],
    },
    {
      id: "declaration-certificats",
      title: "Déclaration annuelle et certificats MACF",
      blocks: [
        { type: "p", text: "**Au plus tard le 30 septembre de chaque année**, le déclarant autorisé dépose dans le registre MACF une déclaration pour l'année précédente : quantités importées par type de marchandise et émissions intrinsèques correspondantes (article 6). La première déclaration, pour 2026, est due en 2027." },
        { type: "p", text: "À la même date, il **restitue un nombre de certificats MACF** correspondant aux émissions déclarées et vérifiées (article 22). Les certificats sont vendus à partir du 1er février 2027 par chaque État membre, sur une plateforme centrale commune (article 20)." },
      ],
    },
    {
      id: "sanctions",
      title: "Sanctions",
      blocks: [
        { type: "p", text: "Un déclarant qui ne restitue pas, au 30 septembre, les certificats correspondant à ses importations de l'année précédente paie une **amende pour chaque certificat manquant**. Son montant est aligné sur l'amende pour émissions excédentaires du système européen d'échange de quotas, majorée selon ses règles (article 26)." },
      ],
    },
    {
      id: "que-faire",
      title: "Que faire dès maintenant ?",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Lister vos importations hors Union par code NC", text: "Acier, aluminium, ciment, engrais, hydrogène, électricité : repérez les codes de l'annexe I." },
            { title: "Calculer votre masse nette annuelle", text: "En dessous de 50 tonnes sur l'année, vous êtes exempté ; au-dessus, tout est couvert." },
            { title: "Clarifier qui sera déclarant autorisé", text: "Vous-même ou votre représentant en douane indirect : le statut est nécessaire avant d'importer." },
            { title: "Demander les données d'émissions à vos fournisseurs", text: "Sans données réelles, ce sont des valeurs par défaut qui s'appliquent." },
            { title: "Prévoir le budget des certificats", text: "Achat à partir de février 2027, 50 % des émissions couvertes à chaque fin de trimestre." },
          ],
        },
      ],
    },
  ],
  faq: [
    { q: "Qu'est-ce que le CBAM ?", a: "Le CBAM (Carbon Border Adjustment Mechanism), ou MACF en français, est le mécanisme d'ajustement carbone aux frontières créé par le règlement (UE) 2023/956. Il fait payer aux importateurs le carbone émis pour produire hors de l'Union le ciment, le fer et l'acier, l'aluminium, les engrais, l'électricité et l'hydrogène." },
    { q: "Quelle est la différence entre CBAM et MACF ?", a: "Aucune : CBAM est le sigle anglais (Carbon Border Adjustment Mechanism) et MACF le sigle français (mécanisme d'ajustement carbone aux frontières) du même dispositif, créé par le règlement (UE) 2023/956." },
    { q: "Une PME qui importe peu est-elle concernée par le CBAM ?", a: "Un importateur est exempté lorsque la masse nette de ses importations de marchandises visées ne dépasse pas 50 tonnes sur l'année civile (article 2 bis et annexe VII). Au-delà, toutes les importations de l'année sont couvertes. L'exemption ne s'applique pas à l'électricité ni à l'hydrogène." },
    { q: "Quand faut-il acheter des certificats CBAM ?", a: "Les certificats MACF sont vendus à partir du 1er février 2027 (article 20). À partir de 2027, le déclarant doit détenir à chaque fin de trimestre des certificats couvrant au moins 50 % des émissions importées depuis le début de l'année, puis restituer le total au plus tard le 30 septembre de l'année suivante (article 22)." },
    { q: "Quel est le prix d'un certificat CBAM en 2026 ?", a: "Pour les importations de 2026, la Commission publie un prix par trimestre, fondé sur le prix des quotas du système européen d'échange : 75,36 € pour le 1er trimestre, 75,28 € pour le 2e et 82,32 € pour le 3e (publié le 5 octobre 2026). À partir de 2027, le prix est publié chaque semaine." },
    { q: "Comment devenir déclarant MACF autorisé en France ?", a: "Avec un compte douane.gouv.fr certifié et habilité, en déposant la demande sur le registre européen MACF, accessible par le portail national de douane.gouv.fr, avec l'EORI rattaché au SIREN. Le statut est délivré par la DGEC. Au-dessus de 50 tonnes par an, une marchandise importée sans ce statut n'est pas libérée en douane." },
    { q: "Qui doit faire la déclaration CBAM ?", a: "Le déclarant MACF autorisé : l'importateur établi dans un État membre ou son représentant en douane indirect, qui doit obtenir ce statut avant d'importer (articles 4 et 5). La déclaration annuelle est déposée au plus tard le 30 septembre, pour la première fois en 2027 pour l'année 2026 (article 6)." },
  ],
  sources: [
    { label: "Règlement (UE) 2023/956 établissant un mécanisme d'ajustement carbone aux frontières, version consolidée du 20 octobre 2025 (EUR-Lex)", url: CONSO },
    { label: "Fiche du règlement et historique de ses modifications (EUR-Lex)", url: "https://eur-lex.europa.eu/legal-content/FR/ALL/?uri=CELEX:32023R0956" },
    { label: "Prix des certificats MACF (Commission européenne)", url: PRIX },
    { label: "Mécanisme d'ajustement carbone aux frontières : webinaire DGEC et DGDDI du 11 décembre 2025 (PDF)", url: WEBINAIRE },
    { label: "Mécanisme d'ajustement carbone aux frontières : guide de l'importateur et calculatrice (DGEC)", url: DGEC },
  ],
  related: [
    { href: "/veille-reglementaire/achats-commerce-international", label: "veille achats et commerce international" },
    { href: "/prix/acier", label: "prix de l'acier" },
    { href: "/prix/aluminium", label: "prix de l'aluminium" },
  ],
  cta: {
    title: "CBAM, antidumping, douane : les textes qui touchent vos importations",
    text: "ShiftScope suit le Journal officiel de l'Union européenne et le Journal officiel français. Indiquez vos matières et vos pays d'approvisionnement : vous recevez les textes qui les concernent, avec la source et l'action à mener, et le prix officiel de vos matières.",
  },
};
