import Link from "next/link";
import { notFound } from "next/navigation";
import { setNewsMonitoring, setSupplierNewsStatus, updateSupplierNames } from "@/app/actions/supplier-intel";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { CRITICALITY, formatDate, formatEuros } from "@/lib/labels";
import { DOMAIN_LABEL, IMPACT_LABEL, LEVEL_BADGE, NEWS_STATUS, POLARITY_BADGE, SIGNAL_LABEL } from "@/lib/supplier-intel/labels";
import type { Level } from "@/lib/supplier-intel/score";
import type { Impacts } from "@/lib/supplier-intel/analyze";
import type { AiEvent } from "@/lib/supplier-intel/ai";

export const metadata = { title: "Veille fournisseur" };
// Première recherche d'actualité lancée après la réponse (activation de la veille) : jusqu'à 2 minutes.
export const maxDuration = 120;

type News = {
  id: string; level: Level; score: number; importance: number; importance_level: Level; event_domain: string; polarity: string; signal: string; confidence: number;
  event_type: string; match_status: "confirme" | "a_verifier"; matched_name: string; facts: string[]; hypotheses: string[]; impacts: Impacts; recommendation: string | null;
  context: string | null; ai_analysis: AiEvent | null; ai_model: string | null; analysis_method: "regles" | "ia"; user_status: keyof typeof NEWS_STATUS; created_at: string;
  score_detail: { importance?: Record<string, number>; impact?: Record<string, number>; motifs_exposition?: string[] };
  news_articles: { title: string; url: string; source_name: string; published_at: string };
};

const PERIODS = [["30", "30 jours"], ["90", "3 mois"], ["180", "6 mois"]] as const;
const STRAT = { strategique: "Stratégique", important: "Important", standard: "Standard" } as Record<string, string>;
const monthOf = (d: string) => new Date(d).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "Europe/Paris" });

function Detail({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{title}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4">{items.map((x) => <li key={x}>{x}</li>)}</ul>
    </div>
  );
}

