import type { Metadata } from "next";
import { confirmNewsletter } from "@/app/actions/newsletter";
import { PublicShell } from "@/components/public-shell";
import type { Search } from "@/lib/flash";

export const metadata: Metadata = { title: "Confirmer l'inscription à la lettre de veille", robots: { index: false, follow: false } };

/** Page du lien de confirmation : un bouton, pour qu'un antivirus qui ouvre le lien ne confirme pas à la place de la personne. */
export default async function ConfirmPage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/lettre", label: "Lettre de veille" }, { label: "Confirmation" }]}>
      <div className="mx-auto max-w-lg rounded-2xl border border-zinc-200 p-8 text-center">
        <h1 className="text-2xl font-semibold text-navy-900">Dernière étape</h1>
        <p className="mt-3 text-zinc-600">Confirmez votre inscription à la lettre de veille ShiftScope (une fois par mois, désinscription en un clic).</p>
        <form action={confirmNewsletter} className="mt-6">
          <input type="hidden" name="id" value={one(sp.id)} />
          <input type="hidden" name="t" value={one(sp.t)} />
          <button type="submit" className="rounded-full bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-500">Confirmer mon inscription</button>
        </form>
      </div>
    </PublicShell>
  );
}
