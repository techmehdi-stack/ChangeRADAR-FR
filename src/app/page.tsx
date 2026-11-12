import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { LEGAL } from "@/lib/legal";
import { faqLd, organizationLd, siteBase, softwareLd, websiteLd } from "@/lib/structured-data";
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { demoConfigured } from "@/lib/public-demo";
import { HeroVisual } from "@/components/landing/hero-visual";
import { SiteFooter } from "@/components/site-footer";
import { loadSiteStats } from "@/lib/site-stats";
import { KICKOFF_MINUTES, KICKOFF_STEPS, KICKOFF_URL } from "@/lib/kickoff";
import { LogisticsScene } from "@/components/landing/illustrations";
import {
  IconArrow, IconBuilding, IconChart, IconCheck, IconClock, IconDoc, IconNetwork, IconEuro, IconLeaf, IconPlay, IconRadio, IconScale, IconShield, IconTruck, IconUsers, IconX,
} from "@/components/landing/icons";

export const metadata: Metadata = {
  title: { absolute: "ShiftScope : veille réglementaire et marché des PME" },
  description:
    "Veille réglementaire, prix des matières, fournisseurs et appels d'offres pour les PME industrielles : seulement ce qui vous concerne. Essai gratuit.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "ShiftScope — Anticipez les changements qui impactent votre entreprise",
    description: "Les textes qui s'appliquent à votre entreprise, le prix de vos matières, l'actualité de votre secteur et de vos concurrents. Essai gratuit 14 jours.",
    locale: "fr_FR",
    type: "website",
  },
};

const SIGNUP = "/inscription";
const DEMO = "/demande-demo";
const QUOTE = "/demande-demo?type=devis";

function PrimaryCta({ children = "Essayer gratuitement", className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <Link href={SIGNUP} className={`inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 transition hover:bg-brand-500 ${className}`}>
      {children} <IconArrow width={16} height={16} />
    </Link>
  );
}

