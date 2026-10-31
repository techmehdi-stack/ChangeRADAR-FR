import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { LEGAL, missingLegalFields } from "@/lib/legal";

/** Valeur d'une information légale, ou mention visible « à compléter » si elle manque (jamais inventée). */
export function Fill({ value, label }: { value: string; label: string }) {
  return value.trim() ? <>{value}</> : <mark className="rounded bg-vigilance-50 px-1 text-vigilance-700">[à compléter : {label}]</mark>;
}

export const LEGAL_LINKS = [
  { href: "/mentions-legales", label: "Mentions légales" },
  { href: "/confidentialite", label: "Confidentialité" },
  { href: "/cgv", label: "CGV" },
];

/** Gabarit des pages légales : lisible, imprimable, liens croisés. */
export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  const missing = missingLegalFields();
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-zinc-200">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/"><Logo /></Link>
          <nav className="flex gap-4 text-sm text-zinc-600">
            {LEGAL_LINKS.map((l) => <Link key={l.href} href={l.href} className="hover:text-brand-700">{l.label}</Link>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900">{title}</h1>
        <p className="mt-2 text-sm text-zinc-500">Dernière mise à jour : {LEGAL.updatedAt} · version {LEGAL.version}</p>
        {missing.length > 0 && (
          <p role="note" className="mt-4 rounded-md border border-vigilance-100 bg-vigilance-50 px-4 py-3 text-sm text-vigilance-700">
            Document en cours de finalisation : {missing.length} information{missing.length > 1 ? "s" : ""} de l&apos;éditeur reste{missing.length > 1 ? "nt" : ""} à compléter.
          </p>
        )}
        <div className="legal mt-8 space-y-4 text-[15px] leading-7 text-zinc-800 [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-navy-900 [&_h3]:mt-6 [&_h3]:font-semibold [&_h3]:text-navy-900 [&_li]:ml-5 [&_li]:list-disc [&_table]:w-full [&_table]:text-sm [&_td]:border [&_td]:border-zinc-200 [&_td]:p-2 [&_td]:align-top [&_th]:border [&_th]:border-zinc-200 [&_th]:bg-zinc-50 [&_th]:p-2 [&_th]:text-left">
          {children}
        </div>
      </main>
      <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500">ChangeRadar · veille informative, ne constitue pas un conseil juridique.</footer>
    </div>
  );
}
