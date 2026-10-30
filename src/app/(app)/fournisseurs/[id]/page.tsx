import Link from "next/link";
import { notFound } from "next/navigation";
import { checkSupplierNow, removeSupplier, setSupplierEventStatus, updateSupplier } from "@/app/actions/suppliers";
import { Badge, Button, Card, Flash, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import {
  ALERT_STATUS, COMPANY_CATEGORY, EFFECTIF, SEVERITY, SUPPLIER_CATEGORIES, VIGILANCE, formatDate, formatEuros, type AlertStatus,
} from "@/lib/labels";
import { computeVigilance } from "@/lib/suppliers/signals";
import type { CompanySnapshot } from "@/lib/suppliers/types";

export const metadata = { title: "Fournisseur" };

export default async function SupplierPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const showAll = one(sp.tout) === "1";

  const { data: supplier } = await supabase.from("suppliers").select("*").eq("id", id).maybeSingle();
  if (!supplier) notFound();
  const { data: events } = await supabase
    .from("supplier_events")
    .select("id, source, kind, severity, title, detail, event_date, url, is_baseline, status")
    .eq("supplier_id", id)
    .order("event_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(200);

  const snap = supplier.snapshot as CompanySnapshot | null;
  const vigilance = computeVigilance(snap, events ?? []);
  const v = VIGILANCE[vigilance.level];
  const visible = (events ?? []).filter((e) => showAll || e.severity !== "info" || !e.is_baseline);
  const hiddenCount = (events?.length ?? 0) - visible.length;
  const years = snap ? Object.keys(snap.finances).sort().reverse() : [];

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/fournisseurs">← Fournisseurs</Link></p>
      <PageHeader
        title={supplier.name}
        description={`SIREN ${supplier.siren} · ${supplier.category}`}
        actions={
          isAdmin && (
            <form action={checkSupplierNow.bind(null, id)}><Button type="submit">Vérifier maintenant</Button></form>
          )
        }
      />
      <Flash error={error} ok={ok} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card className={vigilance.level === "alerte" ? "border-red-200 bg-red-50/40" : vigilance.level === "surveiller" ? "border-amber-200 bg-amber-50/40" : ""}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="font-semibold">Niveau de vigilance</h2>
              <Badge color={v.color}>{v.label}</Badge>
              <span className="text-xs text-zinc-500">Dernière vérification : {formatDate(supplier.last_checked_at)}</span>
            </div>
            {vigilance.reasons.length ? (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-800">{vigilance.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
            ) : (
              <p className="mt-3 text-sm text-zinc-700">Aucun signal défavorable dans les données publiques consultées sur les 24 derniers mois.</p>
            )}
            {supplier.status === "error" && <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-800">Dernière vérification en erreur : {supplier.last_error}. Le dernier état connu est affiché.</p>}
            <p className="mt-4 border-t border-zinc-200/70 pt-3 text-xs text-zinc-500">
              Indicateur informatif fondé sur des faits publics, à vérifier avant toute décision. Ce n&apos;est ni une note de solvabilité ni un conseil.
            </p>
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold">Comptes publiés</h2>
            {years.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-zinc-500">
                    <tr><th className="py-2 pr-4 font-medium">Exercice</th><th className="py-2 pr-4 font-medium">Chiffre d&apos;affaires</th><th className="py-2 font-medium">Résultat net</th></tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {years.map((y) => {
                      const f = snap!.finances[y];
                      return (
                        <tr key={y}>
                          <td className="py-2 pr-4 font-medium">{y}</td>
                          <td className="py-2 pr-4">{formatEuros(f.ca)}</td>
                          <td className={`py-2 ${typeof f.resultat_net === "number" && f.resultat_net < 0 ? "text-red-700" : ""}`}>{formatEuros(f.resultat_net)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-zinc-600">Aucun chiffre publié : comptes non déposés, confidentiels ou pas encore disponibles dans la source.</p>
            )}
            <p className="mt-3 text-sm text-zinc-700">
              Dernier dépôt des comptes annoncé au BODACC :{" "}
              {snap?.dernier_depot ? <>exercice clos le <strong>{snap.dernier_depot.date_cloture}</strong> (publié le {snap.dernier_depot.date_parution})</> : "non trouvé"}.
            </p>
          </Card>

          <Card id="evenements">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Événements publics</h2>
              {hiddenCount > 0 && !showAll && <Link className="text-sm text-brand-700" href={`/fournisseurs/${id}?tout=1`}>Afficher l&apos;historique complet ({hiddenCount} de plus)</Link>}
              {showAll && <Link className="text-sm text-brand-700" href={`/fournisseurs/${id}`}>Masquer l&apos;historique mineur</Link>}
            </div>
            {visible.length ? (
              <ol className="space-y-3">
                {visible.map((e) => {
                  const sev = SEVERITY[e.severity as keyof typeof SEVERITY];
                  const st = ALERT_STATUS[e.status as AlertStatus];
                  return (
                    <li key={e.id} className="rounded-md border border-zinc-200 p-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                        <span>{e.event_date ? formatDate(e.event_date, false) : "—"}</span>
                        <Badge color={sev.color}>{sev.label}</Badge>
                        <Badge>{e.source === "bodacc" ? "BODACC" : "Sirene"}</Badge>
                        {e.is_baseline && <span>Antérieur au suivi</span>}
                      </div>
                      <p className="mt-1 text-sm font-medium">{e.title}</p>
                      {e.detail && <p className="mt-1 text-sm text-zinc-700">{e.detail}</p>}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                        {e.url ? <a className="text-sm text-brand-700 underline" href={e.url} target="_blank" rel="noopener noreferrer">Voir la source officielle ↗</a> : <span />}
                        <form action={setSupplierEventStatus.bind(null, id, e.id)} className="flex items-center gap-2">
                          <Select name="status" defaultValue={e.status} aria-label="Statut de l'événement">
                            {Object.entries(ALERT_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                          </Select>
                          <Button variant="secondary" type="submit">OK</Button>
                          <span className="sr-only">Statut actuel : {st.label}</span>
                        </form>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="text-sm text-zinc-600">Aucun événement significatif trouvé.</p>
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <h2 className="mb-3 font-semibold">Identité</h2>
            {snap ? (
              <dl className="space-y-2 text-sm">
                <div><dt className="text-zinc-500">État</dt><dd>{snap.etat === "A" ? "Active" : <span className="font-medium text-red-700">Cessée{snap.date_fermeture ? ` le ${snap.date_fermeture}` : ""}</span>}</dd></div>
                <div><dt className="text-zinc-500">Catégorie</dt><dd>{snap.categorie ? COMPANY_CATEGORY[snap.categorie] ?? snap.categorie : "—"}</dd></div>
                <div><dt className="text-zinc-500">Effectif salarié</dt><dd>{snap.tranche_effectif ? EFFECTIF[snap.tranche_effectif] ?? snap.tranche_effectif : "—"}</dd></div>
                <div><dt className="text-zinc-500">Activité (NAF)</dt><dd>{snap.naf ?? "—"}</dd></div>
                <div><dt className="text-zinc-500">Création</dt><dd>{snap.date_creation ?? "—"}</dd></div>
                <div><dt className="text-zinc-500">Siège</dt><dd>{snap.siege.adresse ?? "—"}</dd></div>
                {snap.dirigeants.length > 0 && (
                  <div><dt className="text-zinc-500">Dirigeants</dt><dd><ul>{snap.dirigeants.slice(0, 6).map((d) => <li key={d}>{d}</li>)}</ul>{snap.dirigeants.length > 6 && <span className="text-xs text-zinc-500">+ {snap.dirigeants.length - 6} autres</span>}</dd></div>
                )}
              </dl>
            ) : <p className="text-sm text-zinc-600">Pas encore vérifié.</p>}
            <a className="mt-4 block text-sm text-brand-700 underline" href={`https://annuaire-entreprises.data.gouv.fr/entreprise/${supplier.siren}`} target="_blank" rel="noopener noreferrer">
              Fiche sur l&apos;Annuaire des entreprises ↗
            </a>
          </Card>

          {isAdmin && (
            <Card>
              <h2 className="mb-3 font-semibold">Paramètres du suivi</h2>
              <form action={updateSupplier.bind(null, id)} className="space-y-3">
                <Select name="category" defaultValue={supplier.category} aria-label="Catégorie">
                  {SUPPLIER_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </Select>
                <Select name="criticality" defaultValue={supplier.criticality} aria-label="Criticité">
                  <option value="haute">Criticité haute</option>
                  <option value="moyenne">Criticité moyenne</option>
                  <option value="faible">Criticité faible</option>
                </Select>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="active" defaultChecked={supplier.status !== "inactive"} /> Vérification quotidienne active
                </label>
                <Button type="submit" variant="secondary" className="w-full">Enregistrer</Button>
              </form>
              <form action={removeSupplier.bind(null, id)} className="mt-5 space-y-2 border-t border-zinc-100 pt-4">
                <label className="flex items-start gap-2 text-xs text-zinc-600">
                  <input type="checkbox" required className="mt-0.5" /> Je confirme retirer ce fournisseur et supprimer son historique.
                </label>
                <Button variant="danger" type="submit" className="w-full">Retirer du suivi</Button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
