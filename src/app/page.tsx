import Link from "next/link";
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { HeroVisual } from "@/components/landing/hero-visual";
import { LaptopDashboard, LogisticsScene } from "@/components/landing/illustrations";
import {
  IconAlert, IconArrow, IconBell, IconBuilding, IconCheck, IconClock, IconDoc, IconLink, IconMail, IconNetwork,
  IconEuro, IconLeaf, IconPlay, IconRadio, IconScale, IconShield, IconSparkle, IconTruck, IconUsers, IconX,
} from "@/components/landing/icons";

export const metadata: Metadata = {
  title: "ChangeRadar — Anticipez les changements qui impactent votre entreprise",
  description:
    "Veille réglementaire personnalisée pour les PME de l'industrie, du transport et du BTP : Journal officiel et textes européens triés chaque jour selon votre profil (convention collective, effectif, installations classées, flotte, achats).",
  openGraph: {
    title: "ChangeRadar — Anticipez les changements qui impactent votre entreprise",
    description: "Seulement les textes qui s'appliquent à votre entreprise, expliqués, avec l'action à mener. Essai gratuit 30 jours.",
    locale: "fr_FR",
    type: "website",
  },
};

const SIGNUP = "/inscription";
const DEMO = "/demande-demo";

function PrimaryCta({ children = "Essayer gratuitement", className = "" }: { children?: React.ReactNode; className?: string }) {
  return (
    <Link href={SIGNUP} className={`inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/30 transition hover:bg-brand-500 ${className}`}>
      {children} <IconArrow width={16} height={16} />
    </Link>
  );
}

function Eyebrow({ children, dark = false }: { children: React.ReactNode; dark?: boolean }) {
  return <p className={`text-xs font-semibold uppercase tracking-[0.14em] ${dark ? "text-brand-300" : "text-brand-600"}`}>{children}</p>;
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
  { q: "ChangeRadar remplace-t-il un juriste ou un organisme certificateur ?", a: "Non. ChangeRadar vous aide à ne pas manquer une évolution, à savoir où regarder et à tracer vos décisions. Les synthèses sont informatives et doivent être vérifiées dans le texte officiel ; elles ne constituent pas un conseil juridique et ne garantissent pas votre conformité." },
  { q: "Comment savoir si le résumé et la fiche d'impact sont fiables ?", a: "Chaque alerte affiche la comparaison avant/après et le lien vers le document d'origine. Le résumé ne s'appuie que sur le texte récupéré, et chaque élément de la fiche d'impact est justifié par le passage qui l'a déclenché ou par un lien de votre cartographie." },
  { q: "Quelles sources sont surveillées ?", a: "Le Journal officiel de la République française et les accords de conventions collectives (via l'API officielle Légifrance), les actualités de la doctrine fiscale (BOFiP) et le Journal officiel de l'Union européenne (EUR-Lex), collectés chaque jour, ainsi que la situation légale de vos fournisseurs français (Sirene, BODACC). Vous pouvez y ajouter des pages publiques précises à suivre (INRS, AIDA…)." },
  { q: "Comment ChangeRadar sait-il qu'un texte me concerne ?", a: "Grâce à votre profil (thèmes suivis, convention collective, effectif, installations classées, substances, flotte, régime fiscal) et, si vous les importez, à vos fournisseurs, articles et achats. Chaque rapprochement est expliqué ; un lien seulement possible est signalé « à vérifier » et ne peut jamais être classé critique." },
  { q: "Faut-il une carte bancaire pour essayer ?", a: "Non. L'essai dure 30 jours, toutes fonctions ouvertes, sans carte bancaire ni engagement. À la fin, vos données sont conservées : vous demandez l'activation de l'abonnement si vous souhaitez continuer. Rien n'est prélevé automatiquement." },
  { q: "Mes données sont-elles isolées de celles des autres clients ?", a: "Oui. Chaque organisation dispose d'un espace cloisonné au niveau de la base de données, testé automatiquement. Votre cartographie et vos fiches d'impact ne sont visibles que de votre équipe." },
  { q: "Faut-il importer mes données pour commencer ?", a: "Non. Le profil suffit pour les thèmes travail, fiscalité, environnement, transport et juridique. L'import Excel ou CSV de vos fournisseurs, articles, stocks et achats (facultatif) ajoute l'analyse de votre exposition sur les achats." },
];

