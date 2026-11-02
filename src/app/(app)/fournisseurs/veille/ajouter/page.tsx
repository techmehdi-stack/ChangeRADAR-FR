import Link from "next/link";
import { addSupplierToWatch } from "@/app/actions/supplier-intel";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { COUNTRIES } from "@/lib/labels";
import { searchCompanies } from "@/lib/suppliers/sources";
import type { CompanySearchResult } from "@/lib/suppliers/types";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";

export const metadata = { title: "Ajouter un fournisseur à la veille" };
// Première recherche d'actualité lancée après la réponse (activation de la veille) : jusqu'à 2 minutes.
export const maxDuration = 120;

function Options({ q }: { q: string }) {
  return (
    <>
      <input type="hidden" name="q" value={q} />
      <Input name="purchase_category" placeholder="Famille d'achat (facultatif)" maxLength={120} aria-label="Famille d'achat" />
      <Select name="criticality" defaultValue="moyenne" aria-label="Criticité">
        <option value="haute">Criticité haute</option>
        <option value="moyenne">Criticité moyenne</option>
        <option value="faible">Criticité faible</option>
      </Select>
    </>
  );
}

export default async function AddToWatchPage({ searchParams }: { searchParams: Search }) {
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase, profile } = await requireAdmin();
  const q = (one(sp.q) ?? "").trim().slice(0, 120);

  let results: CompanySearchResult[] = [];
  let searchError: string | null = null;
  if (q.length >= 2) {
    try {
      if (!(await allow("companySearch", profile.id))) throw new Error(TOO_MANY);
      results = await searchCompanies(q);
    } catch (e) {
      searchError = (e as Error).message;
    }
  }
  const { data: known } = results.length ? await supabase.from("suppliers").select("id, siren, news_monitored").in("siren", results.map((r) => r.siren)) : { data: [] };
  const knownBy = new Map((known ?? []).map((k) => [k.siren, k]));

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/fournisseurs/veille">← Veille fournisseurs</Link></p>
      <PageHeader title="Ajouter un fournisseur à la veille" description="Tapez le nom du fournisseur : choisissez l'entreprise française dans l'annuaire officiel, ou ajoutez un fournisseur étranger. Pour des centaines de fournisseurs, préférez l'import Excel ou CSV." />
      <Flash error={error ?? searchError ?? undefined} ok={ok} />

      <Card className="mb-6">
        <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Nom du fournisseur ou numéro SIREN" hint="Exemple : « LISI AUTOMOTIVE » ou « 433709953 ».">
              <Input name="q" defaultValue={q} minLength={2} maxLength={120} required autoFocus />
            </Field>
          </div>
          <Button type="submit">Rechercher</Button>
        </form>
      </Card>

      {q.length >= 2 && !searchError && (
        <>
          <h2 className="mb-2 font-semibold text-navy-900">Entreprises françaises trouvées</h2>
          {results.length ? (
            <ul className="mb-8 space-y-3">
              {results.map((r) => {
                const k = knownBy.get(r.siren);
                return (
                  <li key={r.siren}>
                    <Card className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div>
                        <p className="font-semibold">{r.name} {r.etat === "C" && <Badge color="red">Cessée</Badge>}</p>
                        <p className="text-sm text-zinc-600">SIREN {r.siren}{r.commune ? ` · Siège : ${r.commune}` : ""}{r.naf ? ` · NAF ${r.naf}` : ""}</p>
                      </div>
                      {k?.news_monitored ? (
                        <Link className="text-sm font-medium text-brand-700" href={`/fournisseurs/veille/${k.id}`}>Déjà en veille → voir la fiche</Link>
                      ) : (
                        <form action={addSupplierToWatch} className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="siren" value={r.siren} />
                          <input type="hidden" name="name" value={r.name.slice(0, 200)} />
                          <input type="hidden" name="country" value="FR" />
                          <Options q={q} />
                          <Button type="submit">{k ? "Activer la veille" : "Ajouter"}</Button>
                        </form>
                      )}
                    </Card>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mb-8 text-sm text-ink-muted">Aucune entreprise française trouvée pour « {q} ».</p>
          )}

          <h2 className="mb-2 font-semibold text-navy-900">Fournisseur étranger ou absent de l&apos;annuaire</h2>
          <Card>
            <form action={addSupplierToWatch} className="grid gap-3 sm:grid-cols-2">
              <Field label="Nom du fournisseur"><Input name="name" defaultValue={q} required minLength={2} maxLength={200} /></Field>
              <Field label="Pays">
                <Select name="country" defaultValue="DE">{COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}</Select>
              </Field>
              <div className="sm:col-span-2">
                <Field label="Marques et filiales (facultatif)" hint="Séparées par « ; » : elles sont aussi recherchées dans l'actualité."><Input name="aliases" maxLength={2000} /></Field>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
                <Options q={q} />
                <Button type="submit">Ajouter à la veille</Button>
              </div>
            </form>
          </Card>
        </>
      )}
    </>
  );
}
