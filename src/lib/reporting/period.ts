/** Périodes de reporting (CDC module 6) : semaine du lundi au dimanche, ou mois civil. Dates AAAA-MM-JJ. */
export type PeriodKind = "semaine" | "mois";
export type Range = { start: string; end: string }; // end exclu
export type Bucket = Range & { label: string };
export type Period = Range & { kind: PeriodKind; label: string; short: string; prev: Range; next: string | null; prevRef: string; buckets: Bucket[] };

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const iso = (d: Date) => d.toISOString().slice(0, 10);
const utc = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => { const d = utc(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
const addMonths = (s: string, n: number) => { const d = utc(s); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); return iso(d); };
const fr = (s: string) => utc(s).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
const frShort = (s: string) => utc(s).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });

export const isPeriodKind = (v: unknown): v is PeriodKind => v === "semaine" || v === "mois";
export const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v).getTime()) && iso(utc(v)) === v;

function weekStart(s: string) {
  const d = utc(s);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return iso(d);
}
const monthStart = (s: string) => `${s.slice(0, 7)}-01`;
const monthLabel = (s: string) => `${MONTHS[utc(s).getUTCMonth()]} ${utc(s).getUTCFullYear()}`;

/**
 * Période contenant la date de référence (par défaut aujourd'hui), la période précédente pour
 * comparaison, et l'historique servant au graphique d'évolution (8 semaines ou 6 mois).
 * Une période future est ramenée à la période en cours.
 */
export function makePeriod(kind: PeriodKind, ref: string | null | undefined, today: string): Period {
  const r = isIsoDate(ref) && ref <= today ? ref : today;
  if (kind === "semaine") {
    const start = weekStart(r);
    const end = addDays(start, 7);
    const prevStart = addDays(start, -7);
    const buckets = Array.from({ length: 8 }, (_, i) => {
      const s = addDays(start, -7 * (7 - i));
      return { start: s, end: addDays(s, 7), label: frShort(s) };
    });
    return {
      kind, start, end, prev: { start: prevStart, end: start }, prevRef: prevStart, next: end <= today ? end : null, buckets,
      label: `Semaine du ${fr(start)} au ${fr(addDays(end, -1))}`, short: `semaine-${start}`,
    };
  }
  const start = monthStart(r);
  const end = addMonths(start, 1);
  const prevStart = addMonths(start, -1);
  const buckets = Array.from({ length: 6 }, (_, i) => {
    const s = addMonths(start, -(5 - i));
    return { start: s, end: addMonths(s, 1), label: MONTHS_SHORT[utc(s).getUTCMonth()] };
  });
  const label = monthLabel(start);
  return {
    kind, start, end, prev: { start: prevStart, end: start }, prevRef: prevStart, next: end <= today ? end : null, buckets,
    label: label[0].toUpperCase() + label.slice(1), short: `mois-${start.slice(0, 7)}`,
  };
}

export const inRange = (d: string | null | undefined, r: Range) => !!d && d.slice(0, 10) >= r.start && d.slice(0, 10) < r.end;

/**
 * Évolution en pourcentage, seulement si la période précédente compte au moins 10 éléments : sur de
 * petits volumes (ou au démarrage de la collecte), un pourcentage serait trompeur ; l'écart brut suffit.
 */
export const MIN_BASE_FOR_PCT = 10;
export function delta(current: number, previous: number): { diff: number; pct: number | null } {
  return { diff: current - previous, pct: previous >= MIN_BASE_FOR_PCT ? Math.round(((current - previous) / previous) * 100) : null };
}
