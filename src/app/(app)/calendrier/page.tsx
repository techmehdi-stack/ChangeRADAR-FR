import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireProfile } from "@/lib/supabase/server";
import { groupByMonth, type CalendarItem } from "@/lib/calendar";

export const metadata = { title: "Calendrier" };

const LEVEL: Record<string, { label: string; color: "red" | "amber" | "blue" }> = { critique: { label: "Critique", color: "red" }, eleve: { label: "Élevé", color: "amber" }, modere: { label: "Modéré", color: "blue" } };
const dayOf = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", timeZone: "UTC" });

/** Échéances à venir : entrées en vigueur des textes qui concernent l'entreprise et actions à terminer, mois par mois. */
export default async function CalendarPage() {
  const { supabase } = await requireProfile();
  const today = new Date().toISOString().slice(0, 10);
  const until = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);

  const [{ data: analyses }, { data: actions }] = await Promise.all([
    supabase.from("impact_analyses").select("id, event_id, level, external_events!inner(title, effective_at)")
      .in("level", ["critique", "eleve", "modere"]).in("match_level", ["exacte", "forte", "potentielle"]).neq("status", "ecartee")
      .gte("external_events.effective_at", today).lte("external_events.effective_at", until).limit(300),
    supabase.from("action_plans").select("id, title, due_date").in("status", ["a_traiter", "en_cours", "en_attente"]).gte("due_date", today).lte("due_date", until).limit(300),
  ]);

  const items: CalendarItem[] = [
    ...(analyses ?? []).map((a) => {
      const e = a.external_events as unknown as { title: string; effective_at: string };
      return { date: e.effective_at.slice(0, 10), title: e.title, href: `/radar/${a.event_id}`, kind: "texte" as const, level: a.level as string };
    }),
    ...(actions ?? []).map((a) => ({ date: a.due_date as string, title: a.title as string, href: `/actions/${a.id}`, kind: "action" as const, level: null })),
  ];
  const months = groupByMonth(items);

  return (
    <>
      <PageHeader title="Calendrier" description="Ce qui arrive sur les 12 prochains mois : entrées en vigueur des textes qui vous concernent et échéances de vos actions. Un e-mail vous prévient 7 jours avant les textes importants." />
      {months.length ? months.map((m) => (
        <Card key={m.key} className="mb-4">
          <h2 className="font-semibold capitalize text-navy-900">{m.label} <Badge>{m.items.length}</Badge></h2>
          <ul className="mt-1 divide-y divide-slate-100">
            {m.items.map((i) => (
              <li key={i.href + i.date} className="flex gap-3 py-2.5 text-sm">
                <span className="w-16 shrink-0 font-medium text-navy-900">{dayOf(i.date)}</span>
                <span className="min-w-0 flex-1">
                  <Link href={i.href} className="text-navy-900 hover:text-brand-700 hover:underline">{i.title}</Link>
                  <span className="mt-1 flex gap-1.5">
                    {i.kind === "action" ? <Badge>Action</Badge> : <Badge color="blue">Entrée en vigueur</Badge>}
                    {i.level && LEVEL[i.level] && <Badge color={LEVEL[i.level].color}>{LEVEL[i.level].label}</Badge>}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )) : <EmptyState title="Aucune échéance à venir">Les entrées en vigueur des textes qui vous concernent et vos actions datées apparaîtront ici.</EmptyState>}
    </>
  );
}
