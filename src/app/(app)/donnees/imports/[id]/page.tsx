import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelImport, checkImport, validateImport } from "@/app/actions/data";
import { Badge, Button, Card, Flash, PageHeader, Select } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { TYPE_BY_ID, type DataType } from "@/lib/internal/schema";
import type { Mapping, Preview, RowAction } from "@/lib/internal/validate";
import { formatDate } from "@/lib/labels";

export const metadata = { title: "Import" };

const ACTION: Record<RowAction, { label: string; plural: string; color: "green" | "blue" | "gray" | "red" }> = {
  create: { label: "Création", plural: "Créations", color: "green" },
  update: { label: "Mise à jour", plural: "Mises à jour", color: "blue" },
  skip: { label: "Ignorée", plural: "Ignorées", color: "gray" },
  reject: { label: "Rejetée", plural: "Rejetées", color: "red" },
};
const STATUS: Record<string, { label: string; color: "gray" | "blue" | "green" | "red" | "amber" }> = {
  mapping: { label: "Associer les colonnes", color: "amber" },
  preview: { label: "Prêt à valider", color: "blue" },
  done: { label: "Validé", color: "green" },
  failed: { label: "Échec", color: "red" },
  cancelled: { label: "Annulé", color: "gray" },
};

export default async function ImportDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const { id } = await params;
  const { error, ok } = await readFlash(searchParams);
  const { supabase, profile } = await requireProfile();
  const isAdmin = profile.role === "admin";
  const { data: imp } = await supabase.from("imports").select("*").eq("id", id).maybeSingle();
  if (!imp) notFound();

  const def = TYPE_BY_ID[imp.data_type as DataType];
  const headers = imp.headers as string[];
  const sample = ((imp.staged_rows as string[][]) ?? [])[0] ?? [];
  const mapping = imp.mapping as Mapping;
  const preview = imp.preview as Preview | null;
  const editable = isAdmin && (imp.status === "mapping" || imp.status === "preview");
  const errors = (imp.errors as Array<{ line: number; message: string }>) ?? [];
  const st = STATUS[imp.status];

  return (
    <>
      <p className="mb-2 text-sm"><Link className="text-brand-600" href="/donnees?onglet=imports">← Historique des imports</Link></p>
      <PageHeader title={`Import ${def.label.toLowerCase()}`} description={`${imp.file_name} · ${imp.rows_processed} ligne(s) · déposé le ${formatDate(imp.created_at)}`} actions={<Badge color={st.color}>{st.label}</Badge>} />
      <Flash error={error} ok={ok} />

      {editable && (
        <form action={checkImport.bind(null, id)} className="space-y-6">
          <Card>
            <h2 className="font-semibold text-navy-900">Étape 2 sur 3 : associer les colonnes</h2>
            <p className="mt-1 text-sm text-ink-muted">Les associations ont été proposées automatiquement d&apos;après les intitulés ; corrigez-les si besoin. {def.keyHint}</p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-ink-muted">
                  <tr><th className="py-2 pr-4 font-medium">Champ ChangeRadar</th><th className="py-2 pr-4 font-medium">Colonne du fichier</th><th className="py-2 font-medium">Exemple (1re ligne)</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {def.fields.map((f) => {
                    const idx = mapping[f.key];
                    return (
                      <tr key={f.key}>
                        <td className="py-2 pr-4">
                          <span className="font-medium text-navy-900">{f.label}</span>{f.required && <span className="ml-1 text-risk-500" title="Obligatoire">*</span>}
                          {f.hint && <span className="block text-xs text-ink-muted">{f.hint}</span>}
                        </td>
                        <td className="py-2 pr-4">
                          <Select name={`map_${f.key}`} defaultValue={idx == null ? "" : String(idx)} aria-label={`Colonne pour ${f.label}`}>
                            <option value="">— Ne pas importer —</option>
                            {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                          </Select>
                        </td>
                        <td className="py-2 text-xs text-ink-muted">{idx == null ? "—" : sample[idx] || "(vide)"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <h2 className="font-semibold text-navy-900">Données déjà présentes</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="flex gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                <input type="radio" name="mode" value="create_only" defaultChecked={imp.mode !== "create_update"} className="mt-1" />
                <span><span className="font-medium">Créer uniquement</span><span className="block text-xs text-ink-muted">Les enregistrements existants sont laissés tels quels.</span></span>
              </label>
              <label className="flex gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
                <input type="radio" name="mode" value="create_update" defaultChecked={imp.mode === "create_update"} className="mt-1" />
                <span><span className="font-medium">Créer et mettre à jour</span><span className="block text-xs text-ink-muted">Les existants sont complétés ; une cellule vide n&apos;efface jamais une valeur.</span></span>
              </label>
            </div>
          </Card>
          <Button type="submit">{preview ? "Contrôler à nouveau" : "Contrôler les lignes"}</Button>
        </form>
      )}

      {imp.status === "preview" && preview && (
        <section id="controle" className="mt-8 scroll-mt-20 space-y-6">
          <Card>
            <h2 className="font-semibold text-navy-900">Étape 3 sur 3 : vérifier puis valider</h2>
            <p className="mt-1 text-sm text-ink-muted">Rien n&apos;a encore été écrit. Les contrôles seront refaits au moment de la validation.</p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.keys(ACTION) as RowAction[]).map((a) => (
                <div key={a} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-ink-muted">{ACTION[a].plural}</p>
                  <p className="text-2xl font-semibold text-navy-900">{preview.counts[a]}</p>
                </div>
              ))}
            </div>
            {preview.unmappedRequired.length > 0 && (
              <p className="mt-4 rounded-lg bg-risk-50 p-3 text-sm text-risk-700">Colonnes obligatoires non associées : {preview.unmappedRequired.join(", ")}.</p>
            )}
            {isAdmin && (
              <div className="mt-5 flex flex-wrap gap-2">
                <form action={validateImport.bind(null, id)}>
                  <Button type="submit" disabled={preview.unmappedRequired.length > 0 || preview.counts.create + preview.counts.update === 0}>
                    Valider l&apos;import ({preview.counts.create + preview.counts.update} ligne{preview.counts.create + preview.counts.update > 1 ? "s" : ""})
                  </Button>
                </form>
                <form action={cancelImport.bind(null, id)}><Button variant="secondary" type="submit">Annuler l&apos;import</Button></form>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 font-semibold text-navy-900">Prévisualisation (50 premières lignes)</h2>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-ink-muted">
                  <tr><th className="py-2 pr-3 font-medium">Ligne</th><th className="py-2 pr-3 font-medium">Résultat</th>{def.fields.filter((f) => mapping[f.key] != null).map((f) => <th key={f.key} className="py-2 pr-3 font-medium">{f.label}</th>)}<th className="py-2 font-medium">Remarques</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {preview.rows.slice(0, 50).map((r) => (
                    <tr key={r.line} className={r.action === "reject" ? "bg-risk-50/40" : ""}>
                      <td className="py-2 pr-3 text-ink-muted">{r.line}</td>
                      <td className="py-2 pr-3"><Badge color={ACTION[r.action].color}>{ACTION[r.action].label}</Badge></td>
                      {def.fields.filter((f) => mapping[f.key] != null).map((f) => <td key={f.key} className="max-w-[180px] truncate py-2 pr-3">{r.values[f.key] ?? "—"}</td>)}
                      <td className="py-2 text-xs">
                        {r.errors.map((e) => <span key={e} className="block text-risk-700">{e}</span>)}
                        {r.warnings.map((w) => <span key={w} className="block text-vigilance-700">{w}</span>)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {preview.counts.reject > 0 && (
            <Card>
              <h2 className="mb-3 font-semibold text-navy-900">Rapport d&apos;erreurs ({preview.counts.reject})</h2>
              <ul className="max-h-80 space-y-1 overflow-y-auto text-sm">
                {preview.rows.filter((r) => r.action === "reject").slice(0, 300).map((r) => <li key={r.line}><span className="font-medium">Ligne {r.line}</span> — {r.errors.join(" · ")}</li>)}
              </ul>
            </Card>
          )}
        </section>
      )}

      {imp.status === "done" && (
        <Card>
          <h2 className="font-semibold text-navy-900">Bilan de l&apos;import</h2>
          <p className="mt-1 text-sm text-ink-muted">Validé le {formatDate(imp.validated_at)}.</p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            {[["Créations", imp.rows_created], ["Mises à jour", imp.rows_updated], ["Rejets", imp.rows_rejected]].map(([l, v]) => (
              <div key={l as string} className="rounded-lg border border-slate-200 p-3"><p className="text-xs text-ink-muted">{l}</p><p className="text-2xl font-semibold text-navy-900">{v}</p></div>
            ))}
          </div>
          {errors.length > 0 && (
            <ul className="mt-4 max-h-80 space-y-1 overflow-y-auto text-sm">
              {errors.slice(0, 300).map((e, i) => <li key={i}><span className="font-medium">Ligne {e.line}</span> — {e.message}</li>)}
            </ul>
          )}
          <Link href={`/donnees?onglet=${imp.data_type}`} className="mt-4 inline-block text-sm font-medium text-brand-600 underline">Voir les données importées</Link>
        </Card>
      )}
      {imp.status === "cancelled" && <Card><p className="text-sm text-ink-muted">Import annulé : aucune donnée n&apos;a été modifiée.</p></Card>}
    </>
  );
}
