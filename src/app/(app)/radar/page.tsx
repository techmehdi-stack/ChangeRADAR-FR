import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { textsWithChanges } from "@/lib/radar/changes-fetch";
import { Badge, Button, ButtonLink, Card, EmptyState, Field, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { SECTORS, formatDate } from "@/lib/labels";
import { CATEGORY_LABEL, type EventCategory } from "@/lib/radar/types";
import { ImpactPair } from "@/components/impact-pair";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { recomputeAnalyses } from "@/app/actions/radar";
import { THEMES, THEME_IDS, isThemeId } from "@/lib/radar/themes";

export const metadata = { title: "Radar" };

const PAGE = 20;
const SOURCE_SHORT: Record<string, string> = { legifrance: "Journal officiel", kali: "Conventions collectives", bofip: "BOFiP", eurlex: "EUR-Lex", federal_register: "États-Unis" };
const LEVELS: Record<string, [number, number, string]> = { critique: [75, 100, "Critique"], eleve: [50, 74, "Élevé"], modere: [25, 49, "Modéré"], faible: [0, 24, "Faible"] };
/** Filtre « Impact pour vous » : niveaux retenus, rapprochement établi et analyse non écartée. */
const IMPACT_FILTER: Record<string, string[]> = { haut: ["critique", "eleve"], modere: ["critique", "eleve", "modere"], lie: ["critique", "eleve", "modere", "faible"] };
const safe = (q: string) => q.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);

