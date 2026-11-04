export type CalendarItem = { date: string; title: string; href: string; kind: "texte" | "action"; level: string | null };
export type CalendarMonth = { key: string; label: string; items: CalendarItem[] };

/** Échéances regroupées par mois (fonction pure, testée) : dates croissantes, sans doublon de lien à la même date. */
export function groupByMonth(items: CalendarItem[]): CalendarMonth[] {
  const seen = new Set<string>();
  const months = new Map<string, CalendarMonth>();
  for (const i of [...items].sort((a, b) => a.date.localeCompare(b.date))) {
    const id = `${i.href}|${i.date}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const key = i.date.slice(0, 7);
    const m = months.get(key) ?? { key, label: new Date(`${key}-01T12:00:00Z`).toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }), items: [] };
    m.items.push(i);
    months.set(key, m);
  }
  return [...months.values()];
}
