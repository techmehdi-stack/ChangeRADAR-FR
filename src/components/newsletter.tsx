import Link from "next/link";
import { subscribeNewsletter } from "@/app/actions/newsletter";
import { NEWSLETTER_CONSENT, frDate, pct, type IssueContent } from "@/lib/newsletter";
import { LETTER_SECTORS } from "@/lib/newsletter-sectors";

/**
 * Formulaire d'inscription à la lettre de veille. `tone` : sombre (pied de page) ou clair (encadrés, page /lettre).
 * `source` : page d'origine, enregistrée avec l'inscription (quels contenus amènent des abonnés).
 */
export function NewsletterForm({ source, tone = "light", id = "lettre-email" }: { source: string; tone?: "light" | "dark"; id?: string }) {
  const dark = tone === "dark";
  return (
    <form action={subscribeNewsletter} className="w-full">
      <input type="hidden" name="source" value={source} />
      <label htmlFor={id} className="sr-only">Votre adresse e-mail</label>
      <div className={`flex items-center gap-2 rounded-full border p-1.5 pl-5 ${dark ? "border-white/25 bg-white/5 focus-within:border-white/60" : "border-zinc-300 bg-white focus-within:border-brand-500"}`}>
        <input
          id={id}
          type="email"
          name="email"
          required
          maxLength={254}
          autoComplete="email"
          placeholder="Votre adresse e-mail"
          className={`min-w-0 flex-1 bg-transparent py-2 text-sm outline-none ${dark ? "text-white placeholder:text-white/50" : "text-zinc-900 placeholder:text-zinc-400"}`}
        />
        <button type="submit" className="shrink-0 whitespace-nowrap rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-400">
          Je m&apos;abonne
        </button>
      </div>
      {/* Activité facultative (30/11/2026) : édition de la lettre pour ce métier (prix de ses matières, ses échéances). */}
      <label htmlFor={`${id}-secteur`} className="sr-only">Votre activité (facultatif)</label>
      <select
        id={`${id}-secteur`}
        name="sector"
        defaultValue=""
        className={`mt-2 w-full rounded-full border px-4 py-2 text-sm outline-none sm:w-auto ${dark ? "border-white/25 bg-navy-900 text-white/80 focus:border-white/60" : "border-zinc-300 bg-white text-zinc-700 focus:border-brand-500"}`}
      >
        <option value="">Votre activité (facultatif) : édition générale</option>
        {LETTER_SECTORS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
      {/* Champ piège pour les robots, invisible pour les personnes et les lecteurs d'écran. */}
      <div className="absolute -left-[9999px]" aria-hidden="true">
        <label>Site web <input name="website" tabIndex={-1} autoComplete="off" /></label>
        <input type="hidden" name="ts" value={Date.now()} />
      </div>
      <p className={`mt-2 max-w-[68ch] text-xs leading-5 ${dark ? "text-white/50" : "text-zinc-500"}`}>
        {NEWSLETTER_CONSENT} <Link href="/confidentialite" className="underline">Confidentialité</Link>
      </p>
    </form>
  );
}

/** Encadré d'inscription dans les pages publiques (guides, veille par thème). */
export function NewsletterBox({ source, title = "Recevez la lettre de veille", text }: { source: string; title?: string; text?: string }) {
  return (
    <aside className="mt-10 rounded-2xl border border-brand-100 bg-brand-50/60 p-6 sm:p-8">
      <h2 className="text-xl font-semibold text-navy-900">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
        {text ?? "Une fois par mois, gratuitement : les textes officiels qui ont compté pour l'industrie, les plus fortes variations des prix des matières et les échéances à venir."}{" "}
        <Link href="/lettre" className="font-medium text-brand-700 underline">Voir un exemple</Link>
      </p>
      <div className="mt-5 max-w-xl"><NewsletterForm source={source} /></div>
    </aside>
  );
}

/** Rendu web d'un numéro (archives et aperçu de la page /lettre), mêmes données que l'e-mail. */
export function IssueView({ c, live = false }: { c: IssueContent; live?: boolean }) {
  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_20px_50px_rgba(10,22,51,0.06)] sm:p-8">
      <p className="text-xs font-medium text-zinc-500">La lettre de veille ShiftScope · {c.label}{live ? " · en cours, d'après les textes publiés à ce jour" : ""}</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-tight text-navy-900">Ce qui a changé pour l&apos;industrie en {c.label}</h2>
      {c.totalTexts > 0 && <p className="mt-2 text-sm text-zinc-600">{c.totalTexts.toLocaleString("fr-FR")} textes officiels publiés{live ? " depuis le début du mois" : " ce mois-ci"}, lus et classés. Les plus importants, par thème :</p>}
      {c.themes.map((t) => (
        <section key={t.slug} className="mt-6">
          <h3 className="border-b border-zinc-100 pb-1.5 font-semibold text-navy-900">{t.title}</h3>
          <ul className="mt-3 space-y-3 text-sm">
            {t.texts.map((x) => (
              <li key={x.url}>
                <a href={x.url} target="_blank" rel="noopener noreferrer" className="text-zinc-900 hover:text-brand-700 hover:underline">{x.title}</a>
                <span className="block text-xs text-zinc-500">{[frDate(x.date), x.source].filter(Boolean).join(" · ")}</span>
              </li>
            ))}
          </ul>
          <Link href={`/veille-reglementaire/${t.slug}`} className="mt-2 inline-block text-sm font-medium text-brand-700 hover:underline">Tous les textes du thème</Link>
        </section>
      ))}
      {(c.prices.up.length > 0 || c.prices.down.length > 0) && (
        <section className="mt-8">
          <h3 className="border-b border-zinc-100 pb-1.5 font-semibold text-navy-900">Prix des matières : plus fortes variations sur 3 mois</h3>
          <table className="mt-2 w-full text-sm">
            <tbody className="divide-y divide-zinc-100">
              {[...c.prices.up, ...c.prices.down].map((r) => (
                <tr key={r.slug}>
                  <td className="py-2"><Link href={`/prix/${r.slug}`} className="hover:text-brand-700 hover:underline">{r.label}</Link></td>
                  <td className={`py-2 text-right font-semibold tabular-nums ${r.pct3 > 0 ? "text-amber-700" : "text-emerald-700"}`}>{pct(r.pct3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-zinc-500">Indices officiels (INSEE, office statistique allemand, Commission européenne).</p>
        </section>
      )}
      {c.deadlines.length > 0 && (
        <section className="mt-8">
          <h3 className="border-b border-zinc-100 pb-1.5 font-semibold text-navy-900">Échéances à retenir</h3>
          <ul className="mt-3 space-y-3 text-sm">
            {c.deadlines.map((d) => (
              <li key={d.slug}>
                {d.isNew && <span className="mr-1.5 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand-700">Nouveau guide</span>}
                <Link href={`/guides/${d.slug}`} className="font-medium text-navy-900 hover:text-brand-700 hover:underline">{d.title}</Link>
                <span className="block text-zinc-600">{d.quand}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
