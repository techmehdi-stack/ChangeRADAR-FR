import { fold } from "@/lib/impact/text";
import { TYPE_BY_ID, type DataType } from "./schema";
import { parseValue } from "./values";

/** Clé de comparaison identique à celle de la base (minuscules, espaces normalisés, accents conservés). */
export const keyOf = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

export type Mapping = Record<string, number | null>;
export type Mode = "create_only" | "create_update";
export type RowAction = "create" | "update" | "skip" | "reject";

export type PreviewRow = {
  line: number;
  values: Record<string, string | number | null>;
  action: RowAction;
  errors: string[];
  warnings: string[];
};

export type Preview = {
  rows: PreviewRow[];
  counts: Record<RowAction, number>;
  unmappedRequired: string[];
};

/** Connaissance de l'existant, utilisée pour distinguer création, mise à jour et doublon. */
export type Existing = {
  supplierRefs: Set<string>;
  supplierNames: Set<string>;
  productRefs: Set<string>;
  siteNames: Set<string>;
  stockKeys: Set<string>;
  purchaseKeys: Set<string>;
};

export const emptyExisting = (): Existing => ({
  supplierRefs: new Set(), supplierNames: new Set(), productRefs: new Set(), siteNames: new Set(), stockKeys: new Set(), purchaseKeys: new Set(),
});

/** Associe automatiquement chaque champ attendu à une colonne du fichier (chaque colonne au plus une fois). */
export function autoMap(type: DataType, headers: string[]): Mapping {
  const folded = headers.map((h) => fold(h).trim());
  const used = new Set<number>();
  const mapping: Mapping = {};
  const fields = TYPE_BY_ID[type].fields;
  // 1er passage : correspondance exacte ; 2e passage : l'en-tête commence par un alias.
  for (const pass of ["exact", "prefix"] as const) {
    for (const f of fields) {
      if (mapping[f.key] != null) continue;
      const idx = folded.findIndex((h, i) => !used.has(i) && f.aliases.some((a) => (pass === "exact" ? h === a : h.startsWith(a + " ") || h.startsWith(a + "("))));
      if (idx >= 0) {
        mapping[f.key] = idx;
        used.add(idx);
      }
    }
  }
  for (const f of fields) if (!(f.key in mapping)) mapping[f.key] = null;
  return mapping;
}

/** Les deux formes sous lesquelles un fournisseur peut être désigné (identifiant ou raison sociale). */
function supplierKnown(value: string, ex: Existing) {
  return ex.supplierRefs.has(keyOf(value)) || ex.supplierNames.has(keyOf(value));
}

/**
 * Contrôle complet d'un import, sans rien écrire : types, champs obligatoires, doublons dans le
 * fichier, existence en base (création ou mise à jour), références vers d'autres données.
 */
export function validateRows(type: DataType, rows: string[][], mapping: Mapping, existing: Existing, mode: Mode, today = new Date().toISOString().slice(0, 10)): Preview {
  const def = TYPE_BY_ID[type];
  const unmappedRequired = def.fields.filter((f) => f.required && mapping[f.key] == null).map((f) => f.label);
  const seen = new Map<string, number>();
  const out: PreviewRow[] = [];

  rows.forEach((raw, i) => {
    const line = i + 2; // ligne 1 = en-têtes
    const values: PreviewRow["values"] = {};
    const errors: string[] = [];
    const warnings: string[] = [];

    for (const f of def.fields) {
      const idx = mapping[f.key];
      const cell = idx == null ? "" : raw[idx] ?? "";
      const p = parseValue(cell, f.kind);
      if (!p.ok) errors.push(`${f.label} : ${p.error}`);
      else {
        values[f.key] = p.value;
        if (p.warning) warnings.push(`${f.label} : ${p.warning}`);
      }
      if (f.required && (values[f.key] === null || values[f.key] === undefined) && !errors.some((e) => e.startsWith(f.label))) {
        errors.push(`${f.label} manquant(e)`);
      }
    }
    if (type === "stocks" && values.snapshot_date == null) values.snapshot_date = today;

    // Clé d'unicité et existence
    let key = "";
    let exists = false;
    const s = (k: string) => (values[k] == null ? "" : String(values[k]));
    switch (type) {
      case "fournisseurs":
        key = s("external_reference") ? `ref:${keyOf(s("external_reference"))}` : `name:${keyOf(s("name"))}`;
        exists = s("external_reference") ? existing.supplierRefs.has(keyOf(s("external_reference"))) : existing.supplierNames.has(keyOf(s("name")));
        break;
      case "articles":
        key = keyOf(s("reference"));
        exists = existing.productRefs.has(key);
        for (const k of ["primary_supplier", "secondary_supplier"] as const) {
          if (s(k) && !supplierKnown(s(k), existing)) warnings.push(`Fournisseur « ${s(k)} » inconnu : importez-le d'abord pour créer le lien`);
        }
        break;
      case "sites":
        key = keyOf(s("name"));
        exists = existing.siteNames.has(key);
        break;
      case "stocks":
        key = `${keyOf(s("reference"))}|${keyOf(s("site"))}|${s("snapshot_date")}`;
        exists = existing.stockKeys.has(key);
        if (s("reference") && !existing.productRefs.has(keyOf(s("reference")))) errors.push(`Article « ${s("reference")} » inconnu : importez d'abord vos articles`);
        if (s("site") && !existing.siteNames.has(keyOf(s("site")))) warnings.push(`Site « ${s("site")} » inconnu : il sera créé`);
        if (typeof values.safety_stock === "number" && typeof values.available_quantity === "number" && values.available_quantity < values.safety_stock) {
          warnings.push("Stock disponible inférieur au stock de sécurité");
        }
        break;
      case "achats":
        key = `${keyOf(s("supplier"))}|${keyOf(s("reference"))}|${s("purchase_date")}|${s("amount")}`;
        exists = existing.purchaseKeys.has(key);
        if (s("supplier") && !supplierKnown(s("supplier"), existing)) errors.push(`Fournisseur « ${s("supplier")} » inconnu : importez d'abord vos fournisseurs`);
        if (s("reference") && !existing.productRefs.has(keyOf(s("reference")))) warnings.push(`Article « ${s("reference")} » inconnu : achat enregistré sans article`);
        if (s("site") && !existing.siteNames.has(keyOf(s("site")))) warnings.push(`Site « ${s("site")} » inconnu : il sera créé`);
        break;
    }

    let action: RowAction;
    if (errors.length) action = "reject";
    else if (seen.has(key)) {
      errors.push(`Doublon de la ligne ${seen.get(key)} dans le fichier`);
      action = "reject";
    } else if (exists) {
      // Un achat identique déjà enregistré n'est jamais réimporté ; ailleurs, la mise à jour doit être choisie explicitement.
      action = type === "achats" ? "skip" : mode === "create_update" ? "update" : "skip";
      if (type === "achats") warnings.push("Achat identique déjà enregistré : ignoré");
      else if (mode === "create_only") warnings.push("Existe déjà : ignoré (choisissez « Créer et mettre à jour » pour le modifier)");
    } else action = "create";
    if (!errors.length) seen.set(key, line);

    out.push({ line, values, action, errors, warnings });
  });

  const counts: Record<RowAction, number> = { create: 0, update: 0, skip: 0, reject: 0 };
  out.forEach((r) => (counts[r.action] += 1));
  return { rows: out, counts, unmappedRequired };
}