export default async function SupplierWatchDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const page = `/fournisseurs/veille/${id}`;
  const f = {
    periode: PERIODS.some(([k]) => k === one(sp.periode)) ? (one(sp.periode) as string) : "90",
    domaine: one(sp.domaine) ?? "",
    importance: one(sp.importance) ?? "",
    sens: one(sp.sens) ?? "",
    impact: one(sp.impact) ?? "",
    source: (one(sp.source) ?? "").slice(0, 80),
    ecartees: one(sp.ecartees) === "1",
  };

  const { data: s } = await supabase.from("suppliers").select("id, name, external_reference, siren, country, sector, purchase_category, criticality, strategic_status, annual_purchase_amount, lead_time_days, aliases, keywords, group_name, website, news_monitored, monitored, risk_score, risk_level, risk_updated_at").eq("id", id).maybeSingle();
  if (!s) notFound();
  let q = supabase.from("supplier_news")
    .select("id, level, score, importance, importance_level, event_domain, polarity, signal, confidence, event_type, match_status, matched_name, facts, hypotheses, impacts, recommendation, context, ai_analysis, ai_model, analysis_method, user_status, created_at, score_detail, news_articles(title, url, source_name, published_at)")
    .eq("supplier_id", id).order("created_at", { ascending: false }).limit(300);
  if (!f.ecartees) q = q.neq("user_status", "ecarte");
  if (f.domaine) q = q.eq("event_domain", f.domaine);
  if (f.importance) q = q.eq("importance_level", f.importance);
  if (f.sens) q = q.eq("polarity", f.sens);
  if (f.impact) q = q.eq("level", f.impact);
  const { data } = await q;
  const since = Date.now() - Number(f.periode) * 86_400_000;
  const all = ((data ?? []) as unknown as News[]).filter((n) => n.news_articles && new Date(n.news_articles.published_at).getTime() >= since);
  const sources = [...new Set(all.map((n) => n.news_articles.source_name))].sort();
  const news = all.filter((n) => !f.source || n.news_articles.source_name === f.source).sort((a, b) => b.news_articles.published_at.localeCompare(a.news_articles.published_at));
  const months = [...new Set(news.map((n) => monthOf(n.news_articles.published_at)))];
  const risk = s.risk_level ? LEVEL_BADGE[s.risk_level as Level] : null;
  const counts = { positif: 0, neutre: 0, negatif: 0, incertain: 0 } as Record<string, number>;
  news.forEach((n) => (counts[n.polarity] = (counts[n.polarity] ?? 0) + 1));

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/fournisseurs/veille">← Actualité des fournisseurs</Link></p>
      <PageHeader
        title={s.name}
        description={[s.external_reference, s.siren ? `SIREN ${s.siren}` : null, s.purchase_category, s.country].filter(Boolean).join(" · ")}
        actions={isAdmin && (
          <form action={setNewsMonitoring.bind(null, id, !s.news_monitored, page)}><Button type="submit" variant={s.news_monitored ? "secondary" : "primary"}>{s.news_monitored ? "Désactiver la veille" : "Activer la veille"}</Button></form>
        )}
      />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-semibold text-navy-900">Risque fournisseur</h2>
              {risk ? <Badge color={risk.color}>{risk.label} · {s.risk_score}/100</Badge> : <span className="text-sm text-ink-muted">{s.news_monitored ? "Aucun événement défavorable sur 60 jours" : "Veille non activée"}</span>}
              <span className="text-xs text-ink-muted">Sur la période : {counts.positif} positif(s), {counts.neutre} neutre(s), {counts.negatif} négatif(s), {counts.incertain} incertain(s)</span>
            </div>
            <p className="mt-1 text-xs text-ink-muted">Impact potentiel le plus élevé des événements défavorables ou incertains des 60 derniers jours. Les événements positifs et neutres sont présentés mais ne comptent pas dans le risque. {s.monitored && <Link className="underline" href={`/fournisseurs/${id}`}>Vigilance légale et financière (BODACC)</Link>}</p>
          </Card>

          <form method="get" className="grid gap-2 rounded-lg border border-zinc-200 bg-white p-3 sm:grid-cols-3" aria-label="Filtres de la chronologie">
            <Select name="periode" defaultValue={f.periode} aria-label="Période">{PERIODS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Select name="domaine" defaultValue={f.domaine} aria-label="Type d'événement"><option value="">Tous les domaines</option>{Object.entries(DOMAIN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Select name="importance" defaultValue={f.importance} aria-label="Importance"><option value="">Importance : toutes</option>{Object.entries(LEVEL_BADGE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
            <Select name="sens" defaultValue={f.sens} aria-label="Positif, neutre ou négatif"><option value="">Sens : tous</option>{Object.entries(POLARITY_BADGE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
            <Select name="impact" defaultValue={f.impact} aria-label="Impact potentiel"><option value="">Impact : tous</option>{Object.entries(LEVEL_BADGE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
            <Select name="source" defaultValue={f.source} aria-label="Source"><option value="">Toutes les sources</option>{sources.map((x) => <option key={x} value={x}>{x}</option>)}</Select>
            <div className="flex items-center justify-between gap-2 sm:col-span-3">
              <label className="flex items-center gap-1.5 text-sm text-zinc-700"><input type="checkbox" name="ecartees" value="1" defaultChecked={f.ecartees} /> Afficher les événements écartés</label>
              <Button type="submit" variant="secondary">Filtrer</Button>
            </div>
          </form>

          {news.length ? months.map((m) => (
            <section key={m} aria-label={m}>
              <h3 className="mb-2 mt-4 text-sm font-semibold capitalize text-ink-muted">{m}</h3>
              <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
                {news.filter((n) => monthOf(n.news_articles.published_at) === m).map((n) => {
                  const a = n.news_articles;
                  const pol = POLARITY_BADGE[n.polarity] ?? POLARITY_BADGE.neutre;
                  const ai = n.ai_analysis;
                  return (
                    <li key={n.id}>
                      <Card className={n.user_status === "ecarte" ? "opacity-60" : ""}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-ink-muted">{formatDate(a.published_at, false)}</span>
                          <Badge color={pol.color}>{pol.label}</Badge>
                          <Badge>{DOMAIN_LABEL[n.event_domain] ?? n.event_domain}</Badge>
                          <Badge color={LEVEL_BADGE[n.importance_level].color}>Importance {LEVEL_BADGE[n.importance_level].label.toLowerCase()} · {n.importance}</Badge>
                          <Badge color={LEVEL_BADGE[n.level].color}>Impact pour vous {LEVEL_BADGE[n.level].label.toLowerCase()} · {n.score}</Badge>
                          {n.match_status === "a_verifier" && <Badge color="amber">Rapprochement à vérifier</Badge>}
                        </div>
                        <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 block font-medium text-navy-900 underline decoration-slate-300 hover:text-brand-700">{a.title}</a>
                        <p className="text-xs text-ink-muted">{a.source_name} · lire l&apos;article d&apos;origine · {SIGNAL_LABEL[n.signal] ?? n.signal} · confiance {n.confidence} % · {NEWS_STATUS[n.user_status]}</p>

                        <details className="mt-2 text-sm" open={n.importance_level === "eleve" || n.importance_level === "critique" || n.level === "eleve" || n.level === "critique"}>
                          <summary className="cursor-pointer text-sm font-medium text-brand-700">{n.analysis_method === "ia" ? "Analyse IA" : "Analyse automatique par règles"}</summary>
                          <div className="mt-2 space-y-3 text-slate-700">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-positive-700">Description factuelle (source)</p>
                                <ul className="mt-1 list-disc space-y-0.5 pl-4">{(ai ? [ai.evenement, ...n.facts] : n.facts).map((x) => <li key={x}>{x}</li>)}</ul>
                              </div>
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-vigilance-700">Impacts potentiels (non vérifiés)</p>
                                <ul className="mt-1 list-disc space-y-0.5 pl-4">{n.hypotheses.map((h) => <li key={h}>{h}</li>)}</ul>
                              </div>
                            </div>
                            {ai && (
                              <div className="grid gap-3 sm:grid-cols-2">
                                {n.context && <div className="sm:col-span-2"><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Contexte</p><p className="mt-1">{n.context}</p></div>}
                                <Detail title="Impacts directs possibles" items={ai.impacts_directs} />
                                <Detail title="Impacts indirects possibles" items={ai.impacts_indirects} />
                                <Detail title="Conséquences possibles pour l'activité" items={ai.consequences_activite} />
                                <Detail title="Pour les achats et la supply chain" items={ai.consequences_achats_supply_chain} />
                                <Detail title="Incertitudes" items={ai.incertitudes} />
                                <div><p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Fiabilité de l&apos;information</p><p className="mt-1">{ai.fiabilite} : {ai.fiabilite_justification}</p></div>
                              </div>
                            )}
                            <div className="rounded-lg bg-slate-50 p-3">
                              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Impact potentiel par domaine</p>
                              <ul className="mt-1 grid gap-1 sm:grid-cols-3">
                                {(["achats", "production", "approvisionnement"] as const).map((k) => (
                                  <li key={k}><span className="font-medium capitalize">{k}</span> : {IMPACT_LABEL[n.impacts[k].niveau]}</li>
                                ))}
                              </ul>
                              {n.recommendation && <p className="mt-2"><span className="font-medium">Action suggérée : </span>{n.recommendation}</p>}
                              <p className="mt-2 text-xs text-ink-muted">
                                Importance (indépendante de votre entreprise) : {Object.entries(n.score_detail.importance ?? {}).map(([k, v]) => `${k} ${v}`).join(" · ")}.
                                {" "}Impact pour vous : importance × {Object.entries(n.score_detail.impact ?? {}).map(([k, v]) => `${k} ${v}`).join(" × ")}.
                                {n.score_detail.motifs_exposition?.length ? ` Exposition : ${n.score_detail.motifs_exposition.join(", ")}.` : ""}
                                {n.ai_model ? ` Modèle : ${n.ai_model}.` : ""}
                              </p>
                            </div>
                          </div>
                        </details>
                        <form action={setSupplierNewsStatus.bind(null, id, n.id)} className="mt-3 flex flex-wrap gap-2">
                          {n.user_status !== "confirme" && <Button type="submit" name="status" value="confirme" variant="secondary">Confirmer</Button>}
                          {n.user_status !== "ecarte" ? <Button type="submit" name="status" value="ecarte" variant="secondary">Écarter (sans rapport)</Button> : <Button type="submit" name="status" value="nouveau" variant="secondary">Rétablir</Button>}
                        </form>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </section>
          )) : (
            <Card><p className="text-sm text-ink-muted">{s.news_monitored ? "Aucun événement pour ces filtres. Après l'activation, la première recherche prend une à deux minutes ; ensuite, la veille cherche chaque matin. L'offre d'actualité actuelle ne remonte que les articles des derniers jours : la chronologie s'enrichit au fil du temps." : "Activez la veille pour retrouver ici la chronologie des événements de ce fournisseur."}</p></Card>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="font-semibold text-navy-900">Exposition</h2>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Criticité</dt><dd>{CRITICALITY[s.criticality as keyof typeof CRITICALITY]}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Statut</dt><dd>{STRAT[s.strategic_status] ?? s.strategic_status}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Achats annuels</dt><dd>{s.annual_purchase_amount != null ? formatEuros(Number(s.annual_purchase_amount)) : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Délai</dt><dd>{s.lead_time_days != null ? `${s.lead_time_days} jours` : "—"}</dd></div>
            </dl>
          </Card>
          <Card>
            <h2 className="font-semibold text-navy-900">Noms recherchés</h2>
            <p className="text-xs text-ink-muted">La raison sociale est toujours recherchée. Ajoutez marques, filiales et groupe ; les mots-clés servent à lever les homonymies (un nom courant n&apos;est retenu qu&apos;avec l&apos;un d&apos;eux dans le titre).</p>
            {isAdmin ? (
              <form action={updateSupplierNames.bind(null, id)} className="mt-3 space-y-3">
                <Field label="Marques et filiales" hint="Une par ligne ou séparées par « ; »"><Textarea name="aliases" rows={3} defaultValue={(s.aliases as string[]).join("; ")} maxLength={2000} /></Field>
                <Field label="Groupe"><Input name="group_name" defaultValue={s.group_name ?? ""} maxLength={200} /></Field>
                <Field label="Mots-clés de contexte" hint="Produits, métiers, villes des usines…"><Textarea name="keywords" rows={2} defaultValue={(s.keywords as string[]).join("; ")} maxLength={2000} /></Field>
                <Field label="Site web"><Input name="website" defaultValue={s.website ?? ""} maxLength={200} /></Field>
                <Button type="submit" variant="secondary">Enregistrer</Button>
              </form>
            ) : (
              <p className="mt-2 text-sm">{[...(s.aliases as string[]), s.group_name].filter(Boolean).join(", ") || "—"}</p>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
