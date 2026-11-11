import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { PublicShell } from "@/components/public-shell";
import { GUIDES } from "@/lib/guides";
import { faqLd, siteBase, softwareLd } from "@/lib/structured-data";

/**
 * Page produit pour les recherches « logiciel / outil de veille réglementaire ». Ne décrit que des fonctions qui
 * existent dans l'application (mêmes formulations que l'accueil) ; aucun tarif, aucun avis client inventé.
 */
const DESCRIPTION =
  "Logiciel de veille réglementaire pour PME industrielles : journaux officiels français et européen lus chaque jour, tri selon votre profil, alertes et actions.";

export const metadata: Metadata = {
  title: "Logiciel de veille réglementaire pour PME",
  description: DESCRIPTION,
  alternates: { canonical: "/logiciel-veille-reglementaire" },
  openGraph: { title: "Logiciel de veille réglementaire pour PME industrielles", description: DESCRIPTION, url: "/logiciel-veille-reglementaire", images: "/opengraph-image" },
};

const PRODUCT_FAQ = [
  { q: "Qu'est-ce qu'un logiciel de veille réglementaire ?", a: "C'est un outil qui collecte automatiquement les textes officiels (journaux officiels, conventions collectives, textes européens), ne garde que ceux qui concernent l'entreprise et aide à suivre les actions de mise en conformité. Il remplace la lecture manuelle des journaux officiels et la tenue d'un tableau à la main." },
  { q: "Quelles sources ShiftScope surveille-t-il ?", a: "Le Journal officiel de la République française et les accords de conventions collectives (via l'API officielle Légifrance), les actualités de la doctrine fiscale (BOFiP) et le Journal officiel de l'Union européenne (EUR-Lex), collectés chaque jour. Vous pouvez y ajouter des pages publiques précises à suivre (INRS, AIDA…)." },
  { q: "Comment ShiftScope sait-il qu'un texte me concerne ?", a: "Grâce à votre profil : thèmes suivis, convention collective, effectif, installations classées, substances, flotte, régime fiscal et, si vous les importez, vos fournisseurs, articles et achats. Chaque rapprochement est expliqué ; un lien seulement possible est signalé « à vérifier »." },
  { q: "ShiftScope remplace-t-il un juriste ?", a: "Non. ShiftScope vous aide à ne pas manquer une évolution, à savoir où regarder et à tracer vos décisions. Les synthèses sont informatives et doivent être vérifiées dans le texte officiel ; elles ne constituent pas un conseil juridique et ne garantissent pas votre conformité." },
  { q: "Peut-on essayer le logiciel gratuitement ?", a: "Oui. L'essai dure 14 jours, toutes fonctions ouvertes, sans carte bancaire ni engagement. Vos données sont conservées à la fin de l'essai et rien n'est prélevé automatiquement." },
];

const FEATURES: Array<{ title: string; text: string }> = [
  { title: "Les journaux officiels lus chaque jour", text: "Journal officiel français, conventions collectives, Journal officiel de l'Union européenne et doctrine fiscale, collectés automatiquement depuis les sources officielles." },
  { title: "Seulement ce qui vous concerne", text: "Votre profil (secteur, convention collective, effectif, installations classées, substances, flotte) écarte les textes sans lien avec vous. Chaque rapprochement est expliqué." },
  { title: "Ce qui change, mot à mot", text: "Pour un article modifié, la comparaison avant/après montre exactement ce qui change, avec le lien vers le texte officiel." },
  { title: "Des alertes sans bruit", text: "Les textes critiques partent par e-mail, une seule fois par semaine et par thème, avec une synthèse rédigée." },
  { title: "Des actions et des responsables", text: "Chaque texte applicable devient une action confiée à un responsable, avec une synthèse mensuelle : la trace de votre veille." },
  { title: "Au-delà du réglementaire", text: "Prix officiels de plus de 70 matières, santé de vos fournisseurs, concurrents et clients, appels d'offres : la même veille pour vos achats." },
];

const COMPARISON: Array<[string, string, string]> = [
  ["Lecture des journaux officiels", "À la main, chaque jour ou chaque semaine", "Automatique, chaque jour"],
  ["Tri des textes applicables", "Selon l'attention de la personne en charge", "Selon votre profil, avec la raison affichée"],
  ["Ce qui change dans un article", "Comparer les versions soi-même", "Comparaison avant/après affichée"],
  ["Suivi des actions", "Tableau à tenir à jour", "Actions et responsables dans l'outil"],
  ["Achats, fournisseurs, prix", "Autres outils ou rien", "Dans la même veille"],
];

