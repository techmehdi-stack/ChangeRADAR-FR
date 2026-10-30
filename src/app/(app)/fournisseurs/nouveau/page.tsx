import Link from "next/link";
import { addSupplier } from "@/app/actions/suppliers";
import { Badge, Button, Card, Field, Flash, Input, PageHeader, Select } from "@/components/ui";
import { requireAdmin } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { COMPANY_CATEGORY, SUPPLIER_CATEGORIES } from "@/lib/labels";
import { searchCompanies } from "@/lib/suppliers/sources";
import type { CompanySearchResult } from "@/lib/suppliers/types";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";

export const metadata = { title: "Ajouter un fournisseur" };

export default async function NewSupplierPage({ searchParams }: { searchParams: Search }) {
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
  const { data: followed } = await supabase.from("suppliers").select("id, siren").eq("monitored", true);
  const followedBy = new Map((followed ?? []).map((f) => [f.siren, f.id]));

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-700" href="/fournisseurs">← Fournisseurs</Link></p>
      <PageHeader title="Ajouter un fournisseur" description="Recherchez l'entreprise par son nom, son SIREN ou son SIRET, puis choisissez la bonne entité juridique." />
      <Flash error={error ?? searchError ?? undefined} ok={ok} />

      <Card className="mb-6">
        <form method="get" className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Nom ou numéro SIREN" hint="Exemple : « LISI AUTOMOTIVE » ou « 433709953 ». Les entreprises étrangères ne figurent pas dans le répertoire français.">
              <Input name="q" defaultValue={q} minLength={2} maxLength={120} required autoFocus />
            </Field>
          </div>
          <Button type="submit">Rechercher</Button>
        </form>
      </Card>

      {q.length >= 2 && !searchError && (
        results.length ? (
          <ul className="space-y-3">
            {results.map((r) => {
              const existing = followedBy.get(r.siren);
              return (
                <li key={r.siren}>
                  <Card className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <p className="font-semibold">
                        {r.name}{" "}
                        {r.etat === "C" && <Badge color="red">Cessée</Badge>}{" "}
                        {r.categorie && <Badge>{COMPANY_CATEGORY[r.categorie] ?? r.categorie}</Badge>}
                      </p>
                      <p className="text-sm text-zinc-600">SIREN {r.siren}{r.commune ? ` · Siège : ${r.commune}` : ""}{r.naf ? ` · NAF ${r.naf}` : ""}</p>
                    </div>
                    {existing ? (
                      <Link className="text-sm font-medium text-brand-700" href={`/fournisseurs/${existing}`}>Déjà suivi → voir la fiche</Link>
                    ) : (
                      <form action={addSupplier} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="siren" value={r.siren} />
                        <input type="hidden" name="name" value={r.name} />
                        <input type="hidden" name="q" value={q} />
                        <Select name="category" defaultValue="Fournisseur direct" aria-label="Catégorie">
                          {SUPPLIER_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                        </Select>
                        <Select name="criticality" defaultValue="moyenne" aria-label="Criticité">
                          <option value="haute">Criticité haute</option>
                          <option value="moyenne">Criticité moyenne</option>
                          <option value="faible">Criticité faible</option>
                        </Select>
                        <Button type="submit">Suivre</Button>
                      </form>
                    )}
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-zinc-600">Aucune entreprise trouvée pour « {q} ». Vérifiez l&apos;orthographe ou essayez le numéro SIREN.</p>
        )
      )}
      <p className="mt-6 text-xs text-zinc-500">Données : API Recherche d&apos;entreprises (annuaire-entreprises.data.gouv.fr), issue du répertoire Sirene et du RNE.</p>
    </>
  );
}
