import Link from "next/link";
import type { Metadata } from "next";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { THEME_PAGES, loadThemeTexts } from "@/lib/public-pages";

export const metadata: Metadata = {
  title: "Veille réglementaire des PME industrielles",
  description: "Les textes officiels des 30 derniers jours, par thème : environnement et QHSE, travail, achats, transport, fiscalité, droit des entreprises.",
  alternates: { canonical: "/veille-reglementaire" },
};

export default async function WatchIndexPage() {
  const counts = await Promise.all(THEME_PAGES.map(async (t) => ({ t, texts: await loadThemeTexts(t.id, 30, 3) })));
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { label: "Veille réglementaire" }]}>
      <h1 className="text-3xl font-semibold tracking-tight text-navy-900">Veille réglementaire des PME industrielles</h1>
      <p className="mt-3 max-w-3xl text-zinc-600">
        Chaque jour, ShiftScope lit le Journal officiel, les conventions collectives, le BOFiP et le Journal officiel de l&apos;Union européenne.
        Voici les textes récents classés par thème, avec un lien vers chaque texte officiel.
      </p>
      <p className="mt-2 max-w-3xl text-sm text-zinc-600">
        Pour mettre en place votre propre veille : <Link href="/guides/veille-reglementaire-pme" className="text-brand-700 hover:underline">la méthode en 6 étapes</Link>
        {" · "}<Link href="/logiciel-veille-reglementaire" className="text-brand-700 hover:underline">le logiciel de veille réglementaire ShiftScope</Link>
      </p>
      <div className="mt-8 grid gap-5 md:grid-cols-2">
        {counts.map(({ t, texts }) => (
          <section key={t.slug} className="rounded-2xl border border-zinc-200 p-5">
            <h2 className="font-semibold text-navy-900"><Link href={`/veille-reglementaire/${t.slug}`} className="hover:text-brand-700 hover:underline">{t.title}</Link></h2>
            <p className="mt-1 text-sm text-zinc-500">{t.intro}</p>
            {!!texts.length && (
              <ul className="mt-3 space-y-2 text-sm">
                {texts.map((x) => <li key={x.id} className="line-clamp-2 text-zinc-700">{x.title}</li>)}
              </ul>
            )}
            <Link href={`/veille-reglementaire/${t.slug}`} className="mt-3 inline-block text-sm font-medium text-brand-700 hover:underline">Voir tous les textes →</Link>
          </section>
        ))}
      </div>
      <TrialCta title="Ne recevez que ce qui vous concerne" text="Une veille filtrée selon votre secteur, votre taille, votre convention collective et vos fournisseurs, avec l'explication et l'action à mener pour chaque texte." />
    </PublicShell>
  );
}
