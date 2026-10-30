import "server-only";
import ExcelJS from "exceljs";
import { ACTION_STATUS, PRIORITY } from "@/lib/impact/labels";
import { CATEGORY_LABEL } from "@/lib/radar/types";
import { LEVEL_LABEL, LEVELS, type Report } from "./build";

/** Neutralise les formules dans une cellule exportée (injection Excel : =, +, -, @…). */
const safe = (v: string | null | undefined) => (v == null ? null : /^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
const day = (s: string | null | undefined) => (s ? new Date(`${s.slice(0, 10)}T00:00:00Z`) : null);
const cat = (c: string) => CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL] ?? c;
const status = (s: string) => ACTION_STATUS[s as keyof typeof ACTION_STATUS]?.label ?? s;
const prio = (p: string) => PRIORITY[p as keyof typeof PRIORITY]?.label ?? p;

function sheet(wb: ExcelJS.Workbook, name: string, headers: Array<{ label: string; width: number; fmt?: string }>, rows: unknown[][]) {
  const ws = wb.addWorksheet(name);
  ws.addRow(headers.map((h) => h.label));
  ws.getRow(1).font = { bold: true };
  rows.forEach((r) => ws.addRow(r));
  headers.forEach((h, i) => {
    const col = ws.getColumn(i + 1);
    col.width = h.width;
    if (h.fmt) col.numFmt = h.fmt;
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  if (!rows.length) ws.addRow(["Aucune donnée sur la période."]);
  return ws;
}

export async function reportToXlsx(r: Report): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "ChangeRadar";
  wb.created = new Date(r.generatedAt);
  const k = r.kpis;
  const DATE = "dd/mm/yyyy";

  const s = wb.addWorksheet("Synthèse");
  s.addRow([`ChangeRadar — synthèse ${r.period.kind === "semaine" ? "hebdomadaire" : "mensuelle"}`]).font = { bold: true, size: 14 };
  s.addRow([safe(r.organization)]);
  s.addRow([r.period.label]);
  s.addRow([`Généré le ${new Date(r.generatedAt).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}`]);
  s.addRow([]);
  s.addRow(["Indicateur", "Période", "Période précédente", "Écart"]).font = { bold: true };
  const kpi = (label: string, x: { value: number; prev: number; diff: number }) => s.addRow([label, x.value, x.prev, x.diff]);
  kpi("Événements analysés", k.analysed);
  kpi("Risques élevés ou critiques", k.highCritical);
  kpi("Alertes des sources", k.newAlerts);
  kpi("Actions créées", k.actionsCreated);
  kpi("Actions terminées", k.actionsCompleted);
  s.addRow(["Fournisseurs exposés", k.exposedSuppliers]);
  s.addRow(["Signaux fournisseurs", k.supplierSignals]);
  s.addRow(["Actions ouvertes (aujourd'hui)", k.openActions]);
  s.addRow(["Actions en retard (aujourd'hui)", k.overdueActions]);
  s.addRow([]);
  s.addRow(["Répartition par niveau"]).font = { bold: true };
  LEVELS.forEach((l) => s.addRow([LEVEL_LABEL[l], r.levels[l]]));
  s.addRow([]);
  s.addRow(["Répartition par catégorie"]).font = { bold: true };
  r.categories.forEach((c) => s.addRow([cat(c.category), c.count]));
  s.addRow([]);
  s.addRow(["Méthode et limites"]).font = { bold: true };
  r.notes.forEach((n) => s.addRow([n]));
  s.getColumn(1).width = 48;
  [2, 3, 4].forEach((i) => (s.getColumn(i).width = 18));

  sheet(wb, "Évolution", [{ label: "Période (début)", width: 16, fmt: DATE }, ...LEVELS.map((l) => ({ label: LEVEL_LABEL[l], width: 12 })), { label: "Total", width: 10 }],
    r.evolution.map((e) => [day(e.start), ...LEVELS.map((l) => e[l]), LEVELS.reduce((t, l) => t + e[l], 0)]));

  sheet(wb, "Événements", [
    { label: "Score", width: 8 }, { label: "Niveau", width: 10 }, { label: "Titre", width: 80 }, { label: "Catégorie", width: 16 },
    { label: "Source", width: 14 }, { label: "Publié le", width: 12, fmt: DATE }, { label: "Correspondance", width: 15 }, { label: "Statut de l'analyse", width: 18 },
  ], r.events.map((e) => [e.score, LEVEL_LABEL[e.level], safe(e.title), cat(e.category), safe(e.source), day(e.published_at), e.match_level, e.status]));

  sheet(wb, "Fournisseurs exposés", [
    { label: "Fournisseur", width: 32 }, { label: "Pays", width: 8 }, { label: "Criticité", width: 10 }, { label: "Événements", width: 12 },
    { label: "Score max.", width: 11 }, { label: "Niveau max.", width: 12 }, { label: "Achats annuels", width: 16, fmt: '#,##0 "€"' }, { label: "Événement le plus fort", width: 70 },
  ], r.suppliers.map((x) => [safe(x.name), x.country, x.criticality, x.events, x.maxScore, LEVEL_LABEL[x.maxLevel], x.annual, safe(x.topEvent)]));

  const actionCols = [
    { label: "Action", width: 60 }, { label: "Statut", width: 12 }, { label: "Priorité", width: 10 }, { label: "Responsable", width: 26 },
    { label: "Échéance", width: 12, fmt: DATE }, { label: "Créée le", width: 12, fmt: DATE }, { label: "Terminée le", width: 12, fmt: DATE },
  ];
  const actionRow = (a: Report["overdue"][number]) => [safe(a.title), status(a.status), prio(a.priority), safe(a.owner), day(a.due_date), day(a.created_at), day(a.completed_at)];
  sheet(wb, "Actions en retard", actionCols, r.overdue.map(actionRow));
  sheet(wb, "Actions de la période", [...actionCols, { label: "Mouvement", width: 12 }], [
    ...r.created.map((a) => [...actionRow(a), "créée"]),
    ...r.completed.map((a) => [...actionRow(a), "terminée"]),
  ]);
  sheet(wb, "Signaux fournisseurs", [{ label: "Date", width: 12, fmt: DATE }, { label: "Fournisseur", width: 32 }, { label: "Signal", width: 70 }, { label: "Gravité", width: 12 }],
    r.signals.map((x) => [day(x.date), safe(x.supplier), safe(x.title), x.severity]));

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}