export default function SoftwarePage() {
  const base = siteBase();
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { label: "Logiciel de veille réglementaire" }]}>
      <JsonLd graph={[softwareLd(base, DESCRIPTION), faqLd(PRODUCT_FAQ)]} />
      <h1 className="max-w-3xl text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">Logiciel de veille réglementaire pour PME industrielles</h1>
      <p className="mt-4 max-w-3xl text-lg text-zinc-600">
        ShiftScope est un outil de veille réglementaire en ligne : il lit chaque jour les journaux officiels français et européen, ne garde que les textes
        qui s&apos;appliquent à votre entreprise et vous dit quoi faire, avec la source officielle.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/inscription" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Essai gratuit 14 jours</Link>
        <Link href="/demande-demo" className="rounded-full border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-navy-900 hover:border-brand-300">Demander une démonstration</Link>
      </div>
      <p className="mt-2 text-xs text-zinc-500">Sans carte bancaire · sans engagement</p>

      <h2 className="mt-12 text-2xl font-semibold text-navy-900">Ce que fait le logiciel</h2>
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <li key={f.title} className="rounded-xl border border-zinc-200 p-5">
            <h3 className="font-semibold text-navy-900">{f.title}</h3>
            <p className="mt-2 text-sm text-zinc-600">{f.text}</p>
          </li>
        ))}
      </ul>

      <h2 className="mt-12 text-2xl font-semibold text-navy-900">Veille à la main ou outil de veille réglementaire ?</h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full max-w-4xl text-left text-sm">
          <thead className="border-b border-zinc-200 text-zinc-500">
            <tr><th scope="col" className="py-2 pr-4 font-medium">Tâche</th><th scope="col" className="py-2 pr-4 font-medium">Veille à la main</th><th scope="col" className="py-2 font-medium">Avec ShiftScope</th></tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {COMPARISON.map(([task, manual, tool]) => (
              <tr key={task} className="align-top"><td className="py-3 pr-4 font-medium text-navy-900">{task}</td><td className="py-3 pr-4 text-zinc-600">{manual}</td><td className="py-3 text-zinc-700">{tool}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-12 text-2xl font-semibold text-navy-900">Pour qui ?</h2>
      <p className="mt-3 max-w-3xl text-zinc-700">
        Les PME industrielles de 20 à 249 salariés, sans service juridique : responsables QHSE, dirigeants, responsables des achats et des ressources
        humaines. Plasturgie, métallurgie, chimie, agroalimentaire, emballage, mécanique : le profil s&apos;adapte à votre activité et à vos sites.
      </p>

      <h2 className="mt-12 text-2xl font-semibold text-navy-900">Questions fréquentes</h2>
      <div className="mt-4 max-w-3xl divide-y divide-zinc-100">
        {PRODUCT_FAQ.map((f) => (
          <details key={f.q} className="py-3">
            <summary className="cursor-pointer font-medium text-navy-900">{f.q}</summary>
            <p className="mt-2 text-sm text-zinc-700">{f.a}</p>
          </details>
        ))}
      </div>

      <aside className="mt-12 rounded-2xl bg-navy-900 p-6 text-white sm:p-8">
        <h2 className="text-xl font-semibold">Voyez en quelques minutes ce qui vous concerne</h2>
        <p className="mt-2 max-w-2xl text-sm text-white/75">Tapez le nom de votre entreprise : ShiftScope retrouve votre secteur, votre convention collective et vos installations, et vous montre les textes récents qui s&apos;appliquent.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/inscription" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold hover:bg-brand-500">Essai gratuit 14 jours</Link>
          <Link href="/demande-demo" className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold hover:bg-white/10">Demander une démonstration</Link>
        </div>
      </aside>

      <h2 className="mt-12 text-lg font-semibold text-navy-900">Guides pratiques</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {GUIDES.map((g) => (
          <li key={g.slug}><Link href={`/guides/${g.slug}`} className="inline-block rounded-full border border-zinc-200 px-3 py-1 text-sm text-zinc-700 hover:border-brand-300 hover:text-brand-700">{g.seoTitle}</Link></li>
        ))}
      </ul>
    </PublicShell>
  );
}
