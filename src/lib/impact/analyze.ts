import { THEMES, THEME_BY_ID } from "./themes";
import { excerptAround, fold, hasTerm, significantWords } from "./text";
import { NODE_LABEL, type Confidence, type DetectedTheme, type ImpactAnalysis, type ImpactedNode, type MapLink, type MapNode, type NodeType, type SuggestedAction } from "./types";

const TYPE_ORDER: NodeType[] = ["famille", "produit", "processus", "fournisseur", "site", "flux"];
const RANK: Record<Confidence, number> = { forte: 0, moyenne: 1, a_verifier: 2 };
const MAX_IMPACTED = 40;
const MAX_ACTIONS = 8;

/** Thèmes opérationnels présents dans le texte du changement, avec le passage qui le montre. */
export function detectThemes(changeText: string): DetectedTheme[] {
  const folded = fold(changeText);
  return THEMES.flatMap((t) => {
    const hits = t.terms.filter((term) => hasTerm(folded, term));
    if (!hits.length) return [];
    return [{ id: t.id, label: t.label, terms: hits, evidence: excerptAround(changeText, hits[0]) }];
  });
}

/** Thèmes probables d'un élément d'après son nom et ses mots-clés (proposés à l'import, modifiables). */
export function inferThemes(name: string, keywords: string[] = []): string[] {
  const folded = fold([name, ...keywords].join(" "));
  return THEMES.filter((t) => t.terms.some((term) => hasTerm(folded, term))).map((t) => t.id);
}

/**
 * Analyse d'impact : rapproche le texte d'un changement de la cartographie de l'entreprise.
 *  1. mention directe d'un élément (nom ou mot-clé)   → confiance forte, preuve citée ;
 *  2. thème du changement = thème de l'élément        → confiance moyenne ;
 *  3. élément relié (fournisseur, site, flux…) aux    → « à vérifier » : où regarder ensuite.
 *     éléments précédents dans la cartographie
 * Le résultat désigne des pistes à examiner, jamais une conclusion.
 */
export function analyzeImpact(changeText: string, nodes: MapNode[], links: MapLink[]): ImpactAnalysis {
  const folded = fold(changeText);
  const themes = detectThemes(changeText);
  const themeIds = new Set(themes.map((t) => t.id));
  const found = new Map<string, ImpactedNode>();
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const add = (n: MapNode, confidence: Confidence, reason: string, evidence: string | null) => {
    const prev = found.get(n.id);
    if (prev && RANK[prev.confidence] <= RANK[confidence]) return;
    found.set(n.id, { id: n.id, type: n.type, name: n.name, owner: n.owner, confidence, reason, evidence });
  };

  // 1. Mentions directes.
  for (const n of nodes) {
    const candidates = [n.name, ...n.keywords];
    const term = candidates.find((c) => fold(c).trim().length >= 4 && hasTerm(folded, c));
    if (term) {
      add(n, "forte", `Mentionné dans le texte : « ${term} »`, excerptAround(changeText, term));
      continue;
    }
    // Nom composé (« Emballages carton ondulé ») : au moins deux mots significatifs présents.
    const words = significantWords(n.name).filter((w) => hasTerm(folded, w));
    if (words.length >= 2) add(n, "forte", `Termes du nom retrouvés dans le texte : ${words.join(", ")}`, excerptAround(changeText, words[0]));
  }

  // 2. Rapprochement thématique.
  for (const n of nodes) {
    const shared = n.themes.filter((t) => themeIds.has(t));
    if (!shared.length) continue;
    const t = themes.find((x) => x.id === shared[0])!;
    add(n, "moyenne", `Thème « ${t.label} » détecté dans le changement (${t.terms.slice(0, 3).join(", ")})`, t.evidence);
  }

  // 3. Propagation dans la cartographie (2 niveaux) : où regarder ensuite.
  const neighbours = new Map<string, Array<{ id: string; relation: string }>>();
  for (const l of links) {
    (neighbours.get(l.from_node) ?? neighbours.set(l.from_node, []).get(l.from_node)!).push({ id: l.to_node, relation: l.relation });
    (neighbours.get(l.to_node) ?? neighbours.set(l.to_node, []).get(l.to_node)!).push({ id: l.from_node, relation: l.relation });
  }
  let frontier = [...found.keys()];
  for (let depth = 0; depth < 2 && frontier.length; depth++) {
    const next: string[] = [];
    for (const id of frontier) {
      const origin = byId.get(id)!;
      for (const nb of neighbours.get(id) ?? []) {
        const n = byId.get(nb.id);
        if (!n || found.has(n.id)) continue;
        add(n, "a_verifier", `Lié à ${NODE_LABEL[origin.type].toLowerCase()} « ${origin.name} » dans votre cartographie`, null);
        next.push(n.id);
      }
    }
    frontier = next;
  }

  const impacted = [...found.values()]
    .sort((a, b) => RANK[a.confidence] - RANK[b.confidence] || TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name, "fr"))
    .slice(0, MAX_IMPACTED);

  const functions = [...new Set([...themes.flatMap((t) => THEME_BY_ID[t.id].functions), ...impacted.map((i) => i.owner).filter((o): o is string => !!o)])];

  return {
    themes,
    impacted,
    functions,
    why: explain(themes, impacted, nodes.length),
    actions: suggestActions(themes, impacted),
    map_size: nodes.length,
    version: 1,
  };
}

