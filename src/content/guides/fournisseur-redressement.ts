import type { Guide } from "@/lib/guides";

const DECLARER = "https://entreprendre.service-public.gouv.fr/vosdroits/F22359";
const REDRESSEMENT = "https://entreprendre.service-public.gouv.fr/vosdroits/F37434";
const JUSTICE = "https://www.justice.fr/fiche/declarer-creances-partenaire-commercial-procedure-collective";
const BODACC = "https://www.bodacc.fr";

/**
 * Fournisseur en redressement judiciaire, relu le 14/11/2026 : fiches service-public.gouv.fr F22359 (déclarer ses créances,
 * vérifiée le 08/10/2026) et F37434 (redressement judiciaire d'une société, vérifiée le 01/01/2025), fiche justice.fr
 * (mise à jour le 27/11/2024). Contrats en cours (article L622-13) et revendication sous trois mois (article L624-9) :
 * code de commerce.
 */
export const FOURNISSEUR_REDRESSEMENT: Guide = {
  slug: "fournisseur-redressement-judiciaire",
  title: "Fournisseur en redressement judiciaire : que faire ? Le guide de l'acheteur",
  seoTitle: "Fournisseur en redressement : délais à tenir",
  description:
    "Fournisseur en redressement judiciaire : déclarer votre créance sous 2 mois, revendiquer vos outillages sous 3 mois, sécuriser vos livraisons.",
  targets: ["fournisseur en redressement", "fournisseur en redressement judiciaire", "déclaration de créance", "défaillance fournisseur"],
  published: "2026-11-14",
  updated: "2026-11-14",
  themeSlug: "achats-commerce-international",
  intro: [
    {
      type: "p",
      text: "**Quand un fournisseur en redressement judiciaire est publié au BODACC, l'acheteur a deux urgences : protéger ses approvisionnements et protéger son argent.** Le redressement judiciaire n'arrête pas l'activité du fournisseur : il ouvre une période d'observation pendant laquelle l'entreprise continue de produire, sous le contrôle d'un administrateur judiciaire, le temps de trouver une solution.",
    },
    {
      type: "p",
      text: "Pour un client, les délais sont courts : **2 mois après la publication du jugement d'ouverture au BODACC pour déclarer une créance** (acompte versé, avoir non remboursé, pénalités), **3 mois pour revendiquer les biens qui vous appartiennent** et qui sont chez le fournisseur (moules, outillages, matière confiée). Ce guide donne les étapes, dans l'ordre.",
    },
  ],
  essentiel: {
    concerne: "Toute entreprise dont un fournisseur fait l'objet d'une procédure de sauvegarde, de redressement ou de liquidation judiciaire, surtout s'il est fournisseur unique ou détient vos outillages.",
    quand: "Dès la publication du jugement d'ouverture au BODACC : 2 mois pour déclarer vos créances, 3 mois pour revendiquer vos biens, période d'observation de 18 mois au plus.",
    quoiFaire: "Évaluer l'impact sur vos livraisons, déclarer vos créances au mandataire judiciaire, revendiquer vos outillages, sécuriser du stock et qualifier un second fournisseur.",
    risque: "Une créance non déclarée à temps ne sera pas payée (forclusion) ; un outillage non revendiqué peut être vendu avec les actifs du fournisseur ; une rupture de livraison peut arrêter votre production.",
  },
  quiz: {
    rule: "any",
    questions: [
      "Un de vos fournisseurs a-t-il été publié au BODACC pour une sauvegarde, un redressement ou une liquidation judiciaire ?",
      "Lui avez-vous versé un acompte, ou détient-il des moules, outillages ou matières qui vous appartiennent ?",
    ],
    yes: "Agissez maintenant : vérifiez la date de publication au BODACC, déclarez vos créances au mandataire judiciaire sous 2 mois et revendiquez vos biens sous 3 mois.",
    no: "Rien d'urgent. Faites surveiller vos fournisseurs critiques au BODACC : vous saurez le jour même si l'un d'eux entre en procédure collective.",
  },
  sections: [
    {
      id: "comprendre",
      title: "Sauvegarde, redressement, liquidation : ce que cela veut dire",
      blocks: [
        {
          type: "table",
          head: ["Procédure", "Situation du fournisseur", "Conséquence pour vous"],
          rows: [
            ["Sauvegarde", "Des difficultés, mais pas en cessation des paiements. Période d'observation de 12 mois au plus.", "L'activité continue. Déclarez vos créances, surveillez."],
            ["Redressement judiciaire", "En cessation des paiements, mais l'activité peut être sauvée. Période d'observation de 18 mois au plus.", "L'activité continue sous contrôle. Déclarez, revendiquez, sécurisez vos livraisons."],
            ["Liquidation judiciaire", "Redressement impossible : l'activité s'arrête, sauf maintien provisoire de quelques mois.", "Rupture prévisible des livraisons. Agissez sans attendre."],
          ],
        },
        { type: "p", text: "En redressement, la période d'observation dure 6 mois, renouvelable une fois, et peut aller jusqu'à 18 mois à la demande du ministère public ([service-public.gouv.fr](" + REDRESSEMENT + ")). Elle se termine par un **plan de redressement** (jusqu'à 10 ans pour payer les dettes), un **plan de cession** à un repreneur, ou une **liquidation judiciaire**." },
      ],
    },
    {
      id: "jour-j",
      title: "Le jour de la publication au BODACC : évaluer votre exposition",
      blocks: [
        { type: "p", text: "Le jugement d'ouverture est publié par le greffe au [BODACC](" + BODACC + "), avec le nom du mandataire judiciaire et, le cas échéant, de l'administrateur. **Notez la date de publication** : elle fait courir vos délais." },
        { type: "p", text: "Faites ensuite le point en interne, avec les achats, la production et la comptabilité :" },
        {
          type: "list",
          items: [
            "**Quels articles** ce fournisseur vous livre, avec quel **stock** et quelle **couverture en semaines** ;",
            "s'il est **fournisseur unique**, et combien de temps prendrait la qualification d'un autre ;",
            "**ce qu'il vous doit** : acomptes versés, avoirs, pénalités de retard, pièces payées non livrées ;",
            "**ce qui vous appartient chez lui** : moules, outillages, gabarits, matière première ou composants confiés ;",
            "**ce que vous lui devez** : factures à payer, pour éviter les doubles paiements et les erreurs.",
          ],
        },
      ],
    },
    {
      id: "contrats",
      title: "Vos commandes et contrats en cours",
      blocks: [
        { type: "p", text: "L'ouverture d'un redressement judiciaire **ne met pas fin aux contrats en cours** : c'est l'administrateur judiciaire qui décide lesquels se poursuivent ([service-public.gouv.fr](" + REDRESSEMENT + ")). Une clause qui prévoit la résiliation du seul fait de l'ouverture de la procédure n'a pas d'effet (article L622-13 du code de commerce)." },
        { type: "p", text: "Si vous ne savez pas si vos commandes seront honorées, vous pouvez **interroger l'administrateur par lettre recommandée** sur la poursuite du contrat : sans réponse dans le délai d'un mois, le contrat est résilié de plein droit. Pendant la période d'observation, les livraisons faites après le jugement doivent vous être facturées et payées normalement, et vous restez tenu de payer ce que vous recevez." },
        { type: "note", text: "Les sommes nées après le jugement d'ouverture et nécessaires à l'activité sont payées à leur échéance : un fournisseur en redressement peut donc continuer à travailler avec vous, à condition de bien distinguer les factures d'avant et d'après le jugement." },
      ],
    },
    {
      id: "creances",
      title: "Déclarer vos créances : 2 mois, pas un jour de plus",
      blocks: [
        { type: "p", text: "Toute somme que le fournisseur vous devait au jour du jugement d'ouverture doit être **déclarée au mandataire judiciaire dans les 2 mois de la publication au BODACC** (4 mois si vous n'êtes pas situé en métropole) ([service-public.gouv.fr](" + DECLARER + "))." },
        {
          type: "quote",
          text: "Le créancier qui n'a pas déclaré sa créance dans le délai (2 mois) ne peut pas en obtenir le règlement : il est considéré comme forclos.",
          cite: "service-public.gouv.fr, Déclarer ses créances envers un partenaire commercial en procédure collective",
          url: DECLARER,
        },
        {
          type: "list",
          items: [
            "**Par lettre recommandée avec accusé de réception**, au mandataire judiciaire dont le nom figure dans l'annonce du BODACC ;",
            "en indiquant le **montant dû au jour du jugement**, les échéances à venir, le calcul des intérêts éventuels ;",
            "avec les **pièces justificatives** (bons de commande, factures d'acompte, avoirs) listées sur un bordereau ([justice.fr](" + JUSTICE + "))." ,
          ],
        },
        { type: "p", text: "Un oubli n'est pas toujours définitif : si le retard n'est pas de votre fait, vous pouvez demander au juge-commissaire un **relevé de forclusion dans les 6 mois** suivant la publication au BODACC. Mieux vaut ne pas en arriver là." },
      ],
    },
    {
      id: "revendiquer",
      title: "Récupérer vos moules, outillages et matières : 3 mois",
      blocks: [
        { type: "p", text: "Les biens qui vous appartiennent et qui sont chez le fournisseur ne font pas partie de ses actifs, mais il faut le faire valoir. La **demande en revendication** s'adresse à l'administrateur ou au mandataire judiciaire **dans les 3 mois suivant la publication du jugement d'ouverture** (article L624-9 du code de commerce)." },
        {
          type: "list",
          items: [
            "Rassemblez les preuves de propriété : factures d'achat des moules, contrats d'outillage, bons de mise à disposition de matière ;",
            "identifiez chaque bien (numéro, photo, emplacement) ;",
            "envoyez la demande par lettre recommandée, en demandant la restitution ou la confirmation qu'ils restent à votre disposition pour la suite du contrat.",
          ],
        },
        { type: "note", text: "Un outillage non revendiqué à temps risque d'être vendu avec les actifs du fournisseur, en cas de plan de cession ou de liquidation : c'est souvent la perte la plus coûteuse pour un industriel." },
      ],
    },
    {
      id: "plan-action",
      title: "Le plan d'action de l'acheteur",
      blocks: [
        {
          type: "steps",
          items: [
            { title: "Jour 1 : noter la date de publication au BODACC", text: "Elle fait courir vos délais de 2 et 3 mois ; mettez-les dans l'agenda." },
            { title: "Semaine 1 : mesurer votre exposition", text: "Articles, stock, couverture, fournisseur unique ou non, sommes dues dans les deux sens, biens chez lui." },
            { title: "Semaine 1 : parler au fournisseur et à l'administrateur", text: "Capacité de livraison, commandes en cours, conditions de paiement pendant la période d'observation." },
            { title: "Semaine 2 : sécuriser l'approvisionnement", text: "Stock de sécurité si possible, consultation et qualification d'un second fournisseur." },
            { title: "Avant 2 mois : déclarer vos créances", text: "Lettre recommandée au mandataire judiciaire, avec les justificatifs." },
            { title: "Avant 3 mois : revendiquer vos biens", text: "Moules, outillages, matière confiée : preuves de propriété à l'appui." },
            { title: "Ensuite : suivre la procédure", text: "Renouvellement de la période d'observation, plan de redressement, plan de cession ou liquidation : chaque jugement est publié au BODACC." },
          ],
        },
      ],
    },
    {
      id: "anticiper",
      title: "Anticiper : repérer les signaux avant le jugement",
      blocks: [
        { type: "p", text: "Un redressement judiciaire arrive rarement sans signes avant-coureurs : retards de livraison répétés, demandes d'acomptes inhabituelles, départs de dirigeants, comptes non publiés, privilèges inscrits, articles de presse sur un site en difficulté. Les suivre pour vos fournisseurs critiques vous laisse le temps de constituer du stock et de qualifier une alternative." },
        { type: "p", text: "C'est ce que fait la veille fournisseurs de [ShiftScope](/logiciel-veille-reglementaire) : chaque jour, les annonces du BODACC et l'actualité de vos fournisseurs sont rapprochées de votre référentiel, avec un score de risque et l'action suggérée." },
      ],
    },
  ],
  faq: [
    { q: "Que faire quand un fournisseur est en redressement judiciaire ?", a: "Notez la date de publication du jugement au BODACC, mesurez votre exposition (stock, fournisseur unique, sommes dues, outillages chez lui), déclarez vos créances au mandataire judiciaire dans les 2 mois, revendiquez vos biens dans les 3 mois et préparez un second fournisseur." },
    { q: "Un fournisseur en redressement judiciaire peut-il continuer à livrer ?", a: "Oui. Le redressement judiciaire ouvre une période d'observation pendant laquelle l'activité continue, sous le contrôle d'un administrateur judiciaire. Les contrats en cours ne prennent pas fin du seul fait de la procédure : l'administrateur décide lesquels se poursuivent." },
    { q: "Quel est le délai pour déclarer une créance ?", a: "2 mois à compter de la publication du jugement d'ouverture au BODACC, ou 4 mois si le créancier n'est pas situé en métropole. Passé ce délai, la créance ne peut plus être payée, sauf relevé de forclusion demandé au juge-commissaire dans les 6 mois." },
    { q: "Comment récupérer un moule ou un outillage chez un fournisseur en redressement ?", a: "Par une demande en revendication adressée à l'administrateur ou au mandataire judiciaire dans les 3 mois suivant la publication du jugement d'ouverture (article L624-9 du code de commerce), avec les preuves de propriété : factures, contrat d'outillage, photos et numéros des biens." },
    { q: "Faut-il continuer à payer un fournisseur en redressement ?", a: "Oui pour ce qu'il vous livre : les livraisons faites après le jugement d'ouverture se paient normalement. Les sommes qu'il vous devait avant le jugement, elles, se déclarent au mandataire judiciaire. Distinguez bien les factures d'avant et d'après le jugement." },
    { q: "Combien de temps dure un redressement judiciaire ?", a: "La période d'observation dure 6 mois, renouvelable une fois, et peut aller jusqu'à 18 mois. Elle se termine par un plan de redressement (jusqu'à 10 ans), un plan de cession à un repreneur ou une liquidation judiciaire." },
  ],
  sources: [
    { label: "Déclarer ses créances envers un partenaire commercial en procédure collective (service-public.gouv.fr, vérifié le 8 octobre 2026)", url: DECLARER },
    { label: "Redressement judiciaire d'une société (service-public.gouv.fr)", url: REDRESSEMENT },
    { label: "Déclarer ses créances envers un partenaire commercial en procédure collective (justice.fr)", url: JUSTICE },
    { label: "Bulletin officiel des annonces civiles et commerciales (BODACC)", url: BODACC },
  ],
  related: [
    { href: "/veille-reglementaire/achats-commerce-international", label: "veille achats et commerce international" },
    { href: "/guides/formule-revision-prix-indice-insee", label: "formule de révision des prix" },
  ],
  cta: {
    title: "Sachez le jour même si un fournisseur entre en procédure collective",
    text: "ShiftScope surveille chaque jour le BODACC, Sirene et la presse pour vos fournisseurs, leurs marques et leurs filiales. Importez votre référentiel : chaque événement est noté selon votre exposition, avec l'action à mener.",
  },
};
