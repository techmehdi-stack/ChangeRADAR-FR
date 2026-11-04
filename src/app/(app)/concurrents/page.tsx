import Link from "next/link";
import { addWatchedCompany, removeWatchedCompany, setWatchedRole } from "@/app/actions/watch";
import { Badge, Button, Card, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { EFFECTIF, formatDate } from "@/lib/labels";
import { latestAccounts } from "@/lib/suppliers/signals";
import { DOMAIN_LABEL, POLARITY_BADGE } from "@/lib/supplier-intel/labels";
import { roleReading } from "@/lib/watch/reading";
import { searchCandidates, type CompanyCandidate } from "@/lib/company/auto-profile";
import type { WatchSnapshot } from "@/lib/watch/signals";

export const metadata = { title: "Concurrents et clients" };
// Recherche d'actualité lancée après la réponse lors d'un ajout : jusqu'à 2 minutes.
export const maxDuration = 120;

const ROLES = { entreprise: "Votre entreprise", concurrent: "Concurrent", client: "Client", fournisseur: "Fournisseur", partenaire: "Partenaire" } as const;
type Role = keyof typeof ROLES;
const SOURCE: Record<string, string> = { bodacc: "BODACC", sirene: "Annuaire des entreprises", georisques: "Géorisques", presse: "Presse (non vérifiée)", radar: "Texte officiel", boamp: "BOAMP (marchés publics)" };
const SEV: Record<string, { label: string; color: "red" | "amber" | "gray" }> = { critique: { label: "Critique", color: "red" }, important: { label: "Important", color: "amber" }, info: { label: "Info", color: "gray" } };
const euros = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(n / 1_000_000)} M€`;

type Signal = { id: string; company_id: string; source: string; kind: string; severity: string; title: string; detail: string | null; event_date: string | null; url: string | null; event_domain: string | null; polarity: string | null; importance: number | null };
type Company = { id: string; siren: string; name: string; role: Role; snapshot: WatchSnapshot | null; last_checked_at: string | null; last_error: string | null };

function SignalRow({ s, company, role }: { s: Signal; company?: Company; role: Role }) {
  const external = s.url?.startsWith("http");
  const reading = roleReading(role, s);
  return (
    <li className="flex gap-3 py-2.5 text-sm">
      {s.polarity ? (
        <span className="flex shrink-0 flex-col gap-1">
          <Badge color={(POLARITY_BADGE[s.polarity] ?? POLARITY_BADGE.neutre).color}>{(POLARITY_BADGE[s.polarity] ?? POLARITY_BADGE.neutre).label}</Badge>
          {s.importance != null && <Badge color={SEV[s.severity]?.color ?? "gray"}>Importance {s.importance}</Badge>}
        </span>
      ) : <Badge color={SEV[s.severity]?.color ?? "gray"}>{SEV[s.severity]?.label ?? s.severity}</Badge>}
      <span className="min-w-0 flex-1">
        {company && <Link href={`/concurrents/${company.id}`} className="mr-1 font-semibold text-navy-900 hover:text-brand-700">{company.name}</Link>}
        {s.url ? <a href={s.url} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})} className="text-slate-800 underline decoration-slate-300 hover:text-brand-700">{s.title}</a> : <span className="text-slate-800">{s.title}</span>}
        {s.detail && <span className="block text-xs text-ink-muted">{s.detail}</span>}
        {reading && <span className={`block text-xs font-medium ${reading.tone === "risque" ? "text-risk-700" : "text-positive-700"}`}>{reading.label}</span>}
        {s.event_domain && <span className="block text-xs font-medium text-slate-600">{DOMAIN_LABEL[s.event_domain] ?? s.event_domain}</span>}
        <span className="block text-xs text-ink-muted">{SOURCE[s.source] ?? s.source}{s.event_date ? ` · ${formatDate(s.event_date, false)}` : ""}{company ? ` · ${ROLES[company.role]}` : ""}</span>
      </span>
    </li>
  );
}

export default async function WatchPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const q = (one(sp.q) ?? "").trim().slice(0, 120);
  const roleFilter = one(sp.role) ?? "";
  const [{ data: companies }, { data: signals }] = await Promise.all([
    supabase.from("watched_companies").select("id, siren, name, role, snapshot, last_checked_at, last_error").order("name"),
    supabase.from("company_signals").select("id, company_id, source, kind, severity, title, detail, event_date, url, event_domain, polarity, importance").neq("user_status", "ecarte").order("event_date", { ascending: false, nullsFirst: false }).limit(400),
  ]);
  const list = ((companies ?? []) as Company[]).filter((c) => !roleFilter || c.role === roleFilter);
  const byId = new Map(list.map((c) => [c.id, c]));
  const feed = ((signals ?? []) as Signal[]).filter((s) => byId.has(s.company_id));
  const order: Record<string, number> = { critique: 0, important: 1, info: 2 };
  const recent = feed.filter((s) => (s.event_date ?? "") >= new Date(Date.now() - 183 * 86_400_000).toISOString().slice(0, 10))
    .sort((a, b) => order[a.severity] - order[b.severity] || (b.event_date ?? "").localeCompare(a.event_date ?? "")).slice(0, 25);

  let results: CompanyCandidate[] = [];
  let searchError: string | null = null;
  if (isAdmin && q.length >= 2) {
    try {
      results = await searchCandidates(q);
    } catch (e) {
      searchError = (e as Error).message;
    }
  }

  return (
    <>
      <PageHeader title="Concurrents et clients" description="Signaux publics sur votre entreprise et celles qui comptent pour vous : procédures, comptes, dirigeants, installations, presse, textes officiels." />
      <Flash error={error ?? searchError ?? undefined} ok={ok} />
      <p className="mb-4 rounded-lg bg-slate-50 px-4 py-3 text-sm text-ink-muted">
        Données publiques uniquement (BODACC, marchés publics remportés au BOAMP, annuaire des entreprises, Géorisques, textes officiels) et
        actualité cherchée par le nom de chaque entreprise (titres et liens), qualifiée comme pour vos fournisseurs : domaine, sens (positif,
        neutre, négatif), importance. Pas de réseaux sociaux ni de coupures de presse. Vérification légale chaque semaine, actualité chaque jour ou chaque semaine selon le rôle.
      </p>

      {isAdmin && (
        <Card className="mb-6">
          <h2 className="font-semibold text-navy-900">Suivre une entreprise</h2>
          <form method="get" className="mt-3 flex gap-2" role="search">
            <Input name="q" defaultValue={q} placeholder="Nom ou SIREN d'un concurrent, d'un client…" minLength={2} maxLength={120} aria-label="Nom ou SIREN" />
            <Button type="submit" variant="secondary">Rechercher</Button>
          </form>
          {q.length >= 2 && !searchError && (results.length ? (
            <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200">
              {results.map((r) => (
                <li key={r.siren} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-medium text-navy-900">{r.name}</span>
                    <span className="block text-xs text-ink-muted">SIREN {r.siren}{r.commune ? ` · ${r.commune}` : ""}{r.naf ? ` · activité ${r.naf}` : ""}{r.active ? "" : " · fermée"}</span>
                  </span>
                  <form action={addWatchedCompany} className="flex items-center gap-2">
                    <input type="hidden" name="siren" value={r.siren} />
                    <input type="hidden" name="name" value={r.name.slice(0, 200)} />
                    <Select name="role" defaultValue="concurrent" aria-label="Rôle">{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                    <Button type="submit">Suivre</Button>
                  </form>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-ink-muted">Aucune entreprise trouvée pour « {q} ».</p>)}
        </Card>
      )}

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Filtrer par rôle">
        {[["", "Toutes"], ...Object.entries(ROLES)].map(([k, label]) => (
          <Link key={k} href={k ? `/concurrents?role=${k}` : "/concurrents"} aria-current={roleFilter === k ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm ${roleFilter === k ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}>{label}</Link>
        ))}
      </nav>

      <Card className="mb-6">
        <h2 className="font-semibold text-navy-900">Derniers signaux</h2>
        <p className="text-xs text-ink-muted">6 derniers mois, les plus importants d&apos;abord.</p>
        {recent.length ? <ul className="divide-y divide-slate-100">{recent.map((s) => <SignalRow key={s.id} s={s} company={byId.get(s.company_id)} role={byId.get(s.company_id)!.role} />)}</ul>
          : <p className="mt-3 text-sm text-ink-muted">{list.length ? "Aucun signal récent sur les entreprises suivies." : "Aucune entreprise suivie pour le moment."}</p>}
      </Card>

      {list.length > 0 && (
        <section aria-labelledby="suivies">
          <h2 id="suivies" className="mb-3 font-semibold text-navy-900">Entreprises suivies ({list.length})</h2>
          <ul className="grid gap-4 lg:grid-cols-2">
            {list.map((c) => {
              const snap = c.snapshot?.company;
              const acc = latestAccounts(snap?.finances);
              const own = feed.filter((s) => s.company_id === c.id).slice(0, 5);
              return (
                <li key={c.id}>
                  <Card className="h-full">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="font-semibold text-navy-900"><Link href={`/concurrents/${c.id}`} className="hover:text-brand-700">{c.name}</Link></h3>
                        <p className="text-xs text-ink-muted">
                          SIREN {c.siren}{snap?.siege.commune ? ` · ${snap.siege.commune}` : ""}{snap?.etat === "C" ? " · cessée" : ""}
                          {c.snapshot?.icpe_sites.length ? ` · ${c.snapshot.icpe_sites.length} installation(s) classée(s)` : ""}
                        </p>
                        <dl className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                          <div><dt className="inline text-ink-muted">Chiffre d&apos;affaires </dt><dd className="inline font-medium text-navy-900">{acc?.ca != null ? `${euros(acc.ca)} (${acc.year})` : "non publié"}{acc?.caChange != null && <span className={acc.caChange < 0 ? "text-red-700" : "text-emerald-700"}>{` ${acc.caChange > 0 ? "+" : ""}${Math.round(acc.caChange * 100)} %`}</span>}</dd></div>
                          <div><dt className="inline text-ink-muted">Résultat net </dt><dd className={`inline font-medium ${acc?.resultat_net != null && acc.resultat_net < 0 ? "text-red-700" : "text-navy-900"}`}>{acc?.resultat_net != null ? euros(acc.resultat_net) : "—"}</dd></div>
                          <div><dt className="inline text-ink-muted">Effectif </dt><dd className="inline font-medium text-navy-900">{snap?.tranche_effectif ? (EFFECTIF[snap.tranche_effectif] ?? snap.tranche_effectif) : "—"}</dd></div>
                        </dl>
                      </div>
                      <Badge color="blue">{ROLES[c.role]}</Badge>
                    </div>
                    {own.length ? <ul className="mt-2 divide-y divide-slate-100">{own.map((s) => <SignalRow key={s.id} s={s} role={c.role} />)}</ul>
                      : <p className="mt-2 text-sm text-ink-muted">{c.last_checked_at ? "Aucun signal." : "Première vérification en cours…"}</p>}
                    {c.last_error && <p className="mt-2 text-xs text-risk-700">Dernière vérification en erreur : {c.last_error}</p>}
                    <p className="mt-2 text-sm"><Link href={`/concurrents/${c.id}`} className="font-medium text-brand-700 hover:underline">Voir la fiche complète</Link></p>
                    <p className="mt-2 text-[11px] text-ink-muted">{c.last_checked_at ? `Vérifié le ${formatDate(c.last_checked_at)}` : ""} · <a className="underline" href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${c.siren}`} target="_blank" rel="noopener noreferrer">fiche officielle</a></p>
                    {isAdmin && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <form action={setWatchedRole.bind(null, c.id)} className="flex items-center gap-2">
                          <Select name="role" defaultValue={c.role} aria-label="Rôle">{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                          <Button type="submit" variant="secondary">Changer</Button>
                        </form>
                        <form action={removeWatchedCompany.bind(null, c.id)}><Button type="submit" variant="secondary">Ne plus suivre</Button></form>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
