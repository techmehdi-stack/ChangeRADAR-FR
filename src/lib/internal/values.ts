import { fold } from "@/lib/impact/text";
import { COUNTRIES } from "@/lib/labels";
import { isValidSiren } from "@/lib/suppliers/sources";
import type { FieldKind } from "./schema";

export type Parsed = { ok: true; value: string | number | null; warning?: string } | { ok: false; error: string };

const ok = (value: string | number | null, warning?: string): Parsed => ({ ok: true, value, warning });
const fail = (error: string): Parsed => ({ ok: false, error });

/** Nombres « à la française » ou anglo-saxons : 1 234,56 · 1.234,56 · 1,234.56 · 12 % · 3 400 € */
export function parseNumber(raw: string): number | null {
  let s = raw.replace(/[\s  €$£%]/g, "").replace(/EUR$/i, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // Le dernier séparateur est le séparateur décimal.
    s = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma > -1) {
    // « 1,234 » ambigu : virgule décimale (usage français) sauf groupes de milliers multiples (1,234,567).
    s = (s.match(/,/g)?.length ?? 0) > 1 ? s.replace(/,/g, "") : s.replace(",", ".");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Dates : JJ/MM/AAAA, JJ-MM-AA, AAAA-MM-JJ, numéro de série Excel, date ISO. Renvoie AAAA-MM-JJ. */
export function parseDate(raw: string): string | null {
  const s = raw.trim();
  let y: number, m: number, d: number;
  let match = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if ((match = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/))) {
    [d, m, y] = [Number(match[1]), Number(match[2]), Number(match[3])];
    if (y < 100) y += 2000;
  } else if (/^\d{5}(\.\d+)?$/.test(s)) {
    // Numéro de série Excel (jours depuis le 30/12/1899).
    const date = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86_400_000);
    return date.toISOString().slice(0, 10);
  } else return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d || y < 1990 || y > 2100) return null;
  return date.toISOString().slice(0, 10);
}

const COUNTRY_ALIASES: Record<string, string> = {
  ...Object.fromEntries(COUNTRIES.map((c) => [fold(c.label).trim(), c.code])),
  germany: "DE", spain: "ES", italy: "IT", "united kingdom": "GB", uk: "GB", "royaume uni": "GB", angleterre: "GB",
  "united states": "US", usa: "US", "etats unis": "US", china: "CN", netherlands: "NL", "pays bas": "NL", hollande: "NL",
  belgium: "BE", switzerland: "CH", poland: "PL", portugal: "PT", morocco: "MA", tunisia: "TN", turkey: "TR", turquie: "TR",
  japan: "JP", india: "IN", korea: "KR", "coree": "KR", "czech republic": "CZ", "republique tcheque": "CZ", romania: "RO",
  autriche: "AT", austria: "AT", suede: "SE", sweden: "SE", danemark: "DK", denmark: "DK", finlande: "FI", finland: "FI",
  norvege: "NO", norway: "NO", irlande: "IE", ireland: "IE", hongrie: "HU", hungary: "HU", slovaquie: "SK", slovenie: "SI",
  bulgarie: "BG", grece: "GR", greece: "GR", vietnam: "VN", "viet nam": "VN", thailande: "TH", thailand: "TH", taiwan: "TW",
  indonesie: "ID", malaisie: "MY", singapour: "SG", algerie: "DZ", egypte: "EG", "afrique du sud": "ZA", australie: "AU",
};

export function parseCountry(raw: string): string | null {
  const s = raw.trim();
  if (/^[A-Za-z]{2}$/.test(s)) return s.toUpperCase();
  return COUNTRY_ALIASES[fold(s).trim()] ?? null;
}

const CRITICALITY: Record<string, "faible" | "moyenne" | "haute"> = {
  faible: "faible", basse: "faible", low: "faible", "1": "faible", c: "faible", mineure: "faible",
  moyenne: "moyenne", moyen: "moyenne", medium: "moyenne", normale: "moyenne", "2": "moyenne", b: "moyenne",
  haute: "haute", eleve: "haute", elevee: "haute", forte: "haute", high: "haute", critique: "haute", critical: "haute", "3": "haute", a: "haute", majeure: "haute",
};
const STRATEGIC: Record<string, "strategique" | "important" | "standard"> = {
  strategique: "strategique", strategic: "strategique", oui: "strategique", yes: "strategique", cle: "strategique", "fournisseur cle": "strategique",
  important: "important", preferentiel: "important", prefere: "important",
  standard: "standard", non: "standard", no: "standard", normal: "standard", occasionnel: "standard",
};

/** Convertit une cellule selon le type du champ. Une valeur vide donne null (le contrôle « obligatoire » est fait à part). */
export function parseValue(raw: unknown, kind: FieldKind): Parsed {
  const s = raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw ?? "").trim();
  if (!s) return ok(null);
  switch (kind) {
    case "text":
      return s.length > 200 ? ok(s.slice(0, 200), "Texte tronqué à 200 caractères") : ok(s);
    case "number": {
      const n = parseNumber(s);
      return n === null ? fail(`« ${s} » n'est pas un nombre`) : n < 0 ? fail(`Valeur négative non admise (${s})`) : ok(n);
    }
    case "integer": {
      const n = parseNumber(s);
      if (n === null || n < 0) return fail(`« ${s} » n'est pas un nombre entier positif`);
      return Number.isInteger(n) ? ok(n) : ok(Math.round(n), `${s} arrondi à ${Math.round(n)}`);
    }
    case "date": {
      const d = parseDate(s);
      return d ? ok(d) : fail(`Date non reconnue : « ${s} » (attendu JJ/MM/AAAA)`);
    }
    case "country": {
      const c = parseCountry(s);
      return c ? ok(c) : ok(null, `Pays non reconnu (« ${s} ») : laissé vide`);
    }
    case "siren": {
      const digits = s.replace(/\D/g, "").slice(0, 9);
      return isValidSiren(digits) ? ok(digits) : ok(null, `SIREN invalide (« ${s} ») : ignoré`);
    }
    case "criticality": {
      const v = CRITICALITY[fold(s).trim()];
      return v ? ok(v) : ok(null, `Criticité non reconnue (« ${s} ») : valeur par défaut`);
    }
    case "list": {
      // Valeurs séparées par « ; », « | » ou un retour à la ligne (la virgule est fréquente dans les raisons sociales).
      const items = [...new Set(s.split(/[;|\n]+/).map((x) => x.trim().slice(0, 80)).filter(Boolean))];
      return items.length > 20 ? ok(items.slice(0, 20).join("; "), "20 valeurs au plus : la suite est ignorée") : ok(items.join("; "));
    }
    case "yesno": {
      const v = fold(s).trim();
      if (["oui", "o", "yes", "y", "1", "x", "vrai", "true"].includes(v)) return ok("oui");
      if (["non", "n", "no", "0", "faux", "false"].includes(v)) return ok("non");
      return ok(null, `Valeur non reconnue (« ${s} ») : attendu oui ou non`);
    }
    case "strategic": {
      const v = STRATEGIC[fold(s).trim()];
      return v ? ok(v) : ok(null, `Statut stratégique non reconnu (« ${s} ») : « standard »`);
    }
  }
}
