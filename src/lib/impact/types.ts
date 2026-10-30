export type NodeType = "fournisseur" | "famille" | "produit" | "processus" | "site" | "flux";

export const NODE_TYPES: Array<{ id: NodeType; label: string; plural: string }> = [
  { id: "fournisseur", label: "Fournisseur", plural: "Fournisseurs" },
  { id: "famille", label: "Famille d'achats", plural: "Familles d'achats" },
  { id: "produit", label: "Produit", plural: "Produits" },
  { id: "processus", label: "Processus", plural: "Processus" },
  { id: "site", label: "Site", plural: "Sites" },
  { id: "flux", label: "Flux logistique", plural: "Flux logistiques" },
];
export const NODE_LABEL = Object.fromEntries(NODE_TYPES.map((t) => [t.id, t.label])) as Record<NodeType, string>;

export type MapNode = { id: string; type: NodeType; name: string; keywords: string[]; themes: string[]; owner: string | null };
export type MapLink = { from_node: string; to_node: string; relation: string };

export type Confidence = "forte" | "moyenne" | "a_verifier";

export type ImpactedNode = {
  id: string;
  type: NodeType;
  name: string;
  owner: string | null;
  confidence: Confidence;
  /** Justification lisible, avec la preuve textuelle quand il y en a une. */
  reason: string;
  evidence: string | null;
};

export type DetectedTheme = { id: string; label: string; terms: string[]; evidence: string | null };

export type SuggestedAction = { label: string; node_id: string | null };

export type ImpactAnalysis = {
  themes: DetectedTheme[];
  impacted: ImpactedNode[];
  functions: string[];
  why: string;
  actions: SuggestedAction[];
  /** Nombre d'éléments de la cartographie au moment de l'analyse. */
  map_size: number;
  version: 1;
};
