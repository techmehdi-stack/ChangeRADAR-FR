import Link from "next/link";
import { notFound } from "next/navigation";
import { setSignalStatus, updateWatchedNames } from "@/app/actions/watch";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { EFFECTIF, formatDate } from "@/lib/labels";
import { latestAccounts } from "@/lib/suppliers/signals";
import { DOMAIN_LABEL, LEVEL_BADGE, POLARITY_BADGE } from "@/lib/supplier-intel/labels";
import { pageNumbers } from "@/lib/supplier-intel/story";
import { roleReading, watchStanding, type WatchRole } from "@/lib/watch/reading";
import type { WatchSnapshot } from "@/lib/watch/signals";

export const metadata = { title: "Fiche entreprise" };
// Recherche d'actualité lancée après la réponse lors d'un changement de noms : jusqu'à 2 minutes.
export const maxDuration = 120;

const PAGE_SIZE = 25;
const PERIODS = [["30", "30 jours"], ["90", "3 mois"], ["180", "6 mois"], ["365", "12 mois"]] as const;
const ROLES: Record<WatchRole, string> = { entreprise: "Votre entreprise", concurrent: "Concurrent", client: "Client", fournisseur: "Fournisseur", partenaire: "Partenaire" };
const SOURCE: Record<string, string> = { bodacc: "BODACC", boamp: "Marchés publics (BOAMP)", sirene: "Annuaire des entreprises", georisques: "Géorisques", presse: "Presse (non vérifiée)", radar: "Texte officiel" };
const SEV: Record<string, { label: string; color: "red" | "amber" | "gray" }> = { critique: { label: "Critique", color: "red" }, important: { label: "Important", color: "amber" }, info: { label: "Info", color: "gray" } };
const euros = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n / 1_000_000)} M€`;
const monthOf = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }) : "Sans date");

type Signal = { id: string; source: string; kind: string; severity: string; title: string; detail: string | null; event_date: string | null; url: string | null; event_domain: string | null; polarity: string | null; importance: number | null; match_status: string | null; user_status: "nouveau" | "confirme" | "ecarte" };

export default async function WatchedCompanySheet({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const f = {
    periode: PERIODS.some(([k]) => k === one(sp.periode)) ? (one(sp.periode) as string) : "180",
    domaine: one(sp.domaine) ?? "",
    sens: one(sp.sens) ?? "",
    lecture: one(sp.lecture) ?? "",
    source: one(sp.source) ?? "",
    ecartes: one(sp.ecartes) === "1",
  };
  const { data: c } = await supabase.from("watched_companies").select("id, siren, name, role, snapshot, last_checked_at, last_error, aliases, keywords, group_name").eq("id", id).maybeSingle();
  if (!c) notFound();
  const { data } = await supabase.from("company_signals")
    .select("id, source, kind, severity, title, detail, event_date, url, event_domain, polarity, importance, match_status, user_status")
    .eq("company_id", id).order("event_date", { ascending: false, nullsFirst: false }).limit(2000);

  const role = c.role as WatchRole;
  const all = (data ?? []) as Signal[];
  const kept = all.filter((s) => s.user_status !== "ecarte");
  const standing = watchStanding(role, kept);
  const since = new Date(Date.now() - Number(f.periode) * 86_400_000).toISOString().slice(0, 10);
  const inPeriod = (f.ecartes ? all : kept).filter((s) => (s.event_date ?? "") >= since);
  const sources = [...new Set(inPeriod.map((s) => s.source))].sort();
  const filtered = inPeriod.filter((s) => (!f.domaine || s.event_domain === f.domaine) && (!f.sens || s.polarity === f.sens) && (!f.source || s.source === f.source) && (!f.lecture || roleReading(role, s)?.tone === f.lecture));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(pages, Math.max(1, Number(one(sp.page)) || 1));
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const months = [...new Set(shown.map((s) => monthOf(s.event_date)))];

  const query = (page?: number) => {
    const q = new URLSearchParams(Object.entries({ periode: f.periode, domaine: f.domaine, sens: f.sens, lecture: f.lecture, source: f.source, ecartes: f.ecartes ? "1" : "" }).filter(([, v]) => v));
    if (page && page > 1) q.set("page", String(page));
    const s = q.toString();
    return s ? `?${s}` : "";
  };
  const snapshot = c.snapshot as WatchSnapshot | null;
  const snap = snapshot?.company;
  const acc = latestAccounts(snap?.finances);
  const level = standing.level ? LEVEL_BADGE[standing.level] : null;
  const canRead = role !== "entreprise";

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/concurrents">← Concurrents et clients</Link></p>
      <PageHeader title={c.name} description={[ROLES[role], `SIREN ${c.siren}`, snap?.siege.commune, snap?.etat === "C" ? "cessée" : null].filter(Boolean).join(" · ")} />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Card>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-semibold text-navy-900">Bilan sur 60 jours</h2>
              {canRead && (level ? <Badge color={level.color}>Risque {level.label.toLowerCase()}</Badge> : <Badge color="gray">Aucun risque relevé</Badge>)}
              {canRead && <span className="text-sm text-ink-muted">{standing.risks} risque{standing.risks > 1 ? "s" : ""} · {standing.opportunities} occasion{standing.opportunities > 1 ? "s" : ""}</span>}
              <span className="text-sm text-ink-muted">{standing.total} {standing.total > 1 ? "signaux" : "signal"} au total</span>
            </div>
            {canRead && <p className="mt-1 text-xs text-ink-muted">Chaque fait est relu selon le rôle de l&apos;entreprise : une difficulté chez un concurrent peut être une occasion, chez un client un risque. Ces lectures sont des pistes à vérifier, pas des constats.</p>}
          </Card>

          <form method="get" className="grid gap-2 rounded-lg border border-zinc-200 bg-white p-3 sm:grid-cols-3" aria-label="Filtres de la chronologie">
            <Select name="periode" defaultValue={f.periode} aria-label="Période">{PERIODS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Select name="domaine" defaultValue={f.domaine} aria-label="Type d'événement"><option value="">Tous les domaines</option>{Object.entries(DOMAIN_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            <Select name="sens" defaultValue={f.sens} aria-label="Positif, neutre ou négatif"><option value="">Sens : tous</option>{Object.entries(POLARITY_BADGE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
            {canRead && <Select name="lecture" defaultValue={f.lecture} aria-label="Risques ou occasions"><option value="">Risques et occasions</option><option value="risque">Risques seulement</option><option value="opportunite">Occasions seulement</option></Select>}
            <Select name="source" defaultValue={f.source} aria-label="Source"><option value="">Toutes les sources</option>{sources.map((x) => <option key={x} value={x}>{SOURCE[x] ?? x}</option>)}</Select>
            <div className="flex items-center justify-between gap-2 sm:col-span-3">
              <label className="flex items-center gap-1.5 text-sm text-zinc-700"><input type="checkbox" name="ecartes" value="1" defaultChecked={f.ecartes} /> Afficher les signaux écartés</label>
              <Button type="submit" variant="secondary">Filtrer</Button>
            </div>
          </form>

          <p className="text-sm text-ink-muted">{filtered.length} {filtered.length > 1 ? "signaux" : "signal"}{pages > 1 ? ` · page ${current} sur ${pages}` : ""}</p>
          {shown.length ? months.map((m) => (
            <section key={m} aria-label={m}>
              <h3 className="mb-2 mt-4 text-sm font-semibold capitalize text-ink-muted">{m}</h3>
              <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
                {shown.filter((s) => monthOf(s.event_date) === m).map((s) => {
                  const reading = roleReading(role, s);
                  const external = s.url?.startsWith("http");
                  return (
                    <li key={s.id}>
                      <Card className={s.user_status === "ecarte" ? "opacity-60" : ""}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-ink-muted">{s.event_date ? formatDate(s.event_date, false) : "Date inconnue"}</span>
                          {reading && <Badge color={reading.tone === "risque" ? "red" : "green"}>{reading.label}</Badge>}
                          {s.polarity && <Badge color={(POLARITY_BADGE[s.polarity] ?? POLARITY_BADGE.neutre).color}>{(POLARITY_BADGE[s.polarity] ?? POLARITY_BADGE.neutre).label}</Badge>}
                          {s.event_domain && <Badge>{DOMAIN_LABEL[s.event_domain] ?? s.event_domain}</Badge>}
                          {s.importance != null ? <Badge color={SEV[s.severity]?.color ?? "gray"}>Importance {s.importance}</Badge> : <Badge color={SEV[s.severity]?.color ?? "gray"}>{SEV[s.severity]?.label ?? s.severity}</Badge>}
                          {s.match_status === "a_verifier" && <Badge color="amber">Rapprochement à vérifier</Badge>}
                        </div>
                        {s.url ? <a href={s.url} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})} className="mt-2 block font-medium text-navy-900 underline decoration-slate-300 hover:text-brand-700">{s.title}</a> : <p className="mt-2 font-medium text-navy-900">{s.title}</p>}
                        {s.detail && <p className="text-sm text-slate-700">{s.detail}</p>}
                        <p className="text-xs text-ink-muted">{SOURCE[s.source] ?? s.source}</p>
                        {reading && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700"><span className="font-medium">Pour vous : </span>{reading.text}</p>}
                        <form action={setSignalStatus.bind(null, id, s.id)} className="mt-3 flex flex-wrap gap-2">
                          <input type="hidden" name="retour" value={query(current)} />
                          {s.user_status !== "confirme" && s.user_status !== "ecarte" && <Button type="submit" name="status" value="confirme" variant="secondary">👍 Pertinent</Button>}
                          {s.user_status !== "ecarte" ? <Button type="submit" name="status" value="ecarte" variant="secondary">👎 Pas pertinent</Button> : <Button type="submit" name="status" value="nouveau" variant="secondary">Rétablir</Button>}
                        </form>
                      </Card>
                    </li>
                  );
                })}
              </ol>
            </section>
          )) : <Card><p className="text-sm text-ink-muted">{c.last_checked_at ? "Aucun signal pour ces filtres." : "Première vérification en cours : les signaux arrivent d'ici une à deux minutes."}</p></Card>}

          {pages > 1 && (
            <nav aria-label="Pages" className="flex flex-wrap items-center gap-1">
              {pageNumbers(current, pages).map((n, i) => n === "…"
                ? <span key={`gap${i}`} className="px-2 text-ink-muted">…</span>
                : <Link key={n} href={`/concurrents/${id}${query(n)}`} aria-current={n === current ? "page" : undefined} className={`rounded-lg border px-3 py-1.5 text-sm ${n === current ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>{n}</Link>)}
            </nav>
          )}
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="font-semibold text-navy-900">Identité</h2>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Chiffre d&apos;affaires</dt><dd className="text-right">{acc?.ca != null ? `${euros(acc.ca)} (${acc.year})` : "non publié"}{acc?.caChange != null && <span className={acc.caChange < 0 ? "text-red-700" : "text-emerald-700"}>{` ${acc.caChange > 0 ? "+" : ""}${Math.round(acc.caChange * 100)} %`}</span>}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Résultat net</dt><dd className={acc?.resultat_net != null && acc.resultat_net < 0 ? "text-red-700" : ""}>{acc?.resultat_net != null ? euros(acc.resultat_net) : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Effectif</dt><dd className="text-right">{snap?.tranche_effectif ? (EFFECTIF[snap.tranche_effectif] ?? snap.tranche_effectif) : "—"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-ink-muted">Installations classées</dt><dd>{snapshot?.icpe_sites.length ?? 0}</dd></div>
            </dl>
            {c.last_error && <p className="mt-2 text-xs text-risk-700">Dernière vérification en erreur : {c.last_error}</p>}
            <p className="mt-2 text-[11px] text-ink-muted">{c.last_checked_at ? `Vérifié le ${formatDate(c.last_checked_at)} · ` : ""}<a className="underline" href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${c.siren}`} target="_blank" rel="noopener noreferrer">fiche officielle</a></p>
          </Card>
          <Card>
            <h2 className="font-semibold text-navy-900">Noms recherchés</h2>
            <p className="text-xs text-ink-muted">La raison sociale est toujours recherchée. Ajoutez marques, filiales et groupe ; les mots-clés servent à lever les homonymies (un nom courant n&apos;est retenu qu&apos;avec l&apos;un d&apos;eux dans le titre).</p>
            {isAdmin ? (
              <form action={updateWatchedNames.bind(null, id)} className="mt-3 space-y-3">
                <Field label="Marques et filiales" hint="Une par ligne ou séparées par « ; »"><Textarea name="aliases" rows={3} defaultValue={(c.aliases as string[]).join("; ")} maxLength={2000} /></Field>
                <Field label="Groupe"><Input name="group_name" defaultValue={c.group_name ?? ""} maxLength={200} /></Field>
                <Field label="Mots-clés de contexte" hint="Produits, métiers, villes des usines…"><Textarea name="keywords" rows={2} defaultValue={(c.keywords as string[]).join("; ")} maxLength={2000} /></Field>
                <Button type="submit" variant="secondary">Enregistrer</Button>
              </form>
            ) : <p className="mt-2 text-sm">{[...(c.aliases as string[]), c.group_name].filter(Boolean).join(", ") || "—"}</p>}
          </Card>
        </div>
      </div>
    </>
  );
}
