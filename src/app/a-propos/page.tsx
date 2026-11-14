import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { Logo } from "@/components/logo";
import { SiteFooter } from "@/components/site-footer";
import { LEGAL } from "@/lib/legal";
import { aboutPageLd, organizationLd, siteBase } from "@/lib/structured-data";

/**
 * Page « À propos » (14/11/2026) : qui édite ShiftScope, pour qui, avec quelles sources et quelles limites.
 * Demandée par l'audit SEO et par les moteurs d'IA, qui citent plus volontiers un site dont l'éditeur est identifiable.
 * Seules des informations déjà publiques (mentions légales) y figurent.
 */
export const metadata: Metadata = {
  title: "À propos de ShiftScope",
  description: "ShiftScope, logiciel français de veille réglementaire et marché pour les PME industrielles : qui l'édite, pour qui, avec quelles sources et quelles limites.",
  alternates: { canonical: "/a-propos" },
};

const SOURCES = [
  "Journal officiel de la République française et conventions collectives (API officielle Légifrance)",
  "Journal officiel de l'Union européenne (EUR-Lex) et doctrine fiscale (BOFiP)",
  "Registres d'entreprises : Sirene, BODACC, Géorisques, marchés publics (BOAMP)",
  "Prix des matières : INSEE, Commission européenne, office statistique allemand (Destatis)",
  "Brevets : Office européen des brevets ; presse : titres et liens seulement",
];

export default function AboutPage() {
  const base = siteBase();
  const e = LEGAL.editor;
  return (
    <div className="min-h-screen bg-white text-zinc-900">
      <JsonLd graph={[organizationLd(base, e.email), aboutPageLd(base)]} />
      <header className="border-b border-zinc-200">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="ShiftScope, accueil"><Logo /></Link>
          <Link href="/" className="text-sm text-brand-700">← Accueil</Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">À propos de ShiftScope</h1>
        <p className="mt-5 text-lg leading-8 text-zinc-700">
          <strong>ShiftScope est un logiciel français de veille réglementaire et marché pour les PME industrielles de 20 à 250 salariés.</strong>{" "}
          Il lit chaque jour les textes officiels, les prix des matières premières et l&apos;actualité des fournisseurs, puis ne garde que ce qui
          concerne l&apos;entreprise, avec la source et l&apos;action à mener.
        </p>

        <h2 className="mt-12 text-xl font-semibold text-navy-900">Pourquoi ShiftScope existe</h2>
        <p className="mt-3 leading-7 text-zinc-700">
          Une PME industrielle n&apos;a pas de service juridique ni de cellule de veille. Pourtant, des centaines de textes officiels paraissent
          chaque semaine, le prix de ses matières peut bouger de 10 % en quelques mois et un fournisseur peut entrer en redressement judiciaire
          sans prévenir. ShiftScope fait ce tri à sa place : il rapproche chaque texte, chaque indice et chaque événement du profil de
          l&apos;entreprise (activité, effectif, convention collective, installations, fournisseurs, achats) et explique pourquoi il la concerne.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Qui l&apos;édite</h2>
        <dl className="mt-4 divide-y divide-zinc-100 rounded-xl border border-zinc-200 text-sm">
          {[
            ["Éditeur", e.name],
            ["Fondateur et directeur de la publication", e.publicationDirector],
            ["Siège", e.address],
            ["SIREN", e.siren],
            ["Contact", e.email],
          ].map(([k, v]) => (
            <div key={k} className="grid gap-1 px-4 py-3 sm:grid-cols-[260px_1fr]">
              <dt className="text-zinc-500">{k}</dt>
              <dd className="font-medium text-navy-900">{k === "Contact" ? <a href={`mailto:${v}`} className="text-brand-700 underline">{v}</a> : v}</dd>
            </div>
          ))}
        </dl>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">D&apos;où viennent les informations</h2>
        <p className="mt-3 leading-7 text-zinc-700">Uniquement des sources officielles ou sous licence, collectées chaque jour :</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-zinc-700">
          {SOURCES.map((s) => <li key={s}>{s}</li>)}
        </ul>
        <p className="mt-3 text-sm text-zinc-600">
          Le détail des licences est sur la page <Link href="/sources-donnees" className="text-brand-700 underline">Sources des données</Link>.
          ShiftScope n&apos;est affilié à aucun de ces organismes.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Ce que ShiftScope ne fait pas</h2>
        <p className="mt-3 leading-7 text-zinc-700">
          ShiftScope est une veille informative. Il ne remplace ni un juriste, ni un expert-comptable, ni un organisme certificateur, et ne
          garantit pas la conformité. Chaque résumé renvoie au texte officiel, et une date, un montant ou une obligation absents du texte
          d&apos;origine sont retirés du résumé plutôt qu&apos;inventés.
        </p>

        <h2 className="mt-10 text-xl font-semibold text-navy-900">Pour aller plus loin</h2>
        <ul className="mt-3 space-y-1.5 text-brand-700">
          <li><Link href="/logiciel-veille-reglementaire" className="underline">Le logiciel de veille réglementaire</Link></li>
          <li><Link href="/guides" className="underline">Les guides pratiques</Link></li>
          <li><Link href="/prix" className="underline">Les prix officiels de plus de 70 matières</Link></li>
          <li><Link href="/lettre" className="underline">La lettre de veille mensuelle</Link></li>
        </ul>
      </main>
      <SiteFooter source="a-propos" />
    </div>
  );
}