export default async function RadarPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const f = {
    q: one(sp.q) ?? "", categorie: one(sp.categorie) ?? "", gravite: one(sp.gravite) ?? "", secteur: one(sp.secteur) ?? "",
    source: one(sp.source) ?? "", du: one(sp.du) ?? "", au: one(sp.au) ?? "", mes: one(sp.mes) === "1", page: Math.max(1, Number(one(sp.page)) || 1),
    theme: one(sp.theme) ?? "", impact: one(sp.impact) ?? "", tri: one(sp.tri) ?? "",
  };
  const { data: org } = await supabase.from("organizations").select("industry, watched_themes").single();
  const watched: string[] = org?.watched_themes ?? [];

  const EVENT_COLS = "id, title, category, source_id, published_at, effective_at, severity, confidence, sectors, countries, themes, classification_method, version, external_sources(name)";
  const sector = f.mes && org?.industry ? org.industry : f.secteur;
  // Mêmes filtres sur les textes, que la requête parte des textes (p = "") ou des analyses (p = "external_events.").
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filters = (q: any, p: string) => {
    if (f.theme === "mes" && watched.length) q = q.overlaps(`${p}themes`, watched);
    else if (isThemeId(f.theme)) q = q.contains(`${p}themes`, [f.theme]);
    if (f.q) q = q.ilike(`${p}title`, `%${safe(f.q)}%`);
    if (f.categorie in CATEGORY_LABEL) q = q.eq(`${p}category`, f.categorie);
    if (LEVELS[f.gravite]) q = q.gte(`${p}severity`, LEVELS[f.gravite][0]).lte(`${p}severity`, LEVELS[f.gravite][1]);
    if (SECTORS.includes(sector)) q = q.contains(`${p}sectors`, [sector]);
    if (["eurlex", "legifrance", "kali", "bofip", "federal_register"].includes(f.source)) q = q.eq(`${p}source_id`, f.source);
    if (/^\d{4}-\d{2}-\d{2}$/.test(f.du)) q = q.gte(`${p}published_at`, f.du);
    if (/^\d{4}-\d{2}-\d{2}$/.test(f.au)) q = q.lte(`${p}published_at`, f.au);
    return q;
  };
  const from = (f.page - 1) * PAGE;
  type Row = Record<string, unknown> & { id: string; severity: number; impact_analyses: Array<{ score: number | null; level: string | null; status: string; match_level: string }> };
  let events: Row[] = [];
  let count = 0;
  if (f.tri === "impact" || IMPACT_FILTER[f.impact]) {
    // Tri ou filtre sur l'impact pour l'entreprise : la requête part de ses analyses (RLS : uniquement les siennes).
    let q = supabase.from("impact_analyses").select(`score, level, status, match_level, external_events!inner(${EVENT_COLS})`, { count: "exact" });
    if (IMPACT_FILTER[f.impact]) q = q.in("level", IMPACT_FILTER[f.impact]).neq("match_level", "non_etablie").neq("status", "ecartee");
    q = filters(q, "external_events.");
    const r = await q.order("score", { ascending: false, nullsFirst: false }).range(from, from + PAGE - 1);
    events = (r.data ?? []).map((a) => ({ ...(a.external_events as unknown as Row), impact_analyses: [{ score: a.score, level: a.level, status: a.status, match_level: a.match_level }] }));
    count = r.count ?? 0;
  } else {
    const q = filters(supabase.from("external_events").select(`${EVENT_COLS}, impact_analyses(score, level, status, match_level)`, { count: "exact" }), "");
    const r = f.tri === "gravite"
      ? await q.order("severity", { ascending: false }).order("published_at", { ascending: false, nullsFirst: false }).range(from, from + PAGE - 1)
      : await q.order("published_at", { ascending: false, nullsFirst: false }).order("severity", { ascending: false }).range(from, from + PAGE - 1);
    events = (r.data ?? []) as Row[];
    count = r.count ?? 0;
  }
  const compared = await textsWithChanges(createAdminClient(), (events ?? []).map((e) => (e as unknown as { id: string }).id));
  const [{ data: sources }, { data: priorities }] = await Promise.all([
    supabase.from("external_sources").select("id, name, last_status, last_checked_at"),
    supabase
      .from("impact_analyses")
      .select("id, score, level, status, match_level, event_id, external_events!inner(title, published_at)")
      .neq("match_level", "non_etablie")
      .neq("status", "ecartee")
      .not("score", "is", null)
      .order("score", { ascending: false })
      .limit(5),
  ]);
  const total = count;

  const href = (patch: Record<string, string | number>) => {
    const p = new URLSearchParams(Object.entries({ ...f, mes: f.mes ? "1" : "", ...patch }).filter(([, v]) => v !== "").map(([k, v]) => [k, String(v)]));
    return `/radar?${p}`;
  };

  return (
    <>
      <PageHeader
        title="Radar d'intelligence externe"
        description="Publications officielles collectées automatiquement, classées et historisées. Chaque fiche renvoie au texte d'origine."
        actions={
          <>
            {profile.role === "admin" && <form action={recomputeAnalyses}><Button variant="secondary" type="submit">Recalculer mes analyses</Button></form>}
            <ButtonLink variant="secondary" href="/radar/sources">État des sources</ButtonLink>
          </>
        }
      />
      <Flash error={error} ok={ok} />

      <Card className="mb-6">
        <h2 className="font-semibold text-navy-900">Priorités pour votre entreprise</h2>
        <p className="mb-3 text-xs text-ink-muted">Événements rapprochés de vos données internes, classés par score d&apos;exposition (hors analyses écartées).</p>
        {priorities?.length ? (
          <ol className="divide-y divide-slate-100">
            {priorities.map((p) => {
              const ev = p.external_events as unknown as { title: string; published_at: string | null };
              return (
                <li key={p.id}>
                  <Link href={`/radar/${p.event_id}`} className="flex items-center gap-3 py-2.5 hover:bg-slate-50">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white ${p.level === "critique" ? "bg-risk-500" : p.level === "eleve" ? "bg-vigilance-500" : p.level === "modere" ? "bg-brand-600" : "bg-slate-400"}`}>{p.score}</span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-1 text-sm font-medium text-navy-900">{ev.title}</span>
                      <span className="text-xs text-ink-muted">Correspondance {p.match_level} · {p.status === "confirmee" ? "confirmée" : "à valider"} · {formatDate(ev.published_at, false)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className="text-sm text-ink-muted">
            Aucun événement rapproché de vos données pour l&apos;instant. Complétez votre <Link href="/parametres#profil" className="text-brand-600 underline">profil de veille</Link> ou <Link href="/donnees/importer" className="text-brand-600 underline">importez fournisseurs, articles et sites</Link> pour mesurer votre exposition.
          </p>
        )}
      </Card>

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Thèmes de veille">
        {[["", "Tous les textes"], ["mes", "Mes thèmes"], ...THEME_IDS.map((t) => [t, THEMES[t].label])].map(([k, label]) => (
          <Link key={k} href={href({ theme: k, page: 1 })} aria-current={f.theme === k ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${f.theme === k ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"} ${k && k !== "mes" && !watched.includes(k) ? "opacity-60" : ""}`}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        {(sources ?? []).map((s) => (
          <span key={s.id} className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1">
            <span className={`h-2 w-2 rounded-full ${s.last_status === "ok" ? "bg-positive-500" : s.last_status === "error" ? "bg-risk-500" : "bg-slate-300"}`} aria-hidden="true" />
            {SOURCE_SHORT[s.id] ?? s.name.split(" — ")[0]} · {s.last_status === "ok" ? `à jour (${formatDate(s.last_checked_at)})` : s.last_status === "error" ? "en erreur" : "non connectée"}
          </span>
        ))}
      </div>

      <AutoSubmitForm className="mb-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        {f.theme && <input type="hidden" name="theme" value={f.theme} />}
        <Field label="Recherche"><Input name="q" defaultValue={f.q} placeholder="Titre…" /></Field>
        <Field label="Impact pour vous">
          <Select name="impact" defaultValue={f.impact}>
            <option value="">Tous les textes</option>
            <option value="haut">Critique ou élevé</option>
            <option value="modere">Modéré et plus</option>
            <option value="lie">Tout texte lié à mon entreprise</option>
          </Select>
        </Field>
        <Field label="Trier par">
          <Select name="tri" defaultValue={f.tri}>
            <option value="">Plus récents</option>
            <option value="impact">Impact pour vous</option>
            <option value="gravite">Gravité du texte</option>
          </Select>
        </Field>
        <Field label="Catégorie">
          <Select name="categorie" defaultValue={f.categorie}><option value="">Toutes</option>{Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        </Field>
        <Field label="Gravité du texte">
          <Select name="gravite" defaultValue={f.gravite}><option value="">Toutes</option>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v[2]} ({v[0]}–{v[1]})</option>)}</Select>
        </Field>
        <Field label="Secteur">
          <Select name="secteur" defaultValue={f.secteur}><option value="">Tous</option>{SECTORS.map((s) => <option key={s}>{s}</option>)}</Select>
        </Field>
        <Field label="Source">
          <Select name="source" defaultValue={f.source}><option value="">Toutes</option><option value="eurlex">EUR-Lex</option><option value="legifrance">Légifrance — Journal officiel</option><option value="kali">Conventions collectives</option><option value="bofip">BOFiP — doctrine fiscale</option><option value="federal_register">États-Unis — mesures commerciales</option></Select>
        </Field>
        <Field label="Publié du"><Input type="date" name="du" defaultValue={f.du} /></Field>
        <Field label="au"><Input type="date" name="au" defaultValue={f.au} /></Field>
        <div className="flex flex-wrap items-end gap-3">
          {org?.industry && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="mes" value="1" defaultChecked={f.mes} /> Mon secteur</label>}
          <Button type="submit">Filtrer</Button>
          <Link href="/radar" className="text-sm text-ink-muted underline">Réinitialiser</Link>
        </div>
      </AutoSubmitForm>

      <p className="mb-3 text-xs text-ink-muted">
        <strong className="font-semibold text-slate-700">Gravité du texte</strong> : importance du texte en général (nature de l&apos;acte, délai, formulation), identique pour tous.{" "}
        <strong className="font-semibold text-slate-700">Impact pour vous</strong> : ce qu&apos;il change pour votre entreprise, d&apos;après votre profil et vos données. Un texte grave peut n&apos;avoir aucun impact pour vous.
      </p>
      <p className="mb-3 text-sm text-ink-muted">{total} événement{total > 1 ? "s" : ""}{f.theme === "mes" ? " · mes thèmes" : isThemeId(f.theme) ? ` · ${THEMES[f.theme].label}` : ""}{f.mes && org?.industry ? ` · secteur ${org.industry}` : ""}</p>

      {events?.length ? (
        <ul className="space-y-3">
          {(events as unknown as Array<{ id: string; title: string; category: string; source_id: string; published_at: string | null; effective_at: string | null; severity: number; confidence: number; sectors: string[]; themes: string[] | null; classification_method: string; version: number; external_sources: unknown; impact_analyses: Row["impact_analyses"] }>).map((e) => {
            const src = (e.external_sources as { name: string } | null)?.name.split(" — ")[0];
            const an = e.impact_analyses?.[0];
            return (
              <li key={e.id}>
                <Link href={`/radar/${e.id}`} className="block">
                  <Card className="transition-shadow hover:shadow-[0_8px_30px_rgba(16,24,40,0.10)]">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                          <Badge color="blue">{CATEGORY_LABEL[e.category as EventCategory]}</Badge>
                          <span>{src}</span>
                          <span>· publié le {formatDate(e.published_at, false)}</span>
                          {e.effective_at && <span>· effet le {formatDate(e.effective_at, false)}</span>}
                          {compared.has(e.id) && <Badge color="green">Avant / après disponible</Badge>}
                          {e.version > 1 && <Badge color="amber">Modifié (v{e.version})</Badge>}
                        </div>
                        <p className="mt-2 font-medium leading-snug text-navy-900">{e.title}</p>
                        {(e.sectors.length > 0 || (e.themes ?? []).length > 0) && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {(e.themes ?? []).filter(isThemeId).map((t: string) => <span key={t} className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">{THEMES[t as keyof typeof THEMES].short}</span>)}
                            {e.sectors.map((s: string) => <span key={s} className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-700">{s}</span>)}
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
                        <ImpactPair severity={e.severity} analysis={an} />
                        <span className="text-[11px] text-ink-muted">Confiance {e.confidence} % · {e.classification_method === "ia" ? "IA" : "règles"}</span>
                      </div>
                    </div>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Aucun événement pour ces critères">
          {profile.role === "admin" ? <Link href="/radar/sources" className="text-brand-600 underline">Lancer une collecte</Link> : "La collecte s'exécute automatiquement plusieurs fois par jour."}
        </EmptyState>
      )}

      {total > PAGE && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
          {f.page > 1 ? <Link className="text-brand-600" href={href({ page: f.page - 1 })}>← Précédent</Link> : <span />}
          <span className="text-ink-muted">Page {f.page} / {Math.ceil(total / PAGE)}</span>
          {from + PAGE < total ? <Link className="text-brand-600" href={href({ page: f.page + 1 })}>Suivant →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