function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

function explain(themes: DetectedTheme[], impacted: ImpactedNode[], mapSize: number): string {
  if (mapSize === 0) {
    return "Votre cartographie est vide : importez vos fournisseurs, familles d'achats, processus et sites pour savoir où regarder dans l'entreprise.";
  }
  if (!impacted.length) {
    return themes.length
      ? `Le changement porte sur : ${themes.map((t) => t.label.toLowerCase()).join(", ")}. Aucun élément de votre cartographie n'y est rattaché : vérifiez si elle est complète.`
      : "Aucun lien n'a été trouvé entre ce changement et votre cartographie. Une lecture humaine reste nécessaire pour confirmer l'absence d'impact.";
  }
  const direct = impacted.filter((i) => i.confidence !== "a_verifier");
  const suppliers = impacted.filter((i) => i.type === "fournisseur").length;
  const parts = [
    themes.length ? `Le changement porte sur : ${themes.map((t) => t.label.toLowerCase()).join(", ")}.` : "",
    `Il recoupe ${plural(direct.length, "élément", "éléments")} de votre cartographie`,
    suppliers ? ` et peut concerner ${plural(suppliers, "fournisseur", "fournisseurs")}.` : ".",
  ];
  return parts.join(" ").replace(/\s+\./g, ".").trim();
}

function suggestActions(themes: DetectedTheme[], impacted: ImpactedNode[]): SuggestedAction[] {
  const actions: SuggestedAction[] = [];
  const seen = new Set<string>();
  for (const t of themes) {
    const theme = THEME_BY_ID[t.id];
    const targets = impacted.filter((i) => theme.lookAt.includes(i.type)).slice(0, 3);
    for (const target of targets) {
      const label = theme.check.replace("{cible}", `« ${target.name} »`);
      if (seen.has(label)) continue;
      seen.add(label);
      actions.push({ label, node_id: target.id });
    }
  }
  // Éléments cités directement sans thème reconnu : vérification générique.
  for (const i of impacted.filter((x) => x.confidence === "forte")) {
    const label = `Analyser l'effet du changement sur ${NODE_LABEL[i.type].toLowerCase()} « ${i.name} ».`;
    if (actions.some((a) => a.node_id === i.id) || seen.has(label)) continue;
    seen.add(label);
    actions.push({ label, node_id: i.id });
  }
  return [
    ...actions.slice(0, MAX_ACTIONS - 1),
    { label: "Lire le texte officiel et confirmer (ou écarter) l'impact pour l'entreprise.", node_id: null },
  ];
}
