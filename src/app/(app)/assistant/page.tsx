import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { deleteConversation } from "@/app/actions/assistant";
import { createAction } from "@/app/actions/action-center";
import { AssistantComposer } from "@/components/assistant-composer";
import { Badge, Button, Card, Flash, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { readFlash, type Search } from "@/lib/flash";
import { formatDate } from "@/lib/labels";
import { PRIORITY } from "@/lib/impact/labels";
import { ASSISTANT_MODEL, isAssistantConnected } from "@/lib/assistant/engine";
import type { VerifiedAnswer } from "@/lib/assistant/answer";
import type { Reference } from "@/lib/assistant/refs";

export const metadata = { title: "Assistant IA" };
// La réponse peut demander plusieurs lectures successives.
export const maxDuration = 120;

const NATURE = {
  fait: { label: "Fait", color: "green" },
  hypothese: { label: "Hypothèse", color: "amber" },
  estimation: { label: "Estimation", color: "blue" },
} as const;

const TOOL_LABEL: Record<string, string> = {
  synthese_organisation: "Indicateurs de l'organisation",
  rechercher_evenements: "Recherche d'événements",
  detail_evenement: "Détail d'un événement",
  rechercher_fournisseurs: "Recherche de fournisseurs",
  detail_fournisseur: "Détail d'un fournisseur",
  stocks_articles: "Articles et stocks",
  achats: "Achats",
  lister_actions: "Actions",
  lister_alertes: "Alertes des sources",
};

const LINK_FIELD: Partial<Record<Reference["type"], string>> = { evenement: "event_id", fournisseur: "supplier_id", article: "product_id", alerte: "alert_id" };

/** Remplace les clés [E1] du texte par des liens vers l'objet cité. */
function withRefs(text: string, refs: Reference[]): ReactNode[] {
  return text.split(/(\[[A-Z]{1,2}\d{1,3}\])/g).map((part, i) => {
    const ref = refs.find((r) => `[${r.key}]` === part);
    return ref ? <Link key={i} href={ref.href} title={ref.label} className="mx-0.5 rounded bg-brand-50 px-1 text-xs font-medium text-brand-700 hover:underline">{ref.key}</Link> : part;
  });
}

function RefChips({ keys, refs }: { keys: string[]; refs: Reference[] }) {
  return keys.map((k) => {
    const r = refs.find((x) => x.key === k);
    return r && <Link key={k} href={r.href} title={r.label} className="ml-1 rounded bg-brand-50 px-1 text-xs font-medium text-brand-700 hover:underline">{k}</Link>;
  });
}

type Msg = { id: string; role: string; content: string; status: string; payload: { answer?: VerifiedAnswer; tool_calls?: Array<{ name: string; isError: boolean }> }; created_at: string };

function AssistantAnswer({ m, returnTo }: { m: Msg; returnTo: string }) {
  const a = m.payload.answer;
  const calls = m.payload.tool_calls ?? [];
  if (m.status !== "ok" || !a) {
    return <div className="rounded-lg border border-risk-100 bg-risk-50 px-4 py-3 text-sm text-risk-700">{m.content}</div>;
  }
  return (
    <div className="space-y-4">
      <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">{withRefs(a.reponse, a.references)}</p>

      {a.affirmations.length > 0 && (
        <ul className="space-y-1.5">
          {a.affirmations.map((s, i) => (
            <li key={i} className="flex flex-wrap items-start gap-2 text-sm">
              <Badge color={NATURE[s.nature].color}>{NATURE[s.nature].label}</Badge>
              {s.nature === "fait" && !s.sourcee && <Badge color="red">Non sourcé</Badge>}
              <span className="min-w-0 flex-1 text-slate-700">{s.texte}<RefChips keys={s.references} refs={a.references} /></span>
            </li>
          ))}
        </ul>
      )}

      {a.indicateurs.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-ink-muted"><tr><th className="py-1 pr-3 font-medium">Indicateur</th><th className="py-1 pr-3 font-medium">Valeur</th><th className="py-1 font-medium">Calcul</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {a.indicateurs.map((x, i) => (
                <tr key={i}><td className="py-1.5 pr-3">{x.libelle}</td><td className="py-1.5 pr-3 font-medium tabular-nums">{x.valeur}</td><td className="py-1.5 text-xs text-ink-muted">{x.calcul}<RefChips keys={x.references} refs={a.references} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {a.donnees_manquantes.length > 0 && (
        <div className="rounded-lg border border-vigilance-100 bg-vigilance-50 px-3 py-2 text-sm text-vigilance-700">
          <p className="font-medium">Données manquantes</p>
          <ul className="ml-4 list-disc">{a.donnees_manquantes.map((d, i) => <li key={i}>{d}</li>)}</ul>
        </div>
      )}

      {a.actions_proposees.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Actions proposées — à valider par vous</p>
          {a.actions_proposees.map((p, i) => {
            const ref = a.references.find((r) => r.key === p.reference);
            const field = ref && LINK_FIELD[ref.type];
            return (
              <form key={i} action={createAction} className="flex flex-wrap items-start gap-3 rounded-lg border border-slate-200 p-3">
                <input type="hidden" name="title" value={p.titre} />
                <input type="hidden" name="description" value={`${p.description}\n\n(Proposée par l'assistant IA, validée par un utilisateur.)`} />
                <input type="hidden" name="priority" value={p.priorite} />
                <input type="hidden" name="return_to" value={returnTo} />
                {field && <input type="hidden" name={field} value={ref.id} />}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-navy-900">{p.titre} <Badge color={p.priorite === "critique" || p.priorite === "haute" ? "red" : "gray"}>{PRIORITY[p.priorite as keyof typeof PRIORITY]?.label ?? p.priorite}</Badge></p>
                  <p className="text-sm text-ink-muted">{p.description}</p>
                  {ref && <p className="text-xs text-ink-muted">Liée à : <Link href={ref.href} className="text-brand-600 hover:underline">{ref.label}</Link></p>}
                </div>
                <Button type="submit" variant="secondary">Créer l&apos;action</Button>
              </form>
            );
          })}
        </div>
      )}

      {(a.references.length > 0 || a.references_retirees.length > 0 || calls.length > 0) && (
        <details className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <summary className="cursor-pointer text-ink-muted">Références ({a.references.length}) et données consultées ({calls.length})</summary>
          <ul className="mt-2 space-y-1">
            {a.references.map((r) => <li key={r.key}><span className="mr-2 font-mono text-xs text-ink-muted">{r.key}</span><Link href={r.href} className="text-brand-600 hover:underline">{r.label}</Link></li>)}
          </ul>
          {a.references_retirees.length > 0 && (
            <p className="mt-2 text-xs text-risk-700">Références citées par le modèle mais absentes des données lues, retirées : {a.references_retirees.join(", ")}.</p>
          )}
          {calls.length > 0 && <p className="mt-2 text-xs text-ink-muted">Lectures : {calls.map((c) => `${TOOL_LABEL[c.name] ?? c.name}${c.isError ? " (échec)" : ""}`).join(" · ")}</p>}
        </details>
      )}
    </div>
  );
}

export default async function AssistantPage({ searchParams }: { searchParams: Search }) {
  // Sans clé d'IA, l'assistant est masqué (menu et page) plutôt qu'affiché « non connecté » : pas d'impression d'inachevé.
  if (!isAssistantConnected()) notFound();
  const { error, ok, sp, one } = await readFlash(searchParams);
  const { supabase } = await requireProfile();
  const connected = isAssistantConnected();
  const current = one(sp.c) ?? null;

  const [{ data: conversations }, { data: topEvent }, { data: watched }, { count: overdue }] = await Promise.all([
    supabase.from("assistant_conversations").select("id, title, updated_at").order("updated_at", { ascending: false }).limit(30),
    supabase.from("impact_analyses").select("event:external_events(title)").neq("status", "ecartee").order("score", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("suppliers").select("name").eq("monitored", true).eq("vigilance", "alerte").limit(1).maybeSingle(),
    supabase.from("action_plans").select("id", { count: "exact", head: true }).in("status", ["a_traiter", "en_cours", "en_attente"]).lt("due_date", new Date().toISOString().slice(0, 10)),
  ]);
  const conv = current ? (conversations ?? []).find((c) => c.id === current) ?? null : null;
  const { data: messages } = conv
    ? await supabase.from("assistant_messages").select("id, role, content, status, payload, created_at").eq("conversation_id", conv.id).order("created_at")
    : { data: [] as Msg[] };

  // Questions suggérées : formulées à partir des données présentes, sans rien affirmer.
  const eventTitle = (topEvent?.event as unknown as { title: string } | null)?.title;
  const last = (messages as Msg[] | null)?.at(-1);
  const followUps = last?.role === "assistant" ? last.payload.answer?.questions_suivantes ?? [] : [];
  const starters = [
    "Quels sont les événements les plus critiques pour nous en ce moment, et pourquoi ?",
    eventTitle && `Quel est l'impact de « ${eventTitle.slice(0, 90)} » sur nos fournisseurs et nos stocks ?`,
    watched?.name && `Quelle est la situation financière de ${watched.name} et que représente-t-il dans nos achats ?`,
    overdue ? "Quelles actions sont en retard et qui en est responsable ?" : "Quelles actions sont ouvertes, par priorité ?",
    "Quels articles sont sous leur stock de sécurité ?",
  ].filter(Boolean) as string[];
  const suggestions = conv ? followUps.slice(0, 3) : starters.slice(0, 4);
  const returnTo = conv ? `/assistant?c=${conv.id}` : "/assistant";

  return (
    <>
      <PageHeader title="Assistant IA" description="Questions en langage naturel sur vos événements, fournisseurs, stocks, achats, analyses et actions. Réponses fondées sur vos données, avec références." />
      <Flash error={error} ok={ok} />
      {!connected && (
        <div role="status" className="mb-4 rounded-lg border border-vigilance-100 bg-vigilance-50 px-4 py-3 text-sm text-vigilance-700">
          <strong>Assistant non connecté.</strong> Aucune clé API IA n&apos;est configurée sur le serveur (ANTHROPIC_API_KEY) : aucune réponse ne peut être produite. Les conversations passées restent consultables.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <Card className="h-fit p-3">
          <Link href="/assistant" className="mb-2 block rounded-lg bg-brand-600 px-3 py-2 text-center text-sm font-medium text-white hover:bg-brand-700">Nouvelle conversation</Link>
          {conversations?.length ? (
            <ul className="space-y-0.5">
              {conversations.map((c) => (
                <li key={c.id}>
                  <Link href={`/assistant?c=${c.id}`} aria-current={c.id === conv?.id ? "page" : undefined} className={`block rounded-lg px-3 py-2 text-sm ${c.id === conv?.id ? "bg-brand-50 font-medium text-brand-700" : "text-slate-700 hover:bg-slate-50"}`}>
                    <span className="line-clamp-2">{c.title}</span>
                    <span className="block text-xs text-ink-muted">{formatDate(c.updated_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-2 text-sm text-ink-muted">Aucune conversation.</p>
          )}
        </Card>

        <div className="min-w-0 space-y-4">
          {conv && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="min-w-0 truncate font-semibold text-navy-900">{conv.title}</h2>
              <form action={deleteConversation.bind(null, conv.id)}><Button type="submit" variant="ghost">Supprimer la conversation</Button></form>
            </div>
          )}
          {(messages as Msg[] | null)?.map((m) => (
            <Card key={m.id} className={m.role === "user" ? "ml-auto max-w-3xl bg-navy-900/[0.03]" : ""}>
              <p className="mb-2 text-xs font-medium text-ink-muted">{m.role === "user" ? "Vous" : "Assistant"} · {formatDate(m.created_at)}</p>
              {m.role === "user" ? <p className="whitespace-pre-line text-sm text-slate-800">{m.content}</p> : <AssistantAnswer m={m} returnTo={returnTo} />}
            </Card>
          ))}
          {!conv && (
            <Card>
              <p className="text-sm text-slate-700">L&apos;assistant lit uniquement les données de votre organisation, en lecture seule. Il cite ses sources, distingue faits, hypothèses et estimations, et signale ce qui manque. Il ne modifie rien : les actions qu&apos;il propose ne sont créées que si vous les validez.</p>
            </Card>
          )}
          <Card id="fin">
            <AssistantComposer conversationId={conv?.id ?? null} suggestions={connected ? suggestions : []} disabled={!connected} />
          </Card>
          {connected && <p className="text-xs text-ink-muted">Modèle : {ASSISTANT_MODEL}. Réponses indicatives, à vérifier ; pas de conseil juridique.</p>}
        </div>
      </div>
    </>
  );
}
