import Link from "next/link";
import type { Metadata } from "next";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { GUIDES, guideDate } from "@/lib/guides";

export const metadata: Metadata = {
  title: "Guides réglementaires pour les PME",
  description: "Guides pratiques tirés des textes officiels : ce qui change, les dates à retenir et ce qu'une PME industrielle doit faire.",
  alternates: { canonical: "/guides" },
};

export default function GuidesPage() {
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { label: "Guides" }]}>
      <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Guides réglementaires pour les PME industrielles</h1>
      <p className="mt-3 max-w-3xl text-zinc-600">
        Chaque guide part du texte officiel : ce qui change, les dates à retenir et ce qu&apos;une PME doit faire. La source est citée en bas de chaque page.
      </p>
      <ul className="mt-8 grid gap-4 sm:grid-cols-2">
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
