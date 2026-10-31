import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
import { IconCheck } from "./landing/icons";

/** Mise en page des écrans d'authentification : panneau de marque sombre + formulaire. */
export function AuthShell({ title, children, footer, wide = false }: { title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[1fr_1.1fr]">
      <aside className="relative isolate hidden overflow-hidden bg-navy-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_15%,rgba(18,107,250,0.28),transparent_55%)]" />
        <Link href="/"><Logo tone="light" /></Link>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">Anticipez les changements qui impactent votre supply chain.</h2>
          <ul className="mt-8 space-y-3 text-white/80">
            {["Veille sur les textes officiels, preuve à l'appui", "Situation légale et financière de vos fournisseurs", "Fiche d'impact : où regarder dans l'entreprise"].map((p) => (
              <li key={p} className="flex items-center gap-3"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600"><IconCheck width={12} height={12} strokeWidth={3} /></span>{p}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-white/40">Veille informative ; ne constitue pas un conseil juridique.</p>
      </aside>

      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <Link href="/" className="mb-8 lg:hidden"><Logo /></Link>
        <div className={`w-full ${wide ? "max-w-2xl" : "max-w-sm"}`}>
          <h1 className="mb-6 text-2xl font-semibold tracking-tight text-navy-900">{title}</h1>
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-[0_10px_40px_rgba(16,24,40,0.06)]">{children}</div>
          {footer && <div className="mt-4 text-center text-sm text-zinc-600">{footer}</div>}
          <nav className="mt-6 flex justify-center gap-4 text-xs text-zinc-500" aria-label="Informations légales">
            <Link href="/mentions-legales" className="hover:text-zinc-800">Mentions légales</Link>
            <Link href="/confidentialite" className="hover:text-zinc-800">Confidentialité</Link>
            <Link href="/cgv" className="hover:text-zinc-800">CGV</Link>
          </nav>
        </div>
      </main>
    </div>
  );
}
