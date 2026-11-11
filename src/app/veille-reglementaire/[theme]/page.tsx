import Link from "next/link";
import { clip, DESCRIPTION_MAX, PAGE_TITLE_MAX } from "@/lib/seo-text";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { guidesForTheme } from "@/lib/guides";
import { SOURCE_LABEL, SOURCE_LICENCE, THEME_PAGES, loadThemeTexts, themeBySlug } from "@/lib/public-pages";

type Params = { params: Promise<{ theme: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const t = themeBySlug((await params).theme);
  if (!t) return {};
  return { title: clip(t.seoTitle ?? t.title, PAGE_TITLE_MAX), description: clip(t.intro, DESCRIPTION_MAX), alternates: { canonical: `/veille-reglementaire/${t.slug}` } };
}

const date = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "UTC" }) : "");

export default async function ThemeWatchPage({ params }: Params) {
  const t = themeBySlug((await params).theme);
  if (!t) notFound();
  const texts = await loadThemeTexts(t.id);
  const sources = [...new Set(texts.map((x) => x.source_id))];

  return (
    <PublicShell crumbs={[{ href: "/", label: "Accueil" }, { href: "/veille-reglementaire", label: "Veille réglementaire" }, { label: t.title }]}>
      <h1 className="text-3xl font-semibold tracking-tight text-navy-900">{t.title}</h1>
      <p className="mt-3 max-w-3xl text-zinc-600">{t.intro}</p>
      <p className="mt-2 text-sm text-zinc-500">
        {texts.length} texte{texts.length > 1 ? "s" : ""} publié{texts.length > 1 ? "s" : ""} ces 30 derniers jours, les plus importants d&apos;abord.
        Chaque lien mène au texte officiel.
      </p>

      {texts.length ? (
        <ol className="mt-6 divide-y divide-zinc-100">
          {texts.map((x) => (
            <li key={x.id} className="py-4">
              <a href={x.source_url} target="_blank" rel="noopener noreferrer" className="font-medium text-navy-900 hover:text-brand-700 hover:underline">{x.title}</a>
              <p className="mt-1 text-xs text-zinc-500">{SOURCE_LABEL[x.source_id]}{x.published_at ? ` · publié le ${date(x.published_at)}` : ""}</p>
              {x.summary && x.summary !== x.title && <p className="mt-1.5 text-sm text-zinc-600">{clip(x.summary, 240)}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-6 rounded-lg bg-zinc-50 px-4 py-3 text-sm text-zinc-600">Aucun texte sur ce thème ces 30 derniers jours.</p>
      )}

      {guidesForTheme(t.slug).length > 0 && (
        <section className="mt-8 rounded-xl border border-zinc-200 p-5">
          <h2 className="text-lg font-semibold text-navy-900">Guide pratique</h2>
          <ul className="mt-2 space-y-1">
            {guidesForTheme(t.slug).map((g) => <li key={g.slug}><Link href={`/guides/${g.slug}`} className="text-brand-700 hover:underline">{g.title}</Link></li>)}
          </ul>
        </section>
      )}

      <TrialCta title="Seulement les textes qui concernent votre entreprise" text="Tapez le nom de votre entreprise : ShiftScope retrouve votre secteur, votre convention collective et vos installations, écarte les textes sans lien avec vous et explique pour chacun pourquoi vous êtes concerné et ce qu'il faut faire." />

      <h2 className="mt-10 text-lg font-semibold text-navy-900">Les autres thèmes</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {THEME_PAGES.filter((x) => x.slug !== t.slug).map((x) => (
          <li key={x.slug}><Link href={`/veille-reglementaire/${x.slug}`} className="inline-block rounded-full border border-zinc-200 px-3 py-1 text-sm text-zinc-700 hover:border-brand-300 hover:text-brand-700">{x.title}</Link></li>
        ))}
      </ul>

      <p className="mt-10 text-xs text-zinc-500">
        Sources : {(sources.length ? sources : ["legifrance", "eurlex"]).map((s) => `${SOURCE_LABEL[s]} (${SOURCE_LICENCE[s]})`).join(" ; ")}.
        Classement par thème automatique, à vérifier dans le texte officiel ; ne constitue pas un conseil juridique.
      </p>
    </PublicShell>
  );
}
