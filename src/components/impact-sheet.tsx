import Link from "next/link";
import { regenerateImpact, updateAssessment } from "@/app/actions/impact";
import { createAction } from "@/app/actions/action-center";
import { ActionList, type ActionRow } from "@/components/action-list";
import { DependencyGraph } from "@/components/dependency-graph";
import { PrintButton } from "@/components/print-button";
import { Badge, Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ASSESSMENT_STATUS, CONFIDENCE } from "@/lib/impact/labels";
import { NODE_TYPES, type Confidence, type ImpactAnalysis, type MapLink, type MapNode } from "@/lib/impact/types";
import { formatDate } from "@/lib/labels";

type Member = { id: string; email: string; full_name: string | null };
type Assessment = { id: string; analysis: ImpactAnalysis; why: string | null; status: string; owner_user_id: string | null; due_date: string | null; generated_at: string };
type Action = ActionRow;

function MemberSelect({ name, value, members, label }: { name: string; value: string | null; members: Member[]; label: string }) {
  return (
    <Select name={name} defaultValue={value ?? ""} aria-label={label}>
      <option value="">À définir</option>
      {members.map((m) => <option key={m.id} value={m.id}>{m.full_name || m.email}</option>)}
    </Select>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-zinc-100 pt-5 first:border-0 first:pt-0">
      <h3 className="mb-3 flex items-center gap-2 font-semibold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

/** Fiche d'impact opérationnel : de « un texte a changé » à « voici où regarder et qui fait quoi ». */
export function ImpactSheet(props: {
  alertId: string;
  changes: string[];
  sourceUrl: string | null;
  assessment: Assessment | null;
  actions: Action[];
  members: Member[];
  map: { nodes: MapNode[]; links: MapLink[] };
}) {
  const { alertId, assessment, actions, members, map } = props;

  if (!assessment) {
    return (
      <Card id="impact">
        <h2 className="font-semibold">Fiche d&apos;impact opérationnel</h2>
        <p className="mt-2 text-sm text-zinc-600">Pas encore générée pour cette alerte.</p>
        <form action={regenerateImpact.bind(null, alertId)} className="mt-3"><Button type="submit">Générer la fiche d&apos;impact</Button></form>
      </Card>
    );
  }

  const a = assessment.analysis;
  const highlight = new Map<string, Confidence>(a.impacted.map((i) => [i.id, i.confidence]));
  const st = ASSESSMENT_STATUS[assessment.status as keyof typeof ASSESSMENT_STATUS];

  return (
    <Card id="impact" className="border-brand-100">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Fiche d&apos;impact opérationnel</h2>
          <p className="text-xs text-zinc-500">Analyse du {formatDate(assessment.generated_at)} · {a.map_size} éléments dans votre cartographie</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge color={st.color}>{st.label}</Badge>
          <form action={regenerateImpact.bind(null, alertId)} className="print:hidden"><Button variant="ghost" type="submit" className="px-3 py-1.5">Recalculer</Button></form>
          <PrintButton />
        </div>
      </div>

      <div className="space-y-6">
        <Step n={1} title="Ce qui a changé">
          <ul className="list-disc space-y-1 pl-5 text-sm">{props.changes.slice(0, 5).map((c, i) => <li key={i}>{c}</li>)}</ul>
          <a href="#preuve" className="mt-2 inline-block text-sm text-brand-700 underline print:hidden">Voir la comparaison avant / après</a>
        </Step>

        <Step n={2} title="Pourquoi cela mérite votre attention">
          <p className="text-sm text-zinc-800">{a.why}</p>
          {a.themes.length > 0 && (
            <ul className="mt-3 space-y-2">
              {a.themes.map((t) => (
                <li key={t.id} className="rounded-md bg-zinc-50 p-3 text-sm">
                  <span className="font-medium">{t.label}</span> <span className="text-xs text-zinc-500">— termes : {t.terms.join(", ")}</span>
                  {t.evidence && <span className="mt-1 block text-xs italic text-zinc-600">« {t.evidence} »</span>}
                </li>
              ))}
            </ul>
          )}
        </Step>

        <Step n={3} title="Où regarder dans l'entreprise">
          {a.impacted.length ? (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                {NODE_TYPES.map((t) => {
                  const list = a.impacted.filter((i) => i.type === t.id);
                  if (!list.length) return null;
                  return (
                    <div key={t.id} className="rounded-md border border-zinc-200 p-3">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{t.plural} ({list.length})</p>
                      <ul className="space-y-2 text-sm">
                        {list.map((i) => (
                          <li key={i.id}>
                            <Link href={`/cartographie/${i.id}`} className="font-medium text-brand-700 hover:underline">{i.name}</Link>{" "}
                            <Badge color={CONFIDENCE[i.confidence].color}>{CONFIDENCE[i.confidence].label}</Badge>
                            <span className="block text-xs text-zinc-600">{i.reason}{i.owner ? ` · ${i.owner}` : ""}</span>
                            {i.evidence && <span className="block text-xs italic text-zinc-500">« {i.evidence} »</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
              {a.functions.length > 0 && (
                <p className="mt-3 text-sm"><span className="font-medium">Fonctions à associer :</span> {a.functions.join(", ")}</p>
              )}
              <div className="mt-4 print:hidden">
                <DependencyGraph nodes={map.nodes} links={map.links} highlight={highlight} />
                <p className="mt-1 text-xs text-zinc-500">
                  <span className="text-red-700">Rouge</span> : cité dans le texte · <span className="text-amber-700">orange</span> : même thème ·{" "}
                  <span className="text-sky-700">bleu</span> : relié dans votre cartographie. Pistes à examiner, pas des conclusions.
                </p>
              </div>
            </>
          ) : (
            <p className="text-sm text-zinc-600">
              Aucun élément de votre cartographie n&apos;a été rapproché de ce changement.{" "}
              <Link className="text-brand-700 underline" href="/cartographie">Compléter la cartographie</Link>, puis recalculer.
            </p>
          )}
        </Step>

        <Step n={4} title="Actions à vérifier">
          {actions.length ? (
            <ActionList actions={actions} members={members} returnTo={`/alertes/${alertId}`} />
          ) : <p className="text-sm text-ink-muted">Aucune action.</p>}
          <p className="mt-2 text-xs text-ink-muted">Ces actions sont aussi suivies dans le <Link href="/actions?source=alerte" className="text-brand-600 underline">centre d&apos;actions</Link>.</p>
          <form action={createAction} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end print:hidden">
            <input type="hidden" name="alert_id" value={alertId} />
            <input type="hidden" name="return_to" value={`/alertes/${alertId}`} />
            <input type="hidden" name="stay" value="1" />
            <input type="hidden" name="priority" value="moyenne" />
            <Input name="title" placeholder="Nouvelle action (ex. : interroger le fournisseur X)" maxLength={300} required aria-label="Nouvelle action" />
            <MemberSelect name="owner_id" value={null} members={members} label="Responsable" />
            <Input type="date" name="due_date" aria-label="Échéance" />
            <Button type="submit">Ajouter</Button>
          </form>
        </Step>

        <Step n={5} title="Responsable et échéance">
          <form action={updateAssessment.bind(null, alertId, assessment.id)} className="grid gap-3 sm:grid-cols-3">
            <Field label="Responsable de la fiche"><MemberSelect name="owner_user_id" value={assessment.owner_user_id} members={members} label="Responsable de la fiche" /></Field>
            <Field label="Échéance"><Input type="date" name="due_date" defaultValue={assessment.due_date ?? ""} /></Field>
            <Field label="Statut">
              <Select name="status" defaultValue={assessment.status}>{Object.entries(ASSESSMENT_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}</Select>
            </Field>
            <div className="sm:col-span-3">
              <Field label="Conclusion de l'équipe" hint="Ex. : impact confirmé sur les emballages export, à traiter avant le 1er mars.">
                <Textarea name="why" rows={3} maxLength={2000} defaultValue={assessment.why ?? ""} />
              </Field>
            </div>
            <div className="sm:col-span-3 print:hidden"><Button type="submit">Enregistrer la fiche</Button></div>
          </form>
        </Step>

        <Step n={6} title="Preuve et source officielle">
          <p className="text-sm text-zinc-700">
            La comparaison avant / après et les empreintes des versions figurent dans la section <a href="#preuve" className="text-brand-700 underline">Preuve</a> de cette alerte.
          </p>
          {props.sourceUrl && <a href={props.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all text-sm text-brand-700 underline">{props.sourceUrl}</a>}
          <p className="mt-3 text-xs text-zinc-500">
            Fiche d&apos;aide à l&apos;analyse, construite à partir du texte et de votre cartographie : elle indique où regarder, sans conclure à
            l&apos;existence d&apos;une obligation. Ne constitue pas un conseil juridique.
          </p>
        </Step>
      </div>
    </Card>
  );
}
