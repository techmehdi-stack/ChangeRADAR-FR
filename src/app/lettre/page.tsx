import Link from "next/link";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import { PublicShell } from "@/components/public-shell";
import { IssueView, NewsletterForm } from "@/components/newsletter";
import { Flash } from "@/components/ui";
import { readFlash, type Search } from "@/lib/flash";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadIssueContent, loadSentIssues, monthKey, monthLabel, type IssueContent } from "@/lib/newsletter";

export const metadata: Metadata = {
  title: "Lettre de veille réglementaire gratuite",
  description: "Une fois par mois, gratuitement : les textes officiels qui ont compté pour les PME industrielles, les variations des prix des matières et les échéances à venir.",
  alternates: { canonical: "/lettre" },
};

/** Exemple affiché tant qu'aucun numéro n'est parti : la lettre du mois écoulé, construite d'après les données réelles. */
const exampleIssue = unstable_cache(
  async (month: string): Promise<IssueContent | null> => {
    try {
      return await loadIssueContent(createAdminClient(), month);
    } catch {
      return null;
    }
  },
  ["lettre-exemple", "v2"],
  { revalidate: 21_600 },
);

const PROMISES = [
  ["Les textes qui ont compté", "Environnement et QHSE, travail, achats et import, transport, fiscalité, droit des entreprises : les textes officiels les plus importants du mois, avec le lien vers la source."],
  ["Les prix qui bougent", "Les plus fortes hausses et baisses sur 3 mois parmi plus de 70 matières premières, d'après les indices officiels."],
  ["Les échéances à venir", "PPWR, CBAM, EUDR, Règlement machines : les dates à retenir, et chaque nouveau guide pratique."],
];

export default async function NewsletterPage({ searchParams }: { searchParams: Search }) {
  const { error, ok } = await readFlash(searchParams);
  const sent = await loadSentIssues(createAdminClient());
  const now = new Date();
  const previous = monthKey(now.getUTCFullYear(), now.getUTCMonth() - 1);
  const shown = sent[0]?.content ?? (await exampleIssue(previous));
  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { label: "Lettre de veille" }]}>
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.15fr]">
        <div className="lg:sticky lg:top-6">
          <h1 className="text-3xl font-semibold tracking-tight text-navy-900 sm:text-4xl">Ce qui a changé pour l&apos;industrie, une fois par mois.</h1>
          <p className="mt-4 text-lg leading-8 text-zinc-600">
            Chaque premier mardi du mois, la lettre de veille ShiftScope résume ce qui a changé pour les PME industrielles. Gratuite, en cinq minutes de lecture.
          </p>
          <div className="mt-6" id="inscription">
            <Flash error={error} ok={ok} />
            <NewsletterForm source="page-lettre" id="lettre-page-email" />
          </div>
          <ul className="mt-8 space-y-5">
            {PROMISES.map(([t, d]) => (
              <li key={t} className="border-l-2 border-brand-500 pl-4">
                <p className="font-semibold text-navy-900">{t}</p>
                <p className="mt-1 text-sm leading-6 text-zinc-600">{d}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm text-zinc-600">
            Besoin de savoir ce qui concerne <em>votre</em> entreprise, chaque jour ?{" "}
            <Link href="/inscription" className="font-medium text-brand-700 hover:underline">Essai gratuit 14 jours</Link>, avec un{" "}
            <Link href="/demande-demo?type=demarrage" className="font-medium text-brand-700 hover:underline">appel de démarrage offert</Link>.
          </p>
        </div>
        <div>
          {shown ? (
            <>
              <p className="mb-3 text-sm font-medium text-zinc-500">{sent.length ? "Le dernier numéro" : `Exemple : la lettre ${/^[aeiouy]/.test(monthLabel(previous)) ? "d’" : "de "}${monthLabel(previous)}, d'après les textes réellement publiés`}</p>
              <IssueView c={shown} />
            </>
          ) : (
            <p className="rounded-2xl border border-zinc-200 p-6 text-sm text-zinc-600">Le premier numéro part le premier mardi du mois prochain.</p>
          )}
          {sent.length > 1 && (
            <section className="mt-8">
              <h2 className="font-semibold text-navy-900">Numéros précédents</h2>
              <ul className="mt-3 flex flex-wrap gap-2 text-sm">
                {sent.slice(1).map((s) => (
                  <li key={s.month}><Link href={`/lettre/${s.month}`} className="rounded-full border border-zinc-200 px-3 py-1 capitalize hover:border-brand-300 hover:text-brand-700">{monthLabel(s.month)}</Link></li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </PublicShell>
  );
}