/** Les six modules du CDC V1.0. « soon » : affiché honnêtement comme en préparation tant qu'il n'est pas livré. */
const MODULES: Array<{ title: string; status: "ok" | "soon"; icon: React.ReactNode; text: string }> = [
  { title: "Radar d'intelligence externe", status: "ok", icon: <IconRadio />, text: "Surveillance des textes officiels et sources autorisées, détection des nouvelles versions, résumé fidèle et source conservée." },
  { title: "Intelligence interne", status: "ok", icon: <IconBuilding />, text: "Import Excel/CSV de vos fournisseurs, familles d'achats, produits, processus et sites, pour relier l'externe à votre réalité." },
  { title: "Moteur d'analyse d'impact", status: "ok", icon: <IconNetwork />, text: "Rapprochement explicable avec vos données : éléments concernés, niveau de confiance, justification et incertitudes." },
  { title: "Assistant IA décisionnel", status: "ok", icon: <IconSparkle />, text: "Questions en langage naturel sur vos événements, fournisseurs et actions, réponses avec références, sans invention." },
  { title: "Centre de pilotage des actions", status: "ok", icon: <IconShield />, text: "Actions issues des analyses, responsables, échéances, retards et historique des décisions." },
  { title: "Reporting et intelligence économique", status: "ok", icon: <IconDoc />, text: "Synthèses hebdomadaires et mensuelles, évolution des risques, exports PDF et Excel." },
] as const;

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
  { who: "Achats et exploitation", situation: "Une mesure antidumping ou une règle transport vous touche", steps: ["Fournisseurs, articles et part des achats exposés", "Stocks sous le seuil de sécurité signalés", "Vigilance financière des fournisseurs (BODACC)"] },
];

