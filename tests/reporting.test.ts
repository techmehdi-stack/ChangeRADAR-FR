import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import ExcelJS from "exceljs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { delta, makePeriod } from "@/lib/reporting/period";
import { buildReport } from "@/lib/reporting/build";
import { reportToXlsx } from "@/lib/reporting/export-xlsx";
import { pdfText, reportToPdf } from "@/lib/reporting/export-pdf";

describe("périodes de reporting (CDC module 6)", () => {
  it("semaine du lundi au dimanche, période précédente et 8 semaines d'historique", () => {
    const p = makePeriod("semaine", "2026-10-30", "2026-10-30");
    expect([p.start, p.end, p.prev.start, p.prev.end]).toEqual(["2026-10-26", "2026-11-02", "2026-10-19", "2026-10-26"]);
    expect(p.label).toBe("Semaine du 26/10/2026 au 01/11/2026");
    expect(p.next).toBeNull();
    expect(p.buckets).toHaveLength(8);
    expect(p.buckets.at(-1)).toMatchObject({ start: "2026-10-26", end: "2026-11-02" });
    expect(p.buckets[0].start).toBe("2026-09-07");
  });

  it("mois civil, navigation, dates futures ou invalides ramenées à aujourd'hui", () => {
    const p = makePeriod("mois", "2026-03-15", "2026-10-30");
    expect([p.start, p.end, p.prev.start, p.label]).toEqual(["2026-03-01", "2026-04-01", "2026-02-01", "Mars 2026"]);
    expect(p.next).toBe("2026-04-01");
    expect(p.buckets.map((b) => b.start)).toEqual(["2025-10-01", "2025-11-01", "2025-12-01", "2026-01-01", "2026-02-01", "2026-03-01"]);
    expect(makePeriod("mois", "2027-01-10", "2026-10-30").start).toBe("2026-10-01");
    expect(makePeriod("mois", "2026-02-30", "2026-10-30").start).toBe("2026-10-01");
    expect(makePeriod("semaine", "n'importe quoi", "2026-10-30").start).toBe("2026-10-26");
  });

  it("pas de pourcentage d'évolution sur une base vide ou trop petite", () => {
    expect(delta(3, 0)).toEqual({ diff: 3, pct: null });
    expect(delta(219, 2)).toEqual({ diff: 217, pct: null });
    expect(delta(30, 20)).toEqual({ diff: 10, pct: 50 });
  });
});

function fakeDb(rows: Record<string, unknown[]>) {
  return {
    from(table: string) {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "neq", "in", "lt", "gte", "order", "limit", "single"]) q[m] = () => q;
      q.then = (resolve: (v: unknown) => unknown) => resolve({ data: table === "organizations" ? { name: "PME =Test" } : rows[table] ?? [], error: null });
      return q;
    },
  } as unknown as SupabaseClient;
}

const ev = (id: string, published_at: string, level: string, score: number) => ({
  id: `a-${id}`, score, level, match_level: "forte", status: "automatique",
  event: { id, title: `Événement ${id} ≥ seuil`, category: "regulatory", source_id: "eurlex", published_at },
});
const SUP = "11111111-1111-4111-8111-111111111111";

async function sampleReport() {
  const db = fakeDb({
    impact_analyses: [ev("e1", "2026-10-27", "critique", 82), ev("e2", "2026-10-28", "modere", 40), ev("e3", "2026-10-20", "eleve", 60), ev("e4", "2026-09-10", "faible", 10)],
    impact_entities: [{ analysis_id: "a-e1", entity_id: SUP }, { analysis_id: "a-e2", entity_id: SUP }],
    suppliers: [{ id: SUP, name: "=HYPERLINK(\"x\")", country: "CN", criticality: "haute", annual_purchase_amount: 250000 }],
    action_plans: [
      { id: "x1", title: "Vérifier", status: "en_cours", priority: "haute", due_date: "2026-10-20", owner_id: null, created_at: "2026-10-27T09:00:00Z", completed_at: null },
      { id: "x2", title: "Clos", status: "termine", priority: "basse", due_date: null, owner_id: null, created_at: "2026-10-01T09:00:00Z", completed_at: "2026-10-29T09:00:00Z" },
    ],
    alerts: [{ created_at: "2026-10-28T10:00:00Z" }, { created_at: "2026-10-21T10:00:00Z" }, { created_at: "2026-10-22T10:00:00Z" }],
    supplier_events: [],
  });
  return buildReport(db, "org", makePeriod("semaine", "2026-10-30", "2026-10-30"), "2026-10-30");
}

describe("calcul du rapport", () => {
  it("indicateurs, comparaison, fournisseurs exposés et actions à partir des données", async () => {
    const r = await sampleReport();
    expect(r.kpis.analysed).toMatchObject({ value: 2, prev: 1, diff: 1, pct: null });
    expect(r.kpis.highCritical).toMatchObject({ value: 1, prev: 1, diff: 0 });
    expect(r.kpis.newAlerts).toMatchObject({ value: 1, prev: 2 });
    expect(r.kpis.actionsCreated.value).toBe(1);
    expect(r.kpis.actionsCompleted.value).toBe(1);
    expect(r.kpis.overdueActions).toBe(1);
    expect(r.levels).toEqual({ critique: 1, eleve: 0, modere: 1, faible: 0 });
    expect(r.events.map((e) => e.id)).toEqual(["e1", "e2"]);
    expect(r.suppliers).toEqual([expect.objectContaining({ id: SUP, events: 2, maxScore: 82, maxLevel: "critique", annual: 250000 })]);
    expect(r.evolution.at(-1)).toMatchObject({ critique: 1, modere: 1 });
    expect(r.evolution.at(-2)).toMatchObject({ eleve: 1 });
    expect(r.notes.join(" ")).toContain("Période en cours");
  });

  it("exports Excel (formules neutralisées) et PDF valides", async () => {
    const r = await sampleReport();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await reportToXlsx(r));
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Synthèse", "Évolution", "Événements", "Fournisseurs exposés", "Actions en retard", "Actions de la période", "Signaux fournisseurs"]);
    expect(wb.getWorksheet("Synthèse")!.getCell("A2").value).toBe("'PME =Test".replace("'", "")); // texte simple, ne commence pas par =
    expect(wb.getWorksheet("Fournisseurs exposés")!.getCell("A2").value).toBe("'=HYPERLINK(\"x\")");
    expect(wb.getWorksheet("Événements")!.getRow(2).getCell(1).value).toBe(82);

    const pdf = await reportToPdf(r);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(2000);
  });

  it("texte PDF : caractères hors encodage remplacés, accents conservés", () => {
    expect(pdfText("Écart ≥ 10 % → à vérifier « œuvre » 1 000 €")).toBe("Écart >= 10 % -> à vérifier « œuvre » 1 000 €");
    expect(pdfText("汉字")).toBe("??");
  });
});
