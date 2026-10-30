import { fold } from "./text";
import type { NodeType } from "./types";

/** Lecture CSV tolérante (export Excel) : séparateur « ; » ou « , », guillemets, BOM, fins de ligne Windows. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^﻿/, "");
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some((v) => v !== ""));
}

/** Colonnes reconnues (en-têtes insensibles à la casse et aux accents). */
const COLUMNS: Record<string, string[]> = {
  fournisseur: ["fournisseur", "sous traitant", "supplier", "raison sociale"],
  siren: ["siren", "siret"],
  famille: ["famille", "famille achat", "famille d achats", "famille achats", "categorie achat", "categorie"],
  produit: ["produit", "article", "reference", "composant"],
  processus: ["processus", "procede", "activite", "operation"],
  site: ["site", "usine", "etablissement", "lieu"],
  flux: ["flux", "flux logistique", "transport", "mode de transport"],
  responsable: ["responsable", "fonction", "owner", "pilote"],
};

export type MapRow = Partial<Record<keyof typeof COLUMNS, string>>;

export function mapRows(rows: string[][]): { rows: MapRow[]; errors: string[]; recognized: string[] } {
  if (!rows.length) return { rows: [], errors: ["Fichier vide."], recognized: [] };
  const header = rows[0].map((h) => fold(h).trim());
  const index: Partial<Record<keyof typeof COLUMNS, number>> = {};
  for (const [key, aliases] of Object.entries(COLUMNS) as Array<[keyof typeof COLUMNS, string[]]>) {
    const i = header.findIndex((h) => aliases.includes(h));
    if (i >= 0) index[key] = i;
  }
  const recognized = Object.keys(index);
  const structural = recognized.filter((k) => k !== "siren" && k !== "responsable");
  if (structural.length < 2) {
    return { rows: [], errors: ["En-têtes non reconnus : il faut au moins deux colonnes parmi fournisseur, famille, produit, processus, site, flux."], recognized };
  }
  const errors: string[] = [];
  const out: MapRow[] = [];
  rows.slice(1).forEach((r, n) => {
    const row: MapRow = {};
    for (const [key, i] of Object.entries(index) as Array<[keyof typeof COLUMNS, number]>) {
      const v = (r[i] ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
      if (v) row[key] = v;
    }
    if (row.siren) {
      const digits = row.siren.replace(/\D/g, "").slice(0, 9);
      if (digits.length === 9) row.siren = digits;
      else { errors.push(`Ligne ${n + 2} : SIREN « ${row.siren} » ignoré (9 chiffres attendus).`); delete row.siren; }
    }
    if (Object.keys(row).filter((k) => k !== "siren" && k !== "responsable").length) out.push(row);
  });
  return { rows: out, errors, recognized };
}

export type PlannedNode = { type: NodeType; name: string; siren?: string; owner?: string };
export type PlannedLink = { from: { type: NodeType; name: string }; to: { type: NodeType; name: string }; relation: string };

export const nameKey = (s: string) => fold(s).trim();

/**
 * Transforme chaque ligne en une chaîne de dépendances :
 * fournisseur → fournit → famille → entre dans → produit → fabriqué par → processus → réalisé sur → site,
 * et fournisseur → expédie via → flux → dessert → site.
 */
export function planImport(rows: MapRow[]): { nodes: PlannedNode[]; links: PlannedLink[] } {
  const nodes = new Map<string, PlannedNode>();
  const links = new Map<string, PlannedLink>();
  const node = (type: NodeType, name?: string, extra: Partial<PlannedNode> = {}) => {
    if (!name) return null;
    const key = `${type}:${nameKey(name)}`;
    const existing = nodes.get(key);
    if (existing) Object.assign(existing, Object.fromEntries(Object.entries(extra).filter(([, v]) => v)));
    else nodes.set(key, { type, name, ...extra });
    return { type, name: nodes.get(key)!.name };
  };
  const link = (from: { type: NodeType; name: string } | null, to: { type: NodeType; name: string } | null, relation: string) => {
    if (!from || !to) return;
    links.set(`${from.type}:${nameKey(from.name)}>${to.type}:${nameKey(to.name)}:${relation}`, { from, to, relation });
  };

  for (const r of rows) {
    const f = node("fournisseur", r.fournisseur, { siren: r.siren });
    const fam = node("famille", r.famille);
    const prod = node("produit", r.produit);
    const proc = node("processus", r.processus, { owner: r.responsable });
    const site = node("site", r.site);
    const flux = node("flux", r.flux);
    link(f, fam ?? prod ?? proc, fam ? "fournit" : prod ? "fournit" : "intervient sur");
    link(fam, prod ?? proc, prod ? "entre dans" : "utilisée par");
    link(prod, proc, "fabriqué par");
    link(proc ?? prod ?? fam, site, "réalisé sur");
    link(f, flux, "expédie via");
    link(flux, site, "dessert");
  }
  return { nodes: [...nodes.values()], links: [...links.values()] };
}