const FEATURE_ALERTS = [
  { tag: "Réglementaire", tagClass: "bg-brand-50 text-brand-700", icon: <IconDoc width={18} height={18} />, chip: "bg-brand-50 text-brand-700", title: "Nouvelle version d'un texte suivi", text: "Article 2 modifié : conservation des enregistrements portée à 5 ans", meta: "Exemple · Document modifié" },
  { tag: "Fournisseur", tagClass: "bg-red-50 text-red-700", icon: <IconAlert width={18} height={18} />, chip: "bg-red-50 text-red-600", title: "Risque fournisseur détecté", text: "Annonce BODACC : ouverture d'une procédure de redressement judiciaire", meta: "Exemple · Sous-traitant critique" },
  { tag: "Impact", tagClass: "bg-emerald-50 text-emerald-700", icon: <IconNetwork width={18} height={18} />, chip: "bg-emerald-50 text-emerald-700", title: "Fiche d'impact prête", text: "2 familles d'achats, 3 fournisseurs et 1 flux logistique à examiner", meta: "Exemple · Emballages industriels" },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      {/* ================= En-tête + Hero (sombre) ================= */}
      <div className="relative isolate overflow-hidden bg-navy-900 text-white">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_72%_38%,rgba(18,107,250,0.30),transparent_58%)]" />
        <header className="sticky top-0 z-30 border-b border-white/5 bg-navy-900/90 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
            <Link href="/" aria-label="ChangeRadar, accueil"><Logo tone="light" /></Link>
            <nav aria-label="Navigation de la page" className="hidden items-center gap-8 text-sm text-white/75 md:flex">
              <a href="#themes" className="hover:text-white">Thèmes</a>
              <a href="#profil" className="hover:text-white">Votre profil</a>
              <a href="#modules" className="hover:text-white">Modules</a>
              <a href="#cas-usage" className="hover:text-white">Cas d&apos;usage</a>
              <a href="#tarifs" className="hover:text-white">Tarifs</a>
              <a href="#faq" className="hover:text-white">FAQ</a>
            </nav>
            <div className="flex items-center gap-2">
              <Link href="/connexion" className="hidden rounded-lg px-3 py-2 text-sm font-medium text-white/85 hover:text-white lg:inline-flex">Se connecter</Link>
              <Link href={DEMO} className="hidden rounded-lg border border-white/25 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10 sm:inline-flex">Demander une démo</Link>
              <Link href={SIGNUP} className="inline-flex rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Essai gratuit</Link>
            </div>
          </div>
        </header>

        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-brand-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Veille réglementaire personnalisée · industrie, transport, BTP
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.3rem]">
              Anticipez les changements qui impactent votre <span className="text-brand-400">entreprise</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-white/75">
              Journal officiel et textes européens triés chaque jour selon votre profil — convention collective, effectif,
              installations classées, flotte, achats. Seulement ce qui vous concerne, expliqué, avec l&apos;action à mener.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href={SIGNUP} className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-500">
                Essai gratuit 30 jours <IconArrow width={16} height={16} />
              </Link>
              <Link href={DEMO} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">
                <IconPlay width={17} height={17} /> Demander une démonstration
              </Link>
            </div>
            <p className="mt-4 text-sm text-white/55">30 jours gratuits · Sans carte bancaire · Sans engagement</p>

            <dl className="mt-10 grid max-w-xl grid-cols-1 gap-6 border-t border-white/10 pt-8 sm:grid-cols-3">
              {[
                [<IconRadio key="i" width={22} height={22} />, "Chaque jour", "Journal officiel et textes européens collectés"],
                [<IconShield key="i" width={22} height={22} />, "6 thèmes", "travail, fiscalité, environnement, transport, achats, juridique"],
                [<IconClock key="i" width={22} height={22} />, "30 jours", "d'essai gratuit, sans carte bancaire"],
              ].map(([icon, v, l], i) => (
                <div key={i} className="flex items-start gap-3">
                  <span className="mt-0.5 text-brand-300">{icon}</span>
                  <div><dt className="text-lg font-semibold">{v}</dt><dd className="text-xs text-white/60">{l}</dd></div>
                </div>
              ))}
            </dl>
          </div>
          <HeroVisual />
        </section>
      </div>

      <main>
        {/* ================= Sources ================= */}
        <section aria-labelledby="sources-title" className="border-b border-zinc-100 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
            <p id="sources-title" className="text-center text-sm text-zinc-500">Des sources officielles, collectées et triées chaque jour</p>
            <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 text-center sm:grid-cols-4 lg:grid-cols-8">
              {["Journal officiel", "EUR-Lex", "BODACC", "Sirene", "INRS", "AIDA · INERIS", "BOFiP", "Douane"].map((n) => (
                <li key={n} className="text-[15px] font-semibold text-zinc-400">{n}</li>
              ))}
            </ul>
            <p className="mt-5 text-center text-xs text-zinc-400">ChangeRadar n&apos;est affilié à aucun de ces organismes. Les noms appartiennent à leurs éditeurs.</p>
          </div>
        </section>

        {/* ================= Six thèmes ================= */}
        <section id="themes" className="scroll-mt-20 bg-white py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="Six thèmes de veille" title="Toute la réglementation qui touche une PME industrielle" intro="Vous choisissez les thèmes suivis. Chaque texte publié est classé automatiquement, preuve à l'appui." />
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
                Cinq minutes pour décrire votre entreprise : ChangeRadar écarte le reste et explique, pour chaque texte retenu, pourquoi il vous concerne et quoi vérifier.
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
                      <span className={`block font-medium ${x.kept ? "text-navy-900" : "text-zinc-400 line-through"}`}>{x.title}</span>
                      <span className="block text-xs text-zinc-500">{x.why}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ================= Six modules ================= */}
        <section id="modules" className="scroll-mt-20 bg-surface py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="La plateforme" title="Six modules, une seule chaîne de décision" intro="De l'information externe à l'action suivie : chaque module s'appuie sur le contexte opérationnel de votre entreprise." />
            <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {MODULES.map((m, i) => (
                <li key={m.title} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">{m.icon}</span>
                    {m.status === "soon" ? (
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-ink-muted">En préparation</span>
                    ) : (
                      <span className="rounded-full bg-positive-50 px-2.5 py-0.5 text-xs font-medium text-positive-700">Disponible</span>
                    )}
                  </div>
                  <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-ink-muted">Module {i + 1}</p>
                  <h3 className="mt-1 font-semibold text-navy-900">{m.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-ink-muted">{m.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ================= Radar (aperçu) ================= */}
        <section id="fonctionnalites" className="scroll-mt-20 bg-white py-20 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <Eyebrow>Radar d&apos;intelligence externe</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-tight">Une longueur d&apos;avance sur les changements</h2>
              <p className="mt-4 max-w-lg text-lg leading-8 text-zinc-600">Une vision complète et proactive, pour prendre les bonnes décisions au bon moment.</p>
              <ul className="mt-8 space-y-6">
                {[
                  [<IconRadio key="i" />, "Veille réglementaire intelligente", "Chaque version est archivée et comparée ; un résumé fidèle au texte, sans invention, avec les points à vérifier."],
                  [<IconUsers key="i" />, "Suivi des fournisseurs", "Procédures collectives, cessations, dépôts de comptes : les signaux publics avant qu'ils ne deviennent critiques."],
                  [<IconNetwork key="i" />, "Jumeau numérique de vos dépendances", "Votre cartographie fournisseurs, familles d'achats, processus et flux indique où regarder à chaque changement."],
                ].map(([icon, t, d], i) => (
                  <li key={i} className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">{icon}</span>
                    <div><h3 className="font-semibold text-navy-900">{t}</h3><p className="mt-1 text-sm leading-6 text-zinc-600">{d}</p></div>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-[0_30px_70px_rgba(10,22,51,0.10)]">
              <div className="mb-4 flex flex-wrap gap-2 text-xs font-medium" aria-hidden="true">
                <span className="rounded-full bg-brand-600 px-3 py-1.5 text-white">Tout</span>
                {["Réglementaire", "Fournisseurs", "Impact"].map((t) => <span key={t} className="rounded-full bg-zinc-100 px-3 py-1.5 text-zinc-600">{t}</span>)}
              </div>
              <ul className="space-y-3">
                {FEATURE_ALERTS.map((a) => (
                  <li key={a.title} className="flex gap-3 rounded-xl border border-zinc-100 p-4">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${a.chip}`}>{a.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-zinc-900">{a.title}</p>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${a.tagClass}`}>{a.tag}</span>
                      </div>
                      <p className="mt-1 text-sm text-zinc-600">{a.text}</p>
                      <p className="mt-1 text-xs text-zinc-400">{a.meta}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ================= Analytique (sombre) ================= */}
        <section className="relative isolate overflow-hidden bg-navy-900 py-20 text-white lg:py-28">
          <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_80%_50%,rgba(36,86,235,0.35),transparent_60%)]" />
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <Eyebrow dark>Pilotage</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-tight">
                Transformez les changements en <span className="text-brand-400">décisions</span>
              </h2>
              <p className="mt-4 max-w-lg text-lg leading-8 text-white/75">Comprenez rapidement ce qui change, ce que cela touche dans votre entreprise et qui doit agir.</p>
              <ul className="mt-6 space-y-3 text-[15px] text-white/85">
                {["Tableau de bord des alertes, fournisseurs et actions", "Fiches d'impact imprimables, preuve à l'appui", "Plan d'actions avec responsables et échéances", "Journal d'audit de toutes les décisions"].map((p) => (
                  <li key={p} className="flex items-center gap-3"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600"><IconCheck width={12} height={12} strokeWidth={3} /></span>{p}</li>
                ))}
              </ul>
              <div className="mt-8"><PrimaryCta>Découvrir l&apos;analyse</PrimaryCta></div>
            </div>
            <LaptopDashboard />
          </div>
        </section>

        {/* ================= Exemple concret ================= */}
        <section id="exemple" className="scroll-mt-20 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
          <SectionTitle eyebrow="Exemple concret" title="Ce qui a changé, preuve à l'appui" intro="Voici comment une modification est présentée dans ChangeRadar. Exemple fictif, à but d'illustration." />
          <div className="mt-12 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_30px_70px_rgba(10,22,51,0.08)]">
            <div className="flex flex-wrap items-center gap-3 border-b border-zinc-100 px-5 py-4">
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Important</span>
              <p className="font-semibold text-zinc-950">Cahier des charges fournisseurs — document modifié</p>
              <span className="ml-auto text-xs text-zinc-500">Détecté automatiquement · il y a 2 h</span>
            </div>
            <div className="grid lg:grid-cols-[1fr_1fr_1.1fr]">
              <div className="border-b border-zinc-100 p-5 lg:border-b-0 lg:border-r">
                <p className="text-sm font-semibold">Avant</p>
                <p className="text-xs text-zinc-500">Version du 10 janvier</p>
                <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-900 line-through decoration-red-300">Les fournisseurs doivent fournir un certificat ISO 9001 valide.</p>
              </div>
              <div className="border-b border-zinc-100 p-5 lg:border-b-0 lg:border-r">
                <p className="text-sm font-semibold">Après</p>
                <p className="text-xs text-zinc-500">Version du 5 mars</p>
                <p className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
                  Les fournisseurs doivent fournir un certificat ISO 9001 valide <strong>et une déclaration de conformité REACH</strong>, à compter du 1er septembre.
                </p>
              </div>
              <div className="bg-brand-50/50 p-5">
                <p className="flex items-center gap-2 text-sm font-semibold"><IconSparkle width={16} height={16} className="text-brand-600" /> Résumé et action</p>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-zinc-700">
                  <li>Ajout d&apos;une déclaration de conformité REACH exigée des fournisseurs.</li>
                  <li>Date citée dans le texte : 1er septembre.</li>
                </ul>
                <p className="mt-4 text-sm font-semibold">Où regarder</p>
                <p className="mt-1 text-sm text-zinc-700">Familles « Lubrifiants et solvants », « Pièces plastiques » · 4 fournisseurs</p>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand-700"><IconLink width={15} height={15} /> Voir le document officiel</p>
              </div>
            </div>
          </div>
        </section>

        {/* ================= Jumeau numérique ================= */}
        <section id="impact" className="scroll-mt-20 bg-[#f4f7fc] py-20 lg:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <Eyebrow>Jumeau numérique de vos dépendances</Eyebrow>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-tight">Pas seulement « un texte a changé » : où regarder dans votre entreprise</h2>
              <p className="mt-4 text-lg leading-8 text-zinc-600">
                Importez votre fichier de fournisseurs, familles d&apos;achats, produits, processus, sites et flux. À chaque changement,
                ChangeRadar établit une fiche d&apos;impact opérationnel.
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

        {/* ================= Alertes ================= */}
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div>
            <Eyebrow>Alertes</Eyebrow>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900 sm:text-[2.6rem] sm:leading-tight">Soyez prévenu, avant qu&apos;il ne soit trop tard</h2>
            <p className="mt-4 max-w-lg text-lg leading-8 text-zinc-600">Un e-mail dès qu&apos;un changement pertinent est détecté, selon le niveau d&apos;attention que vous choisissez, et tout l&apos;historique dans votre espace.</p>
            <div className="mt-8"><PrimaryCta>Configurer mes alertes</PrimaryCta></div>
          </div>
          <div className="relative mx-auto w-full max-w-md">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_30px_70px_rgba(10,22,51,0.12)]">
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-2 text-sm font-semibold text-red-600"><IconAlert width={20} height={20} /> Alerte critique</p>
                <span className="text-xs text-zinc-400">Exemple · il y a 15 min</span>
              </div>
              <p className="mt-3 text-lg font-semibold text-navy-900">Risque de défaillance fournisseur</p>
              <p className="mt-1 text-sm text-zinc-600">Liquidation judiciaire publiée au BODACC pour un sous-traitant de criticité haute.</p>
              <span className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white">Voir le détail <IconArrow width={15} height={15} /></span>
            </div>
            <div className="absolute -right-3 -top-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-lg ring-1 ring-zinc-100 sm:-right-8"><IconMail width={26} height={26} /></div>
            <div className="absolute -bottom-6 -left-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-lg ring-1 ring-zinc-100 sm:-left-8"><IconBell width={26} height={26} /></div>
          </div>
        </section>

        {/* ================= Étapes ================= */}
        <section className="bg-[#f4f7fc] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="Mise en route" title="Opérationnel en trois étapes" intro="Aucune installation, aucune compétence technique." />
            <ol className="mt-12 grid gap-6 md:grid-cols-3">
              {[
                ["Décrivez votre entreprise", "Thèmes, convention collective, effectif, installations : 5 minutes, sans compétence technique."],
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

        {/* ================= Tarifs ================= */}
        <section id="tarifs" className="scroll-mt-20 bg-[#f4f7fc] py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <SectionTitle eyebrow="Tarifs" title="Des tarifs simples, adaptés aux PME" intro="30 jours d'essai gratuit, sans carte bancaire. Tarifs indicatifs hors taxes, confirmés avant toute activation." />
            <div className="mx-auto mt-12 grid max-w-4xl gap-6 md:grid-cols-2">
              {[
                { name: "Essentiel", price: "29 €", for: "Pour démarrer une veille structurée", items: ["Jusqu'à 10 sources suivies", "Jusqu'à 20 fournisseurs suivis", "Alertes e-mail, résumé et avant/après", "Cartographie et fiches d'impact"], featured: false },
                { name: "Équipe", price: "49 €", for: "Pour partager la veille entre services", items: ["Jusqu'à 30 sources suivies", "Jusqu'à 100 fournisseurs suivis", "Plusieurs utilisateurs et rôles", "Plan d'actions et journal d'audit"], featured: true },
              ].map((p) => (
                <div key={p.name} className={`relative rounded-2xl bg-white p-7 ${p.featured ? "border-2 border-brand-600 shadow-[0_24px_60px_rgba(36,86,235,0.18)]" : "border border-zinc-200"}`}>
                  {p.featured && <span className="absolute -top-3 left-7 rounded-full bg-brand-600 px-3 py-0.5 text-xs font-semibold text-white">Le plus adapté aux équipes</span>}
                  <h3 className="font-semibold">{p.name}</h3>
                  <p className="text-sm text-zinc-500">{p.for}</p>
                  <p className="mt-4 text-4xl font-semibold tracking-tight text-navy-900">{p.price}<span className="text-base font-normal text-zinc-500"> HT / mois</span></p>
                  <ul className="mt-6 space-y-2.5 text-sm text-zinc-700">{p.items.map((i) => <li key={i} className="flex gap-2"><IconCheck width={16} height={16} className="mt-0.5 shrink-0 text-emerald-600" />{i}</li>)}</ul>
                  <Link href={SIGNUP} className={`mt-7 flex w-full items-center justify-center rounded-full px-4 py-3 text-sm font-semibold ${p.featured ? "bg-brand-600 text-white hover:bg-brand-500" : "border border-zinc-300 hover:bg-zinc-50"}`}>Essayer 30 jours gratuitement</Link>
                </div>
              ))}
            </div>
            <p className="mt-6 flex items-center justify-center gap-2 text-sm text-zinc-500"><IconClock width={16} height={16} /> Aucun prélèvement automatique : l'abonnement n'est activé qu'à votre demande.</p>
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
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight sm:text-[2.6rem] sm:leading-tight">Rejoignez les PME qui anticipent leurs changements avec ChangeRadar</h2>
            <p className="mt-4 max-w-xl text-lg text-white/75">Créez votre espace, décrivez votre entreprise en 5 minutes : les textes qui vous concernent apparaissent aussitôt. 30 jours gratuits, sans carte bancaire.</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href={SIGNUP} className="inline-flex items-center justify-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500">
                Démarrer l'essai gratuit de 30 jours <IconArrow width={16} height={16} />
              </Link>
              <Link href={DEMO} className="inline-flex items-center justify-center rounded-full border border-white/25 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10">Demander une démonstration</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-navy-950 text-white/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 border-t border-white/10 px-4 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Logo tone="light" />
          <p className="max-w-xl text-xs">
            ChangeRadar fournit une veille informative. Il ne constitue pas un conseil juridique et ne garantit pas la conformité réglementaire.
            Les noms des sources citées appartiennent à leurs éditeurs respectifs.
          </p>
          <nav className="flex gap-4 text-xs" aria-label="Informations légales">
            <Link href="/mentions-legales" className="hover:text-white">Mentions légales</Link>
            <Link href="/confidentialite" className="hover:text-white">Confidentialité</Link>
            <Link href="/cgv" className="hover:text-white">CGV</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}