import type { Metadata } from "next";
import { chooseNewsletterSector } from "@/app/actions/newsletter";
import { PublicShell } from "@/components/public-shell";
import { LETTER_SECTORS } from "@/lib/newsletter-sectors";
import type { Search } from "@/lib/flash";

export const metadata: Metadata = { title: "Choisir le secteur de votre lettre de veille", robots: { index: false, follow: false } };

/** Choix du secteur d'activité depuis le lien signé de chaque lettre (30/11/2026) : l'édition de son métier. */
export default async function SectorPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/lettre", label: "Lettre de veille" }, { label: "Votre secteur" }]}>
      <div className="mx-auto max-w-lg rounded-2xl border border-zinc-200 p-8">
        <h1 className="text-2xl font-semibold text-navy-900">Votre secteur d&apos;activité</h1>
        <p className="mt-3 text-zinc-600">
          Indiquez votre activité : chaque mois, la lettre vous montrera d&apos;abord le prix de vos matières, les textes
          officiels dans l&apos;ordre utile à votre métier et vos échéances.
        </p>
        <form action={chooseNewsletterSector} className="mt-6 grid gap-4">
          <input type="hidden" name="id" value={one(sp.id)} />
          <input type="hidden" name="t" value={one(sp.t)} />
          <label className="grid gap-1.5 text-sm font-medium text-zinc-800">
            Votre activité
            <select name="sector" required defaultValue="" className="rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm font-normal">
              <option value="" disabled>Choisissez…</option>
              {LETTER_SECTORS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              <option value="general">Autre activité (édition générale)</option>
            </select>
          </label>
          <button type="submit" className="justify-self-start rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500">Enregistrer</button>
        </form>
      </div>
    </PublicShell>
  );
}
