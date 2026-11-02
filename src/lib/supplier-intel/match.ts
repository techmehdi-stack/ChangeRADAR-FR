import { fold } from "@/lib/impact/text";
import { searchName } from "@/lib/watch/signals";

/**
 * Rapprochement titre ↔ fournisseurs (Supplier Intelligence). Un index par premier mot permet de comparer chaque
 * titre à des milliers de noms en une passe. Gestion des homonymes : un nom trop courant (« Orange », « Atlas »,
 * « Plastiques Services ») n'est retenu que si le titre contient aussi un mot de contexte du fournisseur (mot-clé,
 * secteur, famille d'achat) ; sans contexte, il est ignoré plutôt que signalé à tort.
 */

export type MatchableSupplier = {
  id: string;
  organization_id: string;
  name: string;
  aliases: string[];
  keywords: string[];
  group_name: string | null;
  sector: string | null;
  purchase_category: string | null;
};

export type NameMatch = { supplierId: string; organizationId: string; matchedName: string; via: "nom" | "marque" | "groupe"; confidence: number; status: "confirme" | "a_verifier"; reason: string };

/** Mots courants qui ne suffisent pas à identifier une entreprise. */
const COMMON = new Set([
  "orange", "total", "atlas", "alpha", "delta", "omega", "global", "general", "generale", "europe", "euro", "france", "francaise", "international", "industrie",
  "industries", "industriel", "industrielle", "plastique", "plastiques", "metal", "metaux", "service", "services", "transport", "transports", "logistique",
  "union", "nord", "sud", "ouest", "est", "centre", "atlantique", "ocean", "soleil", "avenir", "progres", "nouvelle", "nouveau", "technique", "techniques",
  "technologie", "technologies", "solutions", "systemes", "system", "systems", "energie", "energies", "distribution", "emballage", "emballages", "carton",
  "bois", "acier", "chimie", "electrique", "electronique", "mecanique", "precision", "plus", "pro", "premier", "first", "best", "star", "sun", "apple",
  "amazon", "bic", "axa", "free", "vinci", "engie", "leader", "national", "regional", "atelier", "ateliers", "fonderie", "usinage", "moulage", "decoupe",
  "the", "and", "les", "des", "du", "de", "la", "le", "et",
]);

const tokens = (s: string) => fold(s).trim().split(" ").filter(Boolean);

/** Nom trop courant pour être reconnu seul dans un titre (fonction pure, testée). */
export function isAmbiguous(name: string): boolean {
  const t = tokens(name);
  if (!t.length) return true;
  const distinctive = t.filter((w) => !COMMON.has(w) && !/^\d+$/.test(w));
  if (!distinctive.length) return true;
  return t.length === 1 && (t[0].length <= 4 || COMMON.has(t[0]));
}

type Entry = { words: string[]; supplier: MatchableSupplier; display: string; via: NameMatch["via"]; ambiguous: boolean; context: string[] };

export type NameIndex = Map<string, Entry[]>;

/** Index des noms recherchés (nom, marques et filiales, groupe), par premier mot. */
export function buildIndex(suppliers: MatchableSupplier[]): NameIndex {
  const index: NameIndex = new Map();
  for (const s of suppliers) {
    const context = [...s.keywords, s.sector ?? "", s.purchase_category ?? ""].map((x) => fold(x).trim()).filter((x) => x.length >= 4);
    const names: Array<[string, NameMatch["via"]]> = [[s.name, "nom"], ...s.aliases.map((a): [string, NameMatch["via"]] => [a, "marque"])];
    if (s.group_name) names.push([s.group_name, "groupe"]);
    const seen = new Set<string>();
    for (const [raw, via] of names) {
      const base = searchName(raw);
      if (!base || seen.has(base)) continue;
      seen.add(base);
      const words = base.split(" ");
      const list = index.get(words[0]) ?? [];
      list.push({ words, supplier: s, display: raw.trim(), via, ambiguous: isAmbiguous(base), context });
      index.set(words[0], list);
    }
  }
  return index;
}

/** Fournisseurs cités dans un titre (fonction pure, testée) ; un seul rapprochement par fournisseur, le plus sûr. */
export function matchTitle(title: string, index: NameIndex): NameMatch[] {
  const t = tokens(title);
  const folded = ` ${t.join(" ")} `;
  const best = new Map<string, NameMatch>();
  for (let i = 0; i < t.length; i++) {
    for (const e of index.get(t[i]) ?? []) {
      if (!e.words.every((w, k) => t[i + k] === w)) continue;
      const contextHit = e.context.find((c) => folded.includes(` ${c} `) || folded.includes(` ${c}s `));
      if (e.ambiguous && !contextHit) continue;
      let confidence = e.via === "nom" ? 85 : e.via === "marque" ? 75 : 55;
      if (e.ambiguous) confidence = 60;
      if (contextHit) confidence = Math.min(95, confidence + 10);
      const status: NameMatch["status"] = e.via === "groupe" || e.ambiguous ? "a_verifier" : "confirme";
      const reason = e.via === "groupe"
        ? `Le titre cite le groupe « ${e.display} » auquel appartient le fournisseur : l'information peut concerner une autre entité du groupe.`
        : `Le titre cite « ${e.display} »${e.via === "marque" ? " (marque ou filiale déclarée)" : ""}${contextHit ? `, avec le mot de contexte « ${contextHit} »` : ""}.`;
      const m: NameMatch = { supplierId: e.supplier.id, organizationId: e.supplier.organization_id, matchedName: e.display, via: e.via, confidence, status, reason };
      const prev = best.get(e.supplier.id);
      if (!prev || prev.confidence < m.confidence) best.set(e.supplier.id, m);
    }
  }
  return [...best.values()];
}
