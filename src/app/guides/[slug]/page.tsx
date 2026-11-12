import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideBlockView } from "@/components/guide-blocks";
import { GuideQuiz } from "@/components/guide-quiz";
import { JsonLd } from "@/components/json-ld";
import { PublicShell, TrialCta } from "@/components/public-shell";
import { NewsletterBox } from "@/components/newsletter";
import { GUIDES, guideBySlug, guideDate } from "@/lib/guides";
import { articleLd, faqLd, siteBase } from "@/lib/structured-data";
import { clip, DESCRIPTION_MAX, PAGE_TITLE_MAX } from "@/lib/seo-text";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const g = guideBySlug((await params).slug);
  if (!g) return {};
  const path = `/guides/${g.slug}`;
  return {
    title: clip(g.seoTitle, PAGE_TITLE_MAX),
    description: clip(g.description, DESCRIPTION_MAX),
    alternates: { canonical: path },
    openGraph: { type: "article", title: g.title, description: g.description, url: path, publishedTime: g.published, modifiedTime: g.updated },
  };
}

export default async function GuidePage({ params }: Params) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const path = `/guides/${g.slug}`;
  const others = GUIDES.filter((x) => x.slug !== g.slug);

  return (
    <PublicShell source={`guide:${g.slug}`} crumbs={[{ href: "/", label: "Accueil" }, { href: "/guides", label: "Guides" }, { label: g.seoTitle }]}>
      <JsonLd graph={[articleLd(siteBase(), { path, title: g.title, description: g.description, published: g.published, updated: g.updated }), faqLd(g.faq)]} />
      <article className="max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900">{g.title}</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Par l&apos;équipe ShiftScope · publié le <time dateTime={g.published}>{guideDate(g.published)}</time>
          {g.updated !== g.published && <> · mis à jour le <time dateTime={g.updated}>{guideDate(g.updated)}</time></>} · d&apos;après les textes officiels
        </p>

        <div className="mt-6">{g.intro.map((b, i) => <GuideBlockView key={i} block={b} />)}</div>

        <aside aria-labelledby="essentiel" className="mt-6 rounded-xl border border-brand-200 bg-brand-50/60 p-5">
          <h2 id="essentiel" className="text-base font-semibold text-navy-900">L&apos;essentiel en 30 secondes</h2>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            {([["Qui est concerné", g.essentiel.concerne], ["Quand", g.essentiel.quand], ["Que faire", g.essentiel.quoiFaire], ["Ce que vous risquez", g.essentiel.risque]] as const).map(([k, v]) => (
              <div key={k}><dt className="font-semibold text-navy-900">{k}</dt><dd className="mt-0.5 text-zinc-700">{v}</dd></div>
            ))}
          </dl>
        </aside>

        <nav aria-label="Sommaire" className="mt-8 rounded-xl border border-zinc-200 p-5">
          <p className="text-sm font-semibold text-navy-900">Sommaire</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li><a href="#suis-je-concerne" className="text-brand-700 hover:underline">Suis-je concerné ?</a></li>
            {g.sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="text-brand-700 hover:underline">{s.title}</a></li>)}
            <li><a href="#questions" className="text-brand-700 hover:underline">Questions fréquentes</a></li>
            <li><a href="#sources" className="text-brand-700 hover:underline">Sources</a></li>
          </ol>
        </nav>

        <section id="suis-je-concerne" className="scroll-mt-6">
          <h2 className="mt-10 text-xl font-semibold text-navy-900">Suis-je concerné ? Le test en {g.quiz.questions.length} questions</h2>
          <GuideQuiz quiz={g.quiz} />
        </section>

        {g.sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-6">
            <h2 className="mt-10 text-xl font-semibold text-navy-900">{s.title}</h2>
            {s.blocks.map((b, i) => <GuideBlockView key={i} block={b} />)}
          </section>
        ))}

        <section id="questions" className="scroll-mt-6">
          <h2 className="mt-10 text-xl font-semibold text-navy-900">Questions fréquentes</h2>
          <div className="mt-4 divide-y divide-zinc-100">
            {g.faq.map((f) => (
              <details key={f.q} className="py-3">
                <summary className="cursor-pointer font-medium text-navy-900">{f.q}</summary>
                <p className="mt-2 text-sm text-zinc-700">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="sources" className="scroll-mt-6">
          <h2 className="mt-10 text-xl font-semibold text-navy-900">Sources</h2>
          <ul className="mt-3 list-disc space-y-1 pl-6 text-sm text-zinc-700">
            {g.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="text-brand-700 hover:underline">{s.label}</a></li>)}
          </ul>
          <p className="mt-3 text-xs text-zinc-500">Synthèse informative rédigée d&apos;après les textes officiels cités ; à vérifier dans le texte en vigueur. Ne constitue pas un conseil juridique.</p>
        </section>
      </article>

      <NewsletterBox source={`guide-encadre:${g.slug}`} title="Ne manquez pas les prochaines échéances" text="Une fois par mois, gratuitement : les textes officiels qui ont compté pour l'industrie, les prix des matières qui bougent et les échéances à venir (PPWR, CBAM, EUDR, Règlement machines…)." />
      <TrialCta title={g.cta.title} text={g.cta.text} />

      <p className="mt-8 text-sm text-zinc-600">
        À lire aussi :{" "}
        {[...g.related, { href: "/logiciel-veille-reglementaire", label: "le logiciel de veille réglementaire ShiftScope" }].map((r, i) => (
          <span key={r.href}>{i > 0 && " · "}<Link href={r.href} className="text-brand-700 hover:underline">{r.label}</Link></span>
        ))}
      </p>
      <h2 className="mt-8 text-lg font-semibold text-navy-900">Les autres guides</h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {others.map((o) => (
          <li key={o.slug}><Link href={`/guides/${o.slug}`} className="inline-block rounded-full border border-zinc-200 px-3 py-1 text-sm text-zinc-700 hover:border-brand-300 hover:text-brand-700">{o.seoTitle}</Link></li>
        ))}
      </ul>
    </PublicShell>
  );
}
