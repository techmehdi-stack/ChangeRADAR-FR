import type { Metadata } from "next";
import { unsubscribeNewsletter } from "@/app/actions/newsletter";
import { PublicShell } from "@/components/public-shell";
import type { Search } from "@/lib/flash";

export const metadata: Metadata = { title: "Se désinscrire de la lettre de veille", robots: { index: false, follow: false } };

export default async function UnsubscribePage({ searchParams }: { searchParams: Search }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/lettre", label: "Lettre de veille" }, { label: "Désinscription" }]}>
      <div className="mx-auto max-w-lg rounded-2xl border border-zinc-200 p-8 text-center">
        <h1 className="text-2xl font-semibold text-navy-900">Se désinscrire</h1>
        <p className="mt-3 text-zinc-600">Vous ne recevrez plus la lettre de veille, et votre adresse sera supprimée.</p>
        <form action={unsubscribeNewsletter} className="mt-6">
          <input type="hidden" name="id" value={one(sp.id)} />
          <input type="hidden" name="t" value={one(sp.t)} />
          <button type="submit" className="rounded-full border border-zinc-300 px-6 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-50">Me désinscrire</button>
        </form>
      </div>
    </PublicShell>
  );
}
