import "server-only";
import ExcelJS from "exceljs";
import { parseCsv } from "@/lib/impact/csv";

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 5000;
const MAX_COLS = 60;

export type Sheet = { headers: string[]; rows: string[][]; sheetName?: string };

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("result" in v && v.result !== undefined) return cellText(v.result as ExcelJS.CellValue); // formule
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    if ("error" in v) return "";
    return "";
  }
  return String(v);
}

/**
 * Lit un fichier CSV ou Excel (.xlsx) importé. Les valeurs sont renvoyées en texte : le typage
 * est fait ensuite, champ par champ, pour pouvoir signaler précisément chaque erreur.
 * Les fichiers sont des données non fiables : taille, lignes et colonnes sont bornées.
 */
export async function readSpreadsheet(file: File): Promise<Sheet> {
  if (file.size > MAX_FILE_BYTES) throw new Error("Fichier trop volumineux (5 Mo maximum).");
  const name = file.name.toLowerCase();
  let table: string[][];
  let sheetName: string | undefined;

  if (name.endsWith(".xlsx")) {
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(await file.arrayBuffer());
    } catch {
      throw new Error("Fichier Excel illisible ou protégé par mot de passe.");
    }
    const ws = wb.worksheets.find((w) => w.actualRowCount > 0);
    if (!ws) throw new Error("Le classeur ne contient aucune feuille remplie.");
    sheetName = ws.name;
    if (ws.actualRowCount > MAX_ROWS + 1) throw new Error(`Trop de lignes (${ws.actualRowCount - 1}) : ${MAX_ROWS} maximum par import.`);
    table = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const values: string[] = [];
      for (let c = 1; c <= Math.min(ws.actualColumnCount, MAX_COLS); c++) values.push(cellText(row.getCell(c).value).trim());
      table.push(values);
    });
  } else if (name.endsWith(".csv") || name.endsWith(".txt")) {
    table = parseCsv(await file.text()).map((r) => r.slice(0, MAX_COLS));
  } else if (name.endsWith(".xls")) {
    throw new Error("Ancien format Excel (.xls) : enregistrez le fichier au format .xlsx ou CSV.");
  } else {
    throw new Error("Format non pris en charge : fichier .xlsx ou .csv attendu.");
  }

  const nonEmpty = table.filter((r) => r.some((v) => v !== ""));
  if (nonEmpty.length < 2) throw new Error("Le fichier doit contenir une ligne d'en-têtes et au moins une ligne de données.");
  if (nonEmpty.length > MAX_ROWS + 1) throw new Error(`Trop de lignes (${nonEmpty.length - 1}) : ${MAX_ROWS} maximum par import.`);
  const width = Math.max(...nonEmpty.map((r) => r.length));
  const headers = Array.from({ length: width }, (_, i) => (nonEmpty[0][i] ?? "").trim() || `Colonne ${i + 1}`);
  const rows = nonEmpty.slice(1).map((r) => Array.from({ length: width }, (_, i) => (r[i] ?? "").slice(0, 500)));
  return { headers, rows, sheetName };
}
