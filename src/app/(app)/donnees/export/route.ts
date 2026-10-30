import ExcelJS from "exceljs";
import { createClient } from "@/lib/supabase/server";
import { COLUMNS, TABS, display, fetchTable, isTab } from "@/lib/internal/tables";
import { TYPE_BY_ID, isDataType } from "@/lib/internal/schema";
import { allow } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/** Neutralise les formules dans une cellule exportée (injection CSV / Excel : =, +, -, @…). */
const neutralize = (s: string) => (/^[=+\-@\t\r]/.test(s) ? `'${s}` : s);

function csvLine(values: string[]) {
  return values.map((v) => (/[;"\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(";");
}

/**
 * Export des données internes (CSV ou Excel) avec les filtres de l'écran, ou modèle d'import vierge
 * (`modele=1`). Lecture via le client utilisateur : RLS, seules les données de l'organisation.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Non autorisé", { status: 401 });
  if (!(await allow("write", user.id))) return new Response("Trop de demandes", { status: 429 });

  const type = url.searchParams.get("type");
  const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
  const stamp = new Date().toISOString().slice(0, 10);

  // Modèle d'import : intitulés attendus + une ligne d'exemple vide.
  if (url.searchParams.get("modele") === "1") {
    if (!isDataType(type)) return new Response("Type inconnu", { status: 400 });
    const def = TYPE_BY_ID[type];
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(def.label.slice(0, 31));
    ws.addRow(def.fields.map((f) => f.label + (f.required ? " *" : "")));
    ws.getRow(1).font = { bold: true };
    ws.columns.forEach((c) => (c.width = 24));
    const notes = wb.addWorksheet("Aide");
    notes.addRow(["Champ", "Obligatoire", "Précision"]);
    def.fields.forEach((f) => notes.addRow([f.label, f.required ? "oui" : "non", f.hint ?? ""]));
    notes.addRow([]);
    notes.addRow([def.keyHint]);
    const buf = await wb.xlsx.writeBuffer();
    return new Response(buf, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="modele-${type}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (!isTab(type)) return new Response("Type inconnu", { status: 400 });
  const dir = url.searchParams.get("ordre");
  const { rows } = await fetchTable(supabase, type, {
    q: url.searchParams.get("q") ?? "", sort: url.searchParams.get("tri") ?? undefined, dir: dir === "desc" ? "desc" : dir === "asc" ? "asc" : undefined,
    criticality: url.searchParams.get("criticite") ?? undefined, all: true,
  });
  const cols = COLUMNS[type];
  const label = TABS.find((t) => t.id === type)!.label;
  const filename = `changeradar-${type}-${stamp}`;

  if (format === "csv") {
    const lines = [csvLine(cols.map((c) => c.label)), ...rows.map((r) => csvLine(cols.map((c) => neutralize(display(c, r[c.key])))))];
    return new Response("﻿" + lines.join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}.csv"`, "Cache-Control": "no-store" },
    });
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = "ChangeRadar";
  const ws = wb.addWorksheet(label.slice(0, 31));
  ws.addRow(cols.map((c) => c.label));
  ws.getRow(1).font = { bold: true };
  for (const r of rows) {
    ws.addRow(cols.map((c) => {
      const v = r[c.key];
      if (v === null || v === undefined) return null;
      if (c.format === "money" || c.format === "number") return Number(v);
      if (c.format === "date") return new Date(String(v));
      return neutralize(display(c, v));
    }));
  }
  cols.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.min(40, Math.max(12, c.label.length + 4));
    if (c.format === "money") col.numFmt = '#,##0.00 "€"';
    if (c.format === "date") col.numFmt = "dd/mm/yyyy";
  });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
