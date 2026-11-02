import Link from "next/link";
import { notFound } from "next/navigation";
import { setNewsMonitoring, setSupplierNewsStatus, updateSupplierNames } from "@/app/actions/supplier-intel";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { CRITICALITY, formatDate, formatEuros } from "@/lib/labels";
import { CATEGORY_LABEL, IMPACT_LABEL, LEVEL_BADGE, NEWS_STATUS } from "@/lib/supplier-intel/labels";
import type { Level } from "@/lib/supplier-intel/score";
import type { RiskCategory } from "@/lib/supplier-intel/rules";
import type { Impacts } from "@/lib/supplier-intel/analyze";

export const metadata = { title: "Veille fournisseur" };

type News = {
  id: string; level: Level; score: number; risk_category: RiskCategory; event_type: string; match_status: "confirme" | "a_verifier"; matched_name: string;
  facts: string[]; hypotheses: string[]; impacts: Impacts; recommendation: string | null; user_status: keyof typeof NEWS_STATUS; created_at: string;
  score_detail: Record<string, unknown>; news_articles: { title: string; url: string; source_name: string; published_at: string };
};

export default async function SupplierWatchDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const showDiscarded = one(sp.ecartees) === "1";
  const page = `/fournisseurs/veille/${id}`;

  const { data: s } = await supabase.from("suppliers").select("id, name, external_reference, siren, country, sector, purchase_category, criticality, strategic_status, annual_purchase_amount, lead_time_days, aliases, keywords, group_name, website, news_monitored, monitored, risk_score, risk_level, risk_updated_at").eq("id", id).maybeSingle();
  if (!s) notFound();
  let q = supabase.from("supplier_news").select("id, level, score, risk_category, event_type, match_status, matched_name, facts, hypotheses, impacts, recommendation, user_status, created_at, score_detail, news_articles(title, url, source_name, published_at)").eq("supplier_id", id).order("created_at", { ascending: false }).limit(100);
  if (!showDiscarded) q = q.neq("user_status", "ecarte");
  const { data } = await q;
  const news = (data ?? []) as unknown as News[];
  const risk = s.risk_level ? LEVEL_BADGE[s.risk_level as Level] : null;

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/fournisseurs/veille">← Veille fournisseurs</Link></p>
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
              <h2 className="font-semibold text-navy-900">Risque actualité</h2>
              {risk ? <Badge color={risk.color}>{risk.label} · {s.risk_score}/100</Badge> : <span className="text-sm text-ink-muted">{s.news_monitored ? "Aucune actualité rapprochée sur 60 jours" : "Veille non activée"}</span>}
            </div>
            <p className="mt-1 text-xs text-ink-muted">Score le plus élevé des actualités des 60 derniers jours non écartées{ s.risk_updated_at ? ` · calculé le ${formatDate(s.risk_updated_at)}` : ""}. {s.monitored && <Link className="underline" href={`/fournisseurs/${id}`}>Voir aussi la vigilance légale et financière (BODACC)</Link>}</p>
          </Card>

          {news.length ? news.map((n) => {
            const lv = LEVEL_BADGE[n.level];
            const a = n.news_articles;
            return (
              <Card key={n.id} className={n.user_status === "ecarte" ? "opacity-60" : ""}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge color={lv.color}>{lv.label} · {n.score}</Badge>
                  <Badge>{CATEGORY_LABEL[n.risk_category]}</Badge>
                  {n.match_status === "a_verifier" && <Badge color="amber">Rapprochement à vérifier</Badge>}
                  <span className="text-xs text-ink-muted">{NEWS_STATUS[n.user_status]}</span>
                </div>
                <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 block font-medium text-navy-900 underline decoration-slate-300 hover:text-brand-700">{a.title}</a>
                <p className="text-xs text-ink-muted">{a.source_name} · {formatDate(a.published_at, false)} · titre et lien seulement : lisez l&apos;article d&apos;origine</p>

                <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-positive-700">Faits (source)</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">{n.facts.map((f) => <li key={f}>{f}</li>)}</ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-vigilance-700">Hypothèses (non vérifiées)</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-700">{n.hypotheses.map((h) => <li key={h}>{h}</li>)}</ul>
                  </div>
                </div>
                <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Impact potentiel</p>
                  <ul className="mt-1 grid gap-1 sm:grid-cols-3">
                    {(["achats", "production", "approvisionnement"] as const).map((k) => (
                      <li key={k}><span className="font-medium capitalize">{k}</span> : {IMPACT_LABEL[n.impacts[k].niveau]}<span className="block text-xs text-ink-muted">{n.impacts[k].texte}</span></li>
                    ))}
                  </ul>
                  {n.recommendation && <p className="mt-2"><span className="font-medium">Action suggérée : </span>{n.recommendation}</p>}
                  <details className="mt-2 text-xs text-ink-muted">
                    <summary className="cursor-pointer">Détail du score</summary>
                    <p className="mt-1">Gravité {String(n.score_detail.gravite)} / 35 · fiabilité de la source {String(n.score_detail.fiabilite)} / 15 · pertinence du rapprochement {String(n.score_detail.pertinence)} / 20 · probabilité d&apos;impact {String(n.score_detail.probabilite)} / 20 · fraîcheur {String(n.score_detail.fraicheur)} / 10, pondéré par la gravité (× {String(n.score_detail.ponderation_gravite)}).</p>
                    {Array.isArray(n.score_detail.motifs_exposition) && <p>Exposition : {(n.score_detail.motifs_exposition as string[]).join(", ")}.</p>}
                  </details>
                </div>
                <form action={setSupplierNewsStatus.bind(null, id, n.id)} className="mt-3 flex flex-wrap gap-2">
                  {n.user_status !== "confirme" && <Button type="submit" name="status" value="confirme" variant="secondary">Confirmer</Button>}
                  {n.user_status !== "ecarte" ? <Button type="submit" name="status" value="ecarte" variant="secondary">Écarter (sans rapport)</Button> : <Button type="submit" name="status" value="nouveau" variant="secondary">Rétablir</Button>}
                </form>
              </Card>
            );
          }) : (
            <Card><p className="text-sm text-ink-muted">{s.news_monitored ? "Aucune actualité rapprochée pour le moment. La veille vérifie chaque jour les nouveaux articles." : "Activez la veille pour retrouver ici les actualités de ce fournisseur."}</p></Card>
          )}
          <p className="text-xs"><Link className="text-brand-700 underline" href={showDiscarded ? page : `${page}?ecartees=1`}>{showDiscarded ? "Masquer les actualités écartées" : "Afficher aussi les actualités écartées"}</Link></p>
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="font-semibold text-navy-900">Exposition</h2>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Criticité</dt><dd>{CRITICALITY[s.criticality as keyof typeof CRITICALITY]}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Statut</dt><dd>{({ strategique: "Stratégique", important: "Important", standard: "Standard" } as Record<string, string>)[s.strategic_status] ?? s.strategic_status}</dd></div>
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
