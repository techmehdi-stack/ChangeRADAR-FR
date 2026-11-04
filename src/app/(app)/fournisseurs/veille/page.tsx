import Link from "next/link";
import { bulkNewsMonitoring, setNewsMonitoring, setStoryStatus } from "@/app/actions/supplier-intel";
import { Badge, Button, ButtonLink, Card, EmptyState, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { formatDate } from "@/lib/labels";
import { DOMAIN_LABEL, LEVEL_BADGE, POLARITY_BADGE } from "@/lib/supplier-intel/labels";
import type { Level } from "@/lib/supplier-intel/score";
import { groupSameStory, pageNumbers, withoutLeadingName } from "@/lib/supplier-intel/story";

export const metadata = { title: "Veille fournisseurs" };
// Première recherche d'actualité lancée après la réponse (activation de la veille) : jusqu'à 2 minutes.
export const maxDuration = 120;

const PAGE = 50;
const P = "/fournisseurs/veille";

/** Événements affichés par page dans la liste des actualités. */
const EV_PAGE = 25;
const PERIODS = [[30, "30 jours"], [90, "3 mois"], [365, "12 mois"]] as const;

type SupabaseLike = Awaited<ReturnType<typeof requireProfile>>["supabase"];
/** Événements non écartés depuis `since`, les plus importants d'abord, par tranches de 1 000 (limite de l'API). */
async function loadEvents(supabase: SupabaseLike, since: string) {
  const out = [];
  for (let from = 0; from < 5000; from += 1000) {
    const { data } = await supabase.from("supplier_news")
      .select("id, supplier_id, level, score, importance, event_type, event_domain, polarity, created_at, match_status, suppliers(name), news_articles(title, url, source_name, published_at)")
      .neq("user_status", "ecarte").gte("created_at", since).order("importance", { ascending: false }).order("id").range(from, from + 999);
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

type Row = { id: string; name: string; external_reference: string | null; siren: string | null; purchase_category: string | null; country: string; news_monitored: boolean; risk_level: Level | null; risk_score: number | null; aliases: string[] };

export default async function SupplierWatchPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const q = (one(sp.q) ?? "").trim().slice(0, 80);
  const veille = one(sp.veille) ?? "";
  const niveau = one(sp.niveau) ?? "";
  const page = Math.max(1, Number(one(sp.page) ?? 1) || 1);
  // Liste des événements : période, tri et page (indépendants de la liste des fournisseurs en dessous).
  const periode = ([30, 90, 365] as const).find((d) => String(d) === one(sp.periode)) ?? 30;
  const tri = one(sp.tri) === "date" ? "date" : "importance";
  const ev = Math.max(1, Number(one(sp.ev) ?? 1) || 1);

  let query = supabase.from("suppliers").select("id, name, external_reference, siren, purchase_category, country, news_monitored, risk_level, risk_score, aliases", { count: "exact" });
  if (q) {
    // Recherche par nom, identifiant, SIREN, famille d'achat, marque ou mot-clé.
    // Caractères réservés du filtre retirés ; marques et mots-clés : valeur exacte d'un seul mot.
    const like = `%${q.replace(/[%_,()*."\\]/g, " ")}%`;
    const word = /^[\p{L}\p{N}-]+$/u.test(q) ? `,aliases.cs.{${q}},keywords.cs.{${q}}` : "";
    query = query.or(`name.ilike.${like},external_reference.ilike.${like},siren.ilike.${like},purchase_category.ilike.${like}${word}`);
  }
  if (veille === "oui") query = query.eq("news_monitored", true);
  if (veille === "non") query = query.eq("news_monitored", false);
  if (niveau) query = query.eq("risk_level", niveau);
  const since30 = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const sinceEvents = new Date(Date.now() - periode * 86_400_000).toISOString();

  const [{ data: rows, count }, { count: monitored }, { count: total }, { count: exposed }, latest, { count: news30 }] = await Promise.all([
    query.order("risk_score", { ascending: false, nullsFirst: false }).order("name").range((page - 1) * PAGE, page * PAGE - 1),
    supabase.from("suppliers").select("id", { count: "exact", head: true }).eq("news_monitored", true),
    supabase.from("suppliers").select("id", { count: "exact", head: true }),
    supabase.from("suppliers").select("id", { count: "exact", head: true }).in("risk_level", ["eleve", "critique"]),
    // Tous les événements de la période (par tranches de 1 000, au plus 5 000), regroupés ensuite par histoire et paginés.
    loadEvents(supabase, sinceEvents),
    supabase.from("supplier_news").select("id", { count: "exact", head: true }).neq("user_status", "ecarte").gte("created_at", since30),
  ]);
  const list = (rows ?? []) as Row[];
  const stories = groupSameStory(latest.map((n) => ({ ...n, published_at: (n.news_articles as unknown as { published_at: string | null } | null)?.published_at ?? null })));
  if (tri === "date") stories.sort((a, b) => (b.published_at ?? "").localeCompare(a.published_at ?? ""));
  const evPages = Math.max(1, Math.ceil(stories.length / EV_PAGE));
  const evPage = Math.min(ev, evPages);
  const top = stories.slice((evPage - 1) * EV_PAGE, evPage * EV_PAGE);
  const evQs = (o: { periode?: number; tri?: string; ev?: number }) => `${P}?${new URLSearchParams({
    ...(q ? { q } : {}), ...(veille ? { veille } : {}), ...(niveau ? { niveau } : {}), ...(page > 1 ? { page: String(page) } : {}),
    periode: String(o.periode ?? periode), tri: o.tri ?? tri, ev: String(o.ev ?? 1),
  })}#evenements`;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const qs = (p: number) => `${P}?${new URLSearchParams({ ...(q ? { q } : {}), ...(veille ? { veille } : {}), ...(niveau ? { niveau } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader
        title="Veille fournisseurs"
        description="Actualités qui peuvent affecter vos fournisseurs, rapprochées automatiquement de votre référentiel, avec le risque et l'impact potentiel pour vos achats."
        actions={isAdmin && <ButtonLink href="/fournisseurs/veille/ajouter">Ajouter un fournisseur</ButtonLink>}
      />
      <Flash error={error} ok={ok} />

      <dl className="mb-6 grid gap-3 sm:grid-cols-4">
        {[
          ["Fournisseurs surveillés", `${monitored ?? 0} / ${total ?? 0}`],
          ["Actualités (30 jours)", String(news30 ?? 0)],
          ["Fournisseurs exposés", String(exposed ?? 0), "risque élevé ou critique"],
          ["Sources", "Presse sous licence, communiqués officiels"],
        ].map(([k, v, h]) => (
          <Card key={k}><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-xl font-semibold text-navy-900">{v}</dd>{h && <dd className="text-xs text-ink-muted">{h}</dd>}</Card>
        ))}
      </dl>

      {(!!stories.length || periode !== 30) && (
        <Card className="mb-6" id="evenements">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-semibold text-navy-900">Toutes les actualités de vos fournisseurs</h2>
              <p className="text-xs text-ink-muted">
                {stories.length} sujet{stories.length > 1 ? "s" : ""} sur {PERIODS.find(([d]) => d === periode)?.[1]} · positifs comme négatifs : l&apos;importance mesure l&apos;événement, l&apos;impact ce qu&apos;il peut changer pour vous.
              </p>
            </div>
            <nav className="flex flex-wrap gap-3 text-xs" aria-label="Filtrer les actualités">
              <span className="flex gap-1">
                {PERIODS.map(([d, label]) => (
                  <Link key={d} href={evQs({ periode: d })} aria-current={d === periode ? "true" : undefined} className={`rounded-full border px-2.5 py-1 ${d === periode ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-200 text-slate-600 hover:border-brand-300"}`}>{label}</Link>
                ))}
              </span>
              <span className="flex gap-1">
                {([["importance", "Plus importants"], ["date", "Plus récents"]] as const).map(([t, label]) => (
                  <Link key={t} href={evQs({ tri: t })} aria-current={t === tri ? "true" : undefined} className={`rounded-full border px-2.5 py-1 ${t === tri ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-200 text-slate-600 hover:border-brand-300"}`}>{label}</Link>
                ))}
              </span>
            </nav>
          </div>
          {!top.length && <p className="mt-3 text-sm text-ink-muted">Aucune actualité sur cette période.</p>}
          <ul className="mt-2 max-h-[640px] divide-y divide-slate-100 overflow-y-auto pr-1">
            {top.map((n) => {
              const a = n.news_articles as unknown as { title: string; url: string; source_name: string; published_at: string };
              const s = n.suppliers as unknown as { name: string };
              const lv = LEVEL_BADGE[n.level as Level];
              return (
                <li key={n.id} className="flex gap-3 py-2.5 text-sm">
                  <span className="flex shrink-0 flex-col gap-1"><Badge color={(POLARITY_BADGE[n.polarity] ?? POLARITY_BADGE.neutre).color}>{(POLARITY_BADGE[n.polarity] ?? POLARITY_BADGE.neutre).label}</Badge><Badge color={lv.color}>Impact {n.score}</Badge></span>
                  <span className="min-w-0 flex-1">
                    <Link href={`${P}/${n.supplier_id}`} className="font-semibold text-navy-900 hover:underline">{s?.name}</Link>{" "}
                    <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="text-slate-800 underline decoration-slate-300 hover:text-brand-700">{withoutLeadingName(a.title, s?.name ?? "")}</a>
                    <span className="block text-xs text-ink-muted">{DOMAIN_LABEL[n.event_domain] ?? n.event_domain} · importance {n.importance} · {a.source_name} · {formatDate(a.published_at, false)}{n.match_status === "a_verifier" ? " · rapprochement à vérifier" : ""}{n.others ? ` · et ${n.others} autre${n.others > 1 ? "s" : ""} article${n.others > 1 ? "s" : ""} sur le même sujet` : ""}</span>
                  </span>
                  <form action={setStoryStatus} className="flex shrink-0 gap-1">
                    <input type="hidden" name="ids" value={n.ids.join(",")} />
                    <input type="hidden" name="retour" value={`?periode=${periode}&tri=${tri}&ev=${evPage}`} />
                    <button type="submit" name="status" value="confirme" title="Pertinent" aria-label="Pertinent" className="rounded-lg border border-slate-200 px-2 py-1 text-xs hover:border-positive-500 hover:text-positive-700">👍</button>
                    <button type="submit" name="status" value="ecarte" title="Pas pertinent : ne plus afficher" aria-label="Pas pertinent" className="rounded-lg border border-slate-200 px-2 py-1 text-xs hover:border-risk-500 hover:text-risk-700">👎</button>
                  </form>
                </li>
              );
            })}
          </ul>
          {evPages > 1 && (
            <nav className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm" aria-label="Pages des actualités">
              <span className="text-xs text-ink-muted">Sujets {(evPage - 1) * EV_PAGE + 1} à {Math.min(evPage * EV_PAGE, stories.length)} sur {stories.length}</span>
              <span className="flex flex-wrap items-center gap-1">
                {evPage > 1 && <Link href={evQs({ ev: evPage - 1 })} className="rounded-lg px-2 py-1 text-brand-700 hover:bg-brand-50">← Précédente</Link>}
                {pageNumbers(evPage, evPages).map((n, i) => n === "…"
                  ? <span key={`g${i}`} className="px-1 text-ink-muted">…</span>
                  : <Link key={n} href={evQs({ ev: n })} aria-current={n === evPage ? "page" : undefined} className={`min-w-8 rounded-lg px-2 py-1 text-center ${n === evPage ? "bg-brand-600 font-medium text-white" : "text-slate-700 hover:bg-slate-100"}`}>{n}</Link>)}
                {evPage < evPages && <Link href={evQs({ ev: evPage + 1 })} className="rounded-lg px-2 py-1 text-brand-700 hover:bg-brand-50">Suivante →</Link>}
              </span>
            </nav>
          )}
        </Card>
      )}

      {isAdmin && (
        <Card className="mb-6">
          <h2 className="font-semibold text-navy-900">Activer la veille</h2>
          <p className="text-sm text-ink-muted">Les fournisseurs viennent de votre référentiel (<Link href="/donnees" className="underline">import Excel ou CSV</Link>) ou sont <Link href="/fournisseurs/veille/ajouter" className="underline">ajoutés un par un</Link> en tapant leur nom. Ajoutez marques, filiales et mots-clés dans le fichier ou sur chaque fiche pour des rapprochements plus sûrs.</p>
          <form action={bulkNewsMonitoring} className="mt-3 flex flex-wrap items-center gap-2">
            <Select name="scope" defaultValue="strategiques" aria-label="Fournisseurs concernés">
              <option value="strategiques">Activer : fournisseurs stratégiques et importants</option>
              <option value="critiques">Activer : criticité haute</option>
              <option value="tous">Activer : tous les fournisseurs</option>
              <option value="aucun">Désactiver pour tous</option>
            </Select>
            <Button type="submit" variant="secondary">Appliquer</Button>
          </form>
        </Card>
      )}

      <form method="get" className="mb-4 flex flex-wrap gap-2" role="search">
        <Input name="q" defaultValue={q} placeholder="Nom, identifiant, SIREN, famille, marque…" maxLength={80} aria-label="Rechercher un fournisseur" />
        <Select name="veille" defaultValue={veille} aria-label="Veille"><option value="">Veille : tous</option><option value="oui">Veille activée</option><option value="non">Veille non activée</option></Select>
        <Select name="niveau" defaultValue={niveau} aria-label="Niveau de risque"><option value="">Risque : tous</option>{Object.entries(LEVEL_BADGE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
        <Button type="submit" variant="secondary">Rechercher</Button>
      </form>

      {list.length ? (
        <div className="overflow-x-auto rounded-lg border border-zinc-200 bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
              <tr><th className="px-4 py-3 font-medium">Fournisseur</th><th className="px-4 py-3 font-medium">Famille</th><th className="px-4 py-3 font-medium">Risque</th><th className="px-4 py-3 font-medium">Veille</th></tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {list.map((s) => (
                <tr key={s.id} className="hover:bg-zinc-50">
                  <td className="px-4 py-3">
                    <Link href={`${P}/${s.id}`} className="font-medium text-brand-700 hover:underline">{s.name}</Link>
                    <p className="text-xs text-zinc-500">{[s.external_reference, s.siren ? `SIREN ${s.siren}` : null, s.country, s.aliases.length ? `${s.aliases.length} marque(s) ou filiale(s)` : null].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className="px-4 py-3">{s.purchase_category ?? "—"}</td>
                  <td className="px-4 py-3">{s.risk_level ? <Badge color={LEVEL_BADGE[s.risk_level].color}>{LEVEL_BADGE[s.risk_level].label} · {s.risk_score}</Badge> : <span className="text-xs text-ink-muted">{s.news_monitored ? "Aucune actualité" : "—"}</span>}</td>
                  <td className="px-4 py-3">
                    {isAdmin ? (
                      <form action={setNewsMonitoring.bind(null, s.id, !s.news_monitored, qs(page))}>
                        <Button type="submit" variant="secondary">{s.news_monitored ? "Désactiver" : "Activer"}</Button>
                      </form>
                    ) : s.news_monitored ? "Activée" : "Non activée"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title={total ? "Aucun fournisseur ne correspond" : "Aucun fournisseur dans votre référentiel"}>
          {total ? "Modifiez la recherche ou les filtres." : <>Importez votre fichier de fournisseurs depuis <Link href="/donnees" className="underline">Mes données d&apos;achats</Link>.</>}
        </EmptyState>
      )}
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pages">
          {page > 1 ? <Link href={qs(page - 1)} className="text-brand-700">← Précédents</Link> : <span />}
          <span className="text-ink-muted">Page {page} sur {pages} · {count} fournisseur(s)</span>
          {page < pages ? <Link href={qs(page + 1)} className="text-brand-700">Suivants →</Link> : <span />}
        </nav>
      )}
      <p className="mt-6 text-xs text-ink-muted">
        Titres et liens seulement : lisez l&apos;article d&apos;origine. Les analyses distinguent les faits publiés des hypothèses ; un impact est toujours potentiel.
        Analyse par règles, complétée par l&apos;IA lorsqu&apos;elle est activée : elle ne remplace pas votre appréciation.
      </p>
    </>
  );
}