function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${dark ? "text-brand-300" : "text-brand-700"}`}>{children}</p>;
}

function SectionTitle({ eyebrow, title, intro }: { eyebrow?: string; title: string; intro?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">{title}</h2>
      {intro && <p className="mt-4 text-base leading-7 text-zinc-600">{intro}</p>}
    </div>
  );
}

const FAQ = [
  { q: "ShiftScope remplace-t-il un juriste ou un organisme certificateur ?", a: "Non. ShiftScope vous aide à ne pas manquer une évolution, à savoir où regarder et à tracer vos décisions. Les synthèses sont informatives et doivent être vérifiées dans le texte officiel ; elles ne constituent pas un conseil juridique et ne garantissent pas votre conformité." },
  { q: "Comment savoir si le résumé et la fiche d'impact sont fiables ?", a: "Chaque alerte affiche la comparaison avant/après et le lien vers le document d'origine. Le résumé ne s'appuie que sur le texte récupéré, et chaque élément de la fiche d'impact est justifié par le passage qui l'a déclenché ou par un lien de votre cartographie." },
  { q: "Quelles sources sont surveillées ?", a: "Le Journal officiel de la République française et les accords de conventions collectives (via l'API officielle Légifrance), les actualités de la doctrine fiscale (BOFiP) et le Journal officiel de l'Union européenne (EUR-Lex), collectés chaque jour ; la situation légale de vos fournisseurs, concurrents et clients (Sirene, BODACC, Géorisques) et les marchés publics qu'ils remportent (BOAMP) ; les prix des matières (INSEE, Commission européenne, office statistique allemand) ; la presse (titres et liens uniquement). Vous pouvez y ajouter des pages publiques précises à suivre (INRS, AIDA…)." },
  { q: "Comment fonctionne la veille fournisseurs ?", a: "Vous importez votre référentiel (Excel ou CSV, plusieurs milliers de fournisseurs) ou tapez le nom d'un fournisseur. Chaque jour, les nouveaux articles de presse et communiqués officiels sont rapprochés de vos fournisseurs, de leurs marques et filiales. Les homonymes sont filtrés : un nom courant n'est retenu qu'avec un mot de contexte. Tout événement est conservé, positif ou négatif, et qualifié par domaine. Deux indicateurs : l'importance de l'événement (gravité, portée, récence, fiabilité) et son impact potentiel pour vous (criticité, part des achats, fournisseur unique, délai). Les faits publiés sont séparés des hypothèses, l'impact est toujours présenté comme potentiel ; une analyse par IA peut compléter l'analyse automatique. Titres et liens seulement : l'article se lit chez l'éditeur." },
  { q: "Les prix des matières sont-ils en temps réel ?", a: "Non. Ce sont des indices et cours officiels, mensuels pour la plupart (INSEE, office statistique allemand) et hebdomadaires pour les céréales (Commission européenne) : de quoi suivre les tendances, préparer une négociation ou appliquer une clause d'indexation, pas d'acheter au jour le jour. Les cours en direct des bourses sont soumis à licence." },
  { q: "Comment ShiftScope sait-il qu'un texte me concerne ?", a: "Grâce à votre profil (thèmes suivis, convention collective, effectif, installations classées, substances, flotte, régime fiscal) et, si vous les importez, à vos fournisseurs, articles et achats. Chaque rapprochement est expliqué ; un lien seulement possible est signalé « à vérifier » et ne peut jamais être classé critique." },
  { q: "Faut-il une carte bancaire pour essayer ?", a: "Non. L'essai dure 14 jours (prolongeable sur demande), toutes fonctions ouvertes, sans carte bancaire ni engagement. À la fin, vos données sont conservées : vous demandez l'activation de l'abonnement si vous souhaitez continuer. Rien n'est prélevé automatiquement." },
  { q: "Est-ce que vous m'aidez à démarrer ?", a: `Oui. Un appel de démarrage de ${KICKOFF_MINUTES} minutes est offert, pendant l'essai ou avant de commencer : nous vérifions votre profil, choisissons avec vous les thèmes et les fournisseurs à suivre, importons vos achats et réglons les alertes. Vous le réservez depuis cette page ou depuis l'application.` },
  { q: "Qu'est-ce que la lettre de veille ?", a: "Une lettre gratuite, le premier mardi de chaque mois : les textes officiels les plus importants du mois pour l'industrie, les plus fortes variations des prix des matières et les échéances à venir (PPWR, CBAM, Règlement machines…). Inscription sur la page « Lettre de veille », confirmation par e-mail, désinscription en un clic dans chaque lettre." },
  { q: "Mes données sont-elles isolées de celles des autres clients ?", a: "Oui. Chaque organisation dispose d'un espace cloisonné au niveau de la base de données, testé automatiquement. Votre cartographie et vos fiches d'impact ne sont visibles que de votre équipe." },
  { q: "Faut-il importer mes données pour commencer ?", a: "Non. Le profil suffit pour les thèmes travail, fiscalité, environnement, transport et juridique. L'import Excel ou CSV de vos fournisseurs, articles, stocks et achats (facultatif) ajoute l'analyse de votre exposition sur les achats." },
];

/** Les six thèmes de veille (lot B), chacun illustré par un type de texte réellement publié. */
const THEME_CARDS = [
  { title: "Droit du travail et RH", icon: <IconUsers />, chip: "bg-emerald-50 text-emerald-700", text: "Conventions collectives, salaires minima, seuils d'effectif, formation, santé au travail.", example: "avenant salaires minima de votre convention collective." },
  { title: "Environnement et QHSE", icon: <IconLeaf />, chip: "bg-green-50 text-green-700", text: "Installations classées, déchets, substances (REACH, CLP), sécurité au travail, contact alimentaire.", example: "nouvelles valeurs d'émissions pour les ICPE soumises à autorisation." },
  { title: "Transport", icon: <IconTruck />, chip: "bg-sky-50 text-sky-700", text: "Poids lourds, temps de conduite, marchandises dangereuses, aides et obligations du secteur.", example: "règles européennes sur les véhicules utilitaires lourds." },
  { title: "Achats et commerce international", icon: <IconNetwork />, chip: "bg-brand-50 text-brand-700", text: "Antidumping, sanctions et gels d'avoirs, douane, origine des produits, défaillance de fournisseurs.", example: "enregistrement des importations de PVC d'Asie." },
  { title: "Fiscalité et comptabilité", icon: <IconEuro />, chip: "bg-amber-50 text-amber-700", text: "Impôt sur les sociétés, TVA, taxes, facturation électronique, crédits d'impôt.", example: "date d'entrée en vigueur d'une réduction de taxe." },
  { title: "Veille juridique générale", icon: <IconScale />, chip: "bg-slate-100 text-slate-700", text: "Droit des sociétés, délais de paiement, données personnelles, entreprises en difficulté.", example: "nouvelle règle sur les délais de paiement entre entreprises." },
];

/** Exemple de tri selon le profil, sur le modèle de textes réels d'octobre 2026. */
const PROFILE_EXAMPLES = [
  { kept: true, title: "Avenant à la convention collective de la plasturgie", why: "Retenu : c'est votre convention collective (correspondance exacte)." },
  { kept: true, title: "Enregistrement des importations de PVC (UE)", why: "Retenu : 2 de vos fournisseurs et 46 % de vos achats sont concernés." },
  { kept: true, title: "Agents cancérigènes ou mutagènes au travail (UE)", why: "Retenu : vous utilisez des substances dangereuses." },
  { kept: false, title: "Avenant à la convention des distributeurs conseils", why: "Écarté : autre branche professionnelle." },
  { kept: false, title: "Homologation d'une substance active de pesticide", why: "Écarté : produits phytopharmaceutiques, hors de votre activité." },
];

const USE_CASES = [
  { who: "Direction générale", situation: "Savoir chaque mois ce qui change pour l'entreprise", steps: ["Les risques prioritaires, chiffrés et expliqués", "Synthèse mensuelle PDF pour le comité de direction", "Décisions et actions tracées"] },
  { who: "RH et paie", situation: "Un avenant de votre convention collective est étendu", steps: ["Texte reconnu par votre numéro de convention (IDCC)", "Les avenants des autres branches sont écartés", "Action « mettre à jour la grille de salaires » avec échéance"] },
  { who: "Qualité, QHSE", situation: "Une règle environnementale vise vos installations", steps: ["Installation classée et substances déclarées dans votre profil", "Points à vérifier tirés du texte, sans interprétation inventée", "Responsable, échéance et historique pour les audits"] },
  { who: "Achats et exploitation", situation: "Le prix d'une matière ou une mesure antidumping vous touche", steps: ["Prix de vos matières et événements qui peuvent les faire bouger", "Actualité de vos fournisseurs, avec un score de risque et l'impact potentiel", "Vigilance financière des fournisseurs (BODACC)"] },
];

/** Vue d'ensemble de la page : les quatre angles de la veille. */
const PILLARS = [
  { title: "Réglementation", href: "#themes", icon: <IconScale />, chip: "bg-brand-50 text-brand-700", text: "Journal officiel, conventions collectives, textes européens : seulement ce qui s'applique à vous, expliqué." },
  { title: "Fournisseurs", href: "#fournisseurs", icon: <IconBuilding />, chip: "bg-emerald-50 text-emerald-700", text: "Tout événement public sur vos fournisseurs : risques, opportunités et signaux faibles, notés selon votre exposition." },
  { title: "Matières et marchés", href: "#marches", icon: <IconChart />, chip: "bg-amber-50 text-amber-700", text: "Prix officiels de plus de 70 matières, événements qui les font bouger, brevets récents." },
  { title: "Concurrents et presse", href: "#marches", icon: <IconRadio />, chip: "bg-sky-50 text-sky-700", text: "Concurrents et clients, marchés publics remportés, presse de votre secteur et géopolitique." },
];

/** Au-delà de la réglementation : les modules qui distinguent ShiftScope (veille marché, concurrents, obligations). */
const MARKET_CARDS = [
  { title: "Prix des matières premières", icon: <IconEuro />, chip: "bg-amber-50 text-amber-700", text: "Métaux, plastiques, énergie, papier, bois, céréales : plus de 70 indices officiels, avec les variations sur 3 et 12 mois et les événements qui peuvent les faire bouger (droits de douane, sanctions, mer Noire, OPEP). Avec les brevets récents sur vos matières, pour suivre l'innovation.", source: "INSEE, Commission européenne, office statistique allemand, Office européen des brevets" },
  { title: "Presse de vos marchés", icon: <IconRadio />, chip: "bg-sky-50 text-sky-700", text: "L'actualité de vos matières, de votre secteur et de la géopolitique, en tête ce qui touche vos achats. Titres et liens vers les articles d'origine.", source: "Presse française et internationale, communiqués officiels" },
  { title: "Concurrents et clients", icon: <IconNetwork />, chip: "bg-brand-50 text-brand-700", text: "Procédures collectives, comptes, changements de dirigeants, installations classées, marchés publics remportés et mentions dans la presse, pour votre entreprise et celles que vous suivez.", source: "BODACC, Sirene, Géorisques, BOAMP" },
  { title: "Obligations selon votre taille", icon: <IconScale />, chip: "bg-emerald-50 text-emerald-700", text: "Les obligations qui s'appliquent à partir de 11, 50 ou 250 salariés et selon votre activité, chacune avec son texte de référence.", source: "Code du travail, code de l'environnement, Légifrance" },
];

/**
 * Trois exemples concrets, signalés comme illustratifs : entreprises fictives, mais textes et mécanismes réels (le
 * règlement sur les câbles en acier est un vrai texte d'octobre 2026, les prix viennent des indices officiels).
 */
const STORIES = [
  {
    who: "PME de mécanique, 80 salariés",
    title: "Anticiper une mesure antidumping sur l'acier",
    before: "Un fournisseur turc livre 40 % de ses câbles en acier.",
    signal: "29 octobre 2026 : l'Union européenne soumet à enregistrement les importations de câbles en acier d'Inde, de Thaïlande et de Turquie, première étape avant des droits antidumping.",
    after: "Le texte remonte en tête du tableau de bord, rattaché au fournisseur et à la famille d'achat. L'acheteur sécurise trois mois de stock et consulte un second fournisseur avant toute hausse.",
  },
  {
    who: "Plasturgiste, 150 salariés",
    title: "Renégocier au bon moment",
    before: "Le PVC représente près de la moitié de ses achats de matières.",
    signal: "L'indice officiel du prix du PVC baisse nettement sur trois mois, alors que le contrat fournisseur est indexé sur un trimestre plus ancien.",
    after: "La variation apparaît sur la page des prix et dans le résumé du lundi. La direction des achats ouvre la renégociation avec un chiffre officiel à l'appui.",
  },
  {
    who: "Fabricant d'équipements, 220 salariés",
    title: "Réagir le jour même à un incident fournisseur",
    before: "Un fournisseur de pièces forgées est critique : pas de second fournisseur qualifié.",
    signal: "La presse annonce un arrêt de production sur un site du groupe, puis une procédure collective est publiée au BODACC pour une filiale.",
    after: "Alerte immédiate par e-mail, score de risque relevé, action « vérifier les livraisons des 6 prochaines semaines » assignée à l'acheteur, avec échéance.",
  },
];

/** Vidéo de présentation (90 secondes, sous-titrée, tournée sur la démo fictive) : fichier du site, dans public/. */
const LANDING_VIDEO = process.env.NEXT_PUBLIC_LANDING_VIDEO ?? "/video/shiftscope-90s.mp4";

function fmt(n: number) {
  return n.toLocaleString("fr-FR");
}

export default async function Home() {
  const { stats, at } = await loadSiteStats();
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* ================= En-tête + Hero (sombre) ================= */}
      <div className="relative isolate overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_72%_38%,rgba(18,107,250,0.30),transparent_58%)]" />
        <header className="sticky top-0 z-30 border-b border-white/5 bg-navy-900/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <Link href="/" aria-label="ShiftScope, accueil"><Logo tone="light" /></Link>
            <nav aria-label="Navigation de la page" className="hidden items-center gap-7 whitespace-nowrap text-sm text-white/75 lg:flex">
              <a href="#themes" className="hover:text-white">Réglementation</a>
              <a href="#fournisseurs" className="hover:text-white">Fournisseurs</a>
              <a href="#marches" className="hover:text-white">Matières et marchés</a>
              <a href="#exemples" className="hover:text-white">Exemples</a>
              <a href="#faq" className="hover:text-white">FAQ</a>
              <Link href={QUOTE} className="hover:text-white">Demander un devis</Link>
            </nav>
            <div className="flex items-center gap-2">
              <Link href="/connexion" className="hidden whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-white/85 hover:text-white xl:inline-flex">Se connecter</Link>
              <Link href={DEMO} className="hidden whitespace-nowrap rounded-lg border border-white/25 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 sm:inline-flex">Demander une démo</Link>
              <Link href={SIGNUP} className="inline-flex whitespace-nowrap rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Essai gratuit</Link>
            </div>
          </div>
        </header>

        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Réglementation · fournisseurs · matières · presse — industrie, transport, BTP
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.3rem]">
              <span className="mb-3 block text-sm font-semibold uppercase tracking-[0.14em] text-brand-300 sm:text-base">Veille réglementaire et marché des PME</span>
              Anticipez les changements qui impactent votre <span className="text-brand-400">entreprise</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-white/75">
              Les textes officiels qui s&apos;appliquent à vous, l&apos;actualité de vos fournisseurs, le prix de vos matières premières,
              votre secteur et vos concurrents. Tapez le nom de votre entreprise : seulement ce qui vous concerne, expliqué, avec l&apos;action à mener.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={SIGNUP} className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-500">
                Essai gratuit 14 jours <IconArrow width={16} height={16} />
              </Link>
              {demoConfigured() ? (
                <form action="/demo" method="post">
                  <button type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                    <IconPlay width={17} height={17} /> Voir la démo, sans inscription
                  </button>
                </form>
              ) : (
                <Link href={DEMO} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                  <IconPlay width={17} height={17} /> Demander une démonstration
                </Link>
              )}
            </div>
            <p className="mt-4 text-sm text-white/55">14 jours gratuits · Sans carte bancaire · Sans engagement · <Link href={KICKOFF_URL} className="underline decoration-white/30 underline-offset-2 hover:text-white">Appel de démarrage offert</Link></p>

            <ul className="mt-10 grid max-w-xl grid-cols-1 gap-6 border-t border-white/10 pt-8 sm:grid-cols-3">
              {[
                [<IconRadio key="i" width={22} height={22} />, "Chaque jour", "textes officiels, prix des matières et presse mis à jour"],
                [<IconShield key="i" width={22} height={22} />, "360°", "réglementation, fournisseurs, matières premières, presse et concurrents"],
                [<IconClock key="i" width={22} height={22} />, "14 jours", "d'essai gratuit, sans carte bancaire"],
              ].map(([icon, v, l], i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-0.5 text-brand-300" aria-hidden="true">{icon}</span>
                  <div><p className="text-lg font-semibold">{v}</p><p className="text-xs text-white/60">{l}</p></div>
                </li>
              ))}
            </ul>
          </div>
          <HeroVisual />
        </section>
      </div>

      <JsonLd graph={[organizationLd(siteBase(), LEGAL.editor.email), websiteLd(siteBase()), softwareLd(siteBase(), "Les textes qui s'appliquent à votre entreprise, le prix de vos matières, l'actualité de votre secteur et de vos concurrents. Essai gratuit 14 jours."), faqLd(FAQ)]} />
      <main>
        {/* ================= Sources ================= */}
        <section aria-labelledby="sources-title" className="border-b border-zinc-100 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
            {stats.length > 0 && (
              <div className="mb-10">
                <dl className="grid grid-cols-2 gap-y-8 lg:grid-cols-4 lg:divide-x lg:divide-zinc-200">
                  {stats.map((s) => (
                    <div key={s.label} className="px-2 text-center lg:px-6">
                      <dt className="sr-only">{s.label}</dt>
                      <dd>
                        <span className="block text-4xl font-semibold tabular-nums tracking-tight text-navy-900 sm:text-5xl">{fmt(s.value)}</span>
                        <span className="mx-auto mt-2 block max-w-[15rem] text-sm leading-5 text-zinc-600">
                          {s.href ? <Link href={s.href} className="hover:text-brand-700 hover:underline">{s.label}</Link> : s.label}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-6 text-center text-xs text-zinc-500">
                  Chiffres réels, comptés automatiquement dans notre base le {new Date(at).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" })}.
                </p>
              </div>
            )}
            <p id="sources-title" className="text-center text-sm text-zinc-500">Des sources officielles, collectées et triées chaque jour</p>
            <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 text-center sm:grid-cols-4 lg:grid-cols-8">
              {["Journal officiel", "EUR-Lex", "BODACC", "Sirene", "BOAMP", "INSEE", "Office européen des brevets", "Presse sous licence"].map((n) => (
                <li key={n} className="text-[15px] font-semibold text-zinc-600">{n}</li>
              ))}
            </ul>
            <p className="mt-5 text-center text-xs text-zinc-500">ShiftScope n&apos;est affilié à aucun de ces organismes. Les noms appartiennent à leurs éditeurs. <Link href="/sources-donnees" className="underline hover:text-zinc-600">Toutes les sources et leurs licences</Link></p>
          </div>
        </section>

        {/* ================= Vue d'ensemble : 4 piliers ================= */}
        <section aria-labelledby="piliers-title" className="bg-[#f4f7fc] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 id="piliers-title" className="text-center text-2xl font-semibold tracking-tight text-navy-900 sm:text-3xl">Une seule veille, quatre angles</h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-zinc-600">Tout ce qui peut changer vos obligations, vos coûts et vos approvisionnements, rapproché de votre entreprise.</p>
            <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PILLARS.map((p) => (
                <li key={p.title}>
                  <a href={p.href} className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand-300 hover:shadow-md">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${p.chip}`}>{p.icon}</span>
                    <span className="mt-3 font-semibold text-navy-900">{p.title}</span>
                    <span className="mt-1 flex-1 text-sm leading-6 text-ink-muted">{p.text}</span>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-700">En savoir plus <IconArrow width={14} height={14} /></span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ================= Six thèmes ================= */}
        <section id="themes" className="scroll-mt-20 bg-white py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="Réglementation · six thèmes" title="Toute la réglementation qui touche une PME industrielle" intro="Vous choisissez les thèmes suivis. Chaque texte publié est classé automatiquement, preuve à l'appui." />
            <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {THEME_CARDS.map((t) => (
                <li key={t.title} className="rounded-2xl border border-slate-200 bg-white p-6">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${t.chip}`}>{t.icon}</span>
                  <h3 className="mt-4 font-semibold text-navy-900">{t.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{t.text}</p>
                  <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600"><span className="font-semibold">Exemple : </span>{t.example}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ================= Votre profil ================= */}
        <section id="profil" className="scroll-mt-20 bg-[#f4f7fc] py-20 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <Eyebrow>Votre profil de veille</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-tight">Des centaines de textes par semaine. Seuls ceux qui vous concernent.</h2>
              <p className="mt-4 text-lg leading-8 text-zinc-600">
                Tapez le nom de votre entreprise : son profil est retrouvé dans les registres publics, ShiftScope écarte le reste et explique, pour chaque texte retenu, pourquoi il vous concerne et quoi vérifier.
              </p>
              <ul className="mt-6 space-y-3 text-[15px] text-zinc-700">
                {[
                  "Votre convention collective est reconnue ; celles des autres branches sont écartées",
                  "Les seuils d'effectif cités (« au moins 50 salariés ») sont comparés au vôtre",
                  "Installations classées, substances dangereuses, flotte de véhicules, régime fiscal",
                  "Vos fournisseurs et articles importés : antidumping, sanctions, origine des produits",
                ].map((p) => (
                  <li key={p} className="flex items-start gap-3"><IconCheck width={18} height={18} className="mt-0.5 shrink-0 text-emerald-600" />{p}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_30px_70px_rgba(10,22,51,0.10)]" role="img" aria-label="Exemple de tri des textes selon le profil d'une PME de plasturgie">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Exemple · PME de plasturgie, 50 à 249 salariés</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs">
                {["Convention plasturgie (IDCC 292)", "Installation classée", "Flotte en compte propre", "Achats de PVC importé"].map((t) => (
                  <span key={t} className="rounded-full bg-brand-50 px-2.5 py-1 font-medium text-brand-700">{t}</span>
                ))}
              </div>
              <ul className="mt-5 divide-y divide-zinc-100 text-sm">
                {PROFILE_EXAMPLES.map((x) => (
                  <li key={x.title} className="flex items-start gap-3 py-3">
                    <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${x.kept ? "bg-emerald-50 text-emerald-600" : "bg-zinc-100 text-zinc-400"}`}>
                      {x.kept ? <IconCheck width={14} height={14} strokeWidth={3} /> : <IconX width={14} height={14} strokeWidth={3} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block font-medium ${x.kept ? "text-navy-900" : "text-zinc-500 line-through"}`}>{x.title}</span>
                      <span className="block text-xs text-zinc-500">{x.why}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ================= Veille fournisseurs (Supplier Intelligence) ================= */}
        <section id="fournisseurs" className="scroll-mt-20 bg-white py-20 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <Eyebrow>Veille fournisseurs</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-tight">Sachez avant les autres ce qui arrive à vos fournisseurs</h2>
              <p className="mt-2 text-sm font-medium text-brand-700">Intelligence économique et industrielle à 360° : risques, opportunités et signaux faibles.</p>
              <p className="mt-4 text-lg leading-8 text-zinc-600">
                Importez votre référentiel ou tapez le nom d&apos;un fournisseur : ShiftScope rapproche chaque jour l&apos;actualité de vos fournisseurs,
                de leurs marques et de leurs filiales, et vous dit ce qui peut toucher vos achats et votre production.
              </p>
              <ul className="mt-6 space-y-3 text-[15px] text-zinc-700">
                {[
                  "Des milliers de fournisseurs suivis, avec une recherche par nom, identifiant, SIREN ou famille d'achat",
                  "Tout événement public, pas seulement les défaillances : finances, contrats, investissements, innovations, direction, social, cyber, RSE, rachats, géopolitique… 17 domaines, positifs comme négatifs",
                  "Deux indicateurs : l'importance de l'événement, et son impact potentiel pour vous selon votre exposition (criticité, part des achats, fournisseur unique)",
                  "Les faits publiés séparés des hypothèses ; un impact toujours présenté comme potentiel, avec l'action suggérée",
                  "Homonymes filtrés ; un rapprochement incertain est signalé « à vérifier », jamais classé critique",
                ].map((p) => (
                  <li key={p} className="flex items-start gap-3"><IconCheck width={18} height={18} className="mt-0.5 shrink-0 text-emerald-600" />{p}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_30px_70px_rgba(10,22,51,0.10)]" role="img" aria-label="Exemple fictif d'actualité fournisseur analysée">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Actualité fournisseur · exemple fictif</p>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-red-50 px-2.5 py-1 font-semibold text-red-700">Négatif</span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">Industrie et production</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">Importance 72</span>
                <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">Impact pour vous 68</span>
              </div>
              <p className="mt-3 font-semibold text-navy-900">« Incendie dans l&apos;usine de Plasturgie X à Lyon »</p>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-emerald-50/60 p-3"><p className="text-xs font-semibold text-emerald-800">Faits (source)</p><p className="mt-1 text-zinc-700">Article publié le 14/10 ; le titre cite votre fournisseur.</p></div>
                <div className="rounded-lg bg-amber-50/60 p-3"><p className="text-xs font-semibold text-amber-800">Hypothèses (à vérifier)</p><p className="mt-1 text-zinc-700">Capacité de production réduite ; délais allongés.</p></div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                {[["Achats", "Modéré"], ["Production", "Élevé"], ["Approvisionnement", "Élevé"]].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-zinc-50 p-2"><p className="text-zinc-500">{k}</p><p className="font-semibold text-navy-900">{v}</p></div>
                ))}
              </div>
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-medium">Action suggérée</p>
                <p>Demander au fournisseur l&apos;impact sur ses livraisons ; vérifier la couverture de stock des articles concernés.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ================= Au-delà de la réglementation ================= */}
        <section id="marches" className="scroll-mt-20 bg-[#f4f7fc] py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="Au-delà de la réglementation" title="Vos matières, vos marchés, vos concurrents" intro="Ce qui peut changer vos coûts et vos affaires, dans le même outil que la réglementation, adapté à votre secteur." />
            <ul className="mt-12 grid gap-5 sm:grid-cols-2">
              {MARKET_CARDS.map((c) => (
                <li key={c.title} className="rounded-2xl border border-slate-200 bg-white p-6">
                  <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${c.chip}`}>{c.icon}</span>
                  <h3 className="mt-4 font-semibold text-navy-900">{c.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{c.text}</p>
                  <p className="mt-3 text-xs text-slate-500"><span className="font-semibold">Sources : </span>{c.source}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ================= Jumeau numérique ================= */}
        <section id="impact" className="scroll-mt-20 bg-white py-20 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <Eyebrow>Jumeau numérique de vos dépendances</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-tight">Pas seulement « un texte a changé » : où regarder dans votre entreprise</h2>
              <p className="mt-4 text-lg leading-8 text-zinc-600">
                Importez votre fichier de fournisseurs, familles d&apos;achats, produits, processus, sites et flux. À chaque changement,
                ShiftScope établit une fiche d&apos;impact opérationnel.
              </p>
              <ul className="mt-6 space-y-3 text-[15px] text-zinc-700">
                {["Familles d'achats, fournisseurs, sites et flux potentiellement concernés", "Chaque rapprochement justifié par le passage du texte qui le déclenche", "Actions à vérifier, avec responsable et échéance", "L'analyse s'appuie sur votre propre chaîne d'approvisionnement"].map((p) => (
                  <li key={p} className="flex items-start gap-3"><IconCheck width={18} height={18} className="mt-0.5 shrink-0 text-emerald-600" />{p}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_30px_70px_rgba(10,22,51,0.10)]" role="img" aria-label="Exemple fictif de fiche d'impact">
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Fiche d&apos;impact · exemple fictif</p>
              <p className="mt-2 font-semibold">Nouvelle exigence sur les emballages industriels</p>
              <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                {[["Familles d'achats", "Emballages carton · Films plastiques"], ["Fournisseurs", "Cartonnages X · Plastiques Y"], ["Processus et sites", "Conditionnement · Usine de Lyon"], ["Flux", "Transport routier export"]].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-zinc-50 p-3"><p className="text-xs text-zinc-500">{k}</p><p className="mt-1 font-medium text-zinc-900">{v}</p></div>
                ))}
              </div>
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <p className="font-medium">Action à vérifier</p>
                <p>Confirmer avec Cartonnages X le marquage des emballages · Acheteur · avant le 15/01</p>
              </div>
            </div>
          </div>
        </section>

        {/* ================= Cas d'usage ================= */}
        <section id="cas-usage" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
          <SectionTitle eyebrow="Cas d'usage" title="Pour chaque direction, la bonne information au bon moment" />
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {USE_CASES.map((u) => (
              <article key={u.who} className="rounded-2xl border border-slate-200 bg-white p-6">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{u.who}</p>
                <h3 className="mt-2 font-semibold text-navy-900">{u.situation}</h3>
                <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                  {u.steps.map((s) => <li key={s} className="flex gap-2"><IconCheck width={16} height={16} className="mt-0.5 shrink-0 text-positive-500" />{s}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* ================= Exemples concrets (et vidéo) ================= */}
        <section id="exemples" className="scroll-mt-20 bg-[#f4f7fc] py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="Exemples concrets" title="Ce que ShiftScope change, en trois situations" />
            <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-slate-600">
              Exemples illustratifs : les entreprises sont fictives ; les textes, les indices de prix et les sources sont ceux que ShiftScope suit réellement.
            </p>
            {/^\/[A-Za-z0-9/_.-]+\.(mp4|webm)$/.test(LANDING_VIDEO) && (
              <figure className="mx-auto mt-10 max-w-3xl overflow-hidden rounded-2xl border border-slate-200 bg-navy-950 shadow-sm">
                <video src={LANDING_VIDEO} poster="/video/shiftscope-90s-apercu.jpg" controls preload="none" className="aspect-video w-full" aria-label="ShiftScope en 90 secondes" />
                <figcaption className="bg-white px-4 py-2 text-center text-xs text-ink-muted">ShiftScope en 90 secondes</figcaption>
              </figure>
            )}
            <div className="mt-10 grid gap-5 lg:grid-cols-3">
              {STORIES.map((s) => (
                <article key={s.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{s.who} <span className="font-normal normal-case text-ink-muted">· exemple fictif</span></p>
                  <h3 className="mt-2 text-lg font-semibold text-navy-900">{s.title}</h3>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div><dt className="font-medium text-navy-900">La situation</dt><dd className="text-ink-muted">{s.before}</dd></div>
                    <div><dt className="font-medium text-navy-900">Le signal</dt><dd className="text-ink-muted">{s.signal}</dd></div>
                    <div><dt className="font-medium text-navy-900">Avec ShiftScope</dt><dd className="text-ink-muted">{s.after}</dd></div>
                  </dl>
                </article>
              ))}
            </div>
            {demoConfigured() && (
              <form action="/demo" method="post" className="mt-10 text-center">
                <button type="submit" className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500">
                  <IconPlay width={17} height={17} /> Voir ces écrans dans la démo, sans inscription
                </button>
              </form>
            )}
          </div>
        </section>

        {/* ================= Étapes ================= */}
        <section id="demarrage" className="scroll-mt-20 bg-[#f4f7fc] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="Mise en route" title="Opérationnel en trois étapes" intro="Aucune installation, aucune compétence technique." />
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                ["Tapez le nom de votre entreprise", "Activité, effectif, convention collective et installations sont retrouvés dans les registres publics : vous vérifiez, c'est tout."],
                ["Importez vos achats (facultatif)", "Un export Excel de vos fournisseurs, articles et stocks pour mesurer votre exposition."],
                ["Recevez seulement l'essentiel", "Chaque texte retenu est expliqué, avec l'action à mener et son responsable."],
              ].map(([t, d], i) => (
                <li key={t} className="rounded-2xl border border-zinc-200 bg-white p-6">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{i + 1}</span>
                  <h3 className="mt-4 font-semibold text-navy-900">{t}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">{d}</p>
                </li>
              ))}
            </ol>
            <div className="mt-6 grid gap-6 rounded-2xl bg-navy-900 p-6 text-white sm:p-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
              <div>
                <h3 className="text-xl font-semibold">Un appel de démarrage offert</h3>
                <p className="mt-2 text-white/75">{KICKOFF_MINUTES} minutes avec nous, en visio ou par téléphone, pour que votre veille soit utile dès la première semaine.</p>
                <ul className="mt-4 grid gap-2 text-sm text-white/85 sm:grid-cols-2">
                  {KICKOFF_STEPS.map((s) => <li key={s} className="flex items-start gap-2"><IconCheck width={16} height={16} className="mt-0.5 shrink-0 text-emerald-400" />{s}</li>)}
                </ul>
              </div>
              <div className="flex flex-col gap-3 lg:items-end">
                <Link href={KICKOFF_URL} className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500">
                  Réserver mon appel <IconArrow width={16} height={16} />
                </Link>
                <p className="text-xs text-white/55 lg:text-right">Pendant l&apos;essai gratuit ou avant de commencer.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ================= Confiance ================= */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
          <SectionTitle eyebrow="Bénéfices" title="Moins de risques manqués, des décisions tracées" intro="Une veille qui ne s'arrête jamais, des analyses explicables et un historique de chaque décision." />
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              [IconShield, "Aucune invention", "Les dates, montants ou obligations absents du document sont retirés du résumé. Chaque rapprochement est justifié."],
              [IconDoc, "Preuve et traçabilité", "Versions archivées avec empreinte, comparaison avant/après, journal d'audit non modifiable."],
              [IconUsers, "Données cloisonnées", "Espace isolé par entreprise, rôles administrateur et membre, sécurité testée automatiquement."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof IconShield;
              return (
                <div key={t as string} className="rounded-2xl border border-zinc-200 p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><I /></span>
                  <h3 className="mt-4 font-semibold text-navy-900">{t as string}</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600">{d as string}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* ================= FAQ ================= */}
        <section id="faq" className="scroll-mt-20 mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <SectionTitle eyebrow="FAQ" title="Questions fréquentes" />
          <div className="mt-10 divide-y divide-zinc-200 rounded-2xl border border-zinc-200">
            {FAQ.map((f) => (
              <details key={f.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-zinc-900">
                  {f.q}<span className="text-xl leading-none text-zinc-400 transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 text-sm leading-6 text-zinc-600">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* ================= CTA final (sombre) ================= */}
        <section className="relative isolate overflow-hidden bg-navy-950 text-white">
          <div className="absolute inset-y-0 right-0 -z-10 hidden w-3/5 opacity-90 md:block"><LogisticsScene /></div>
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy-950 via-navy-950/90 to-transparent" />
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-24">
            <Eyebrow dark>Prêt à prendre une longueur d&apos;avance ?</Eyebrow>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-tight">Voyez en une minute ce qui change pour votre entreprise</h2>
            <p className="mt-4 max-w-xl text-lg text-white/75">Tapez le nom de votre entreprise : les textes qui vous concernent, le prix de vos matières et l&apos;actualité de votre secteur apparaissent aussitôt. 14 jours gratuits, sans carte bancaire.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href={SIGNUP} className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500">
                Démarrer l'essai gratuit de 14 jours <IconArrow width={16} height={16} />
              </Link>
              <Link href={DEMO} className="inline-flex items-center justify-center rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">Demander une démonstration</Link>
              <Link href={QUOTE} className="inline-flex items-center justify-center rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">Demander un devis</Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter source="accueil" />
    </div>
  );
}