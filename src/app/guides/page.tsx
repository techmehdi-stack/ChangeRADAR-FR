import Link from "next/link";
import type { Metadata } from "next";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { GUIDE_SECTORS } from "@/lib/guide-sectors";
import { GUIDES, guideBySlug, guideDate } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Guides réglementaires pour les PME",
  description: "Guides tirés des textes officiels, classés par métier : PPWR, REACH, CBAM, EUDR, règlement machines, ISO 14001. Dates à retenir et actions pour une PME.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <PublicShell source="guides" crumbs={[{ href: "/", label: "Accueil" }, { label: "Guides" }]}>
      <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Guides réglementaires pour les PME industrielles</h1>
      <p className="mt-3 max-w-3xl text-zinc-600">
        Chaque guide part du texte officiel : ce qui change, les dates à retenir et ce qu&apos;une PME doit faire, avec un test pour savoir si vous êtes concerné. La source est citée en bas de chaque page.
      </p>

      <h2 className="mt-10 text-xl font-semibold text-navy-900">Quels textes pour votre métier ?</h2>
      <nav aria-label="Métiers" className="mt-3 flex flex-wrap gap-2">
        {GUIDE_SECTORS.map((s) => (
          <a key={s.id} href={`#${s.id}`} className="rounded-full border border-zinc-200 px-3 py-1 text-sm text-zinc-700 hover:border-brand-300 hover:text-brand-700">{s.label}</a>
        ))}
      </nav>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {GUIDE_SECTORS.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-6 rounded-xl border border-zinc-200 p-5">
            <h3 className="font-semibold text-navy-900">{s.label}</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {s.guides.map((x) => {
                const g = guideBySlug(x.slug);
                return g ? (
                  <li key={x.slug}>
                    <Link href={`/guides/${g.slug}`} className="font-medium text-brand-700 hover:underline">{g.seoTitle}</Link>
                    <span className="text-zinc-600"> : {x.why}</span>
                  </li>
                ) : null;
              })}
            </ul>
          </section>
        ))}
      </div>

      <h2 className="mt-12 text-xl font-semibold text-navy-900">Tous les guides</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {GUIDES.map((g) => (
          <li key={g.slug} className="rounded-xl border border-zinc-200 p-5 hover:border-brand-300">
            <Link href={`/guides/${g.slug}`} className="font-semibold text-navy-900 hover:text-brand-700">{g.title}</Link>
            <p className="mt-2 text-sm text-zinc-600">{g.description}</p>
            <p className="mt-3 text-xs text-zinc-500">Mis à jour le {guideDate(g.updated)}</p>
          </li>
        ))}
      </ul>
      <TrialCta title="Les textes qui concernent votre entreprise, sans chercher" text="ShiftScope lit chaque jour les journaux officiels français et européen et ne vous signale que les textes qui touchent votre activité, avec l'action à mener." />
    </PublicShell>
  );
}
