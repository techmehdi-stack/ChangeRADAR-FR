import { GUIDE_SECTORS } from "@/lib/guide-sectors";

/**
 * Éditions de la lettre de veille par secteur (30/11/2026). Un abonné qui indique son activité reçoit la même lettre,
 * réordonnée pour lui : ses matières d'abord (prix), les thèmes de textes dans l'ordre utile à son métier, les échéances
 * des guides de son secteur en premier. Aucun texte n'est rédigé : seulement un choix et un ordre sur les mêmes données.
 * Les identifiants sont ceux des métiers des guides (src/lib/guide-sectors.ts), pour réutiliser leurs guides.
 */
export type LetterSector = {
  id: string;
  label: string;
  /** Matières suivies en premier (identifiants du catalogue des prix), dans l'ordre d'affichage. */
  materials: string[];
  /** Thèmes de textes (adresses /veille-reglementaire/…), du plus utile au moins utile. */
  themes: string[];
  /** Guides mis en avant (échéances), en plus de ceux du métier. */
  guides: string[];
};

const T = { env: "environnement-qhse", rh: "droit-du-travail-rh", achats: "achats-commerce-international", transport: "transport", fisc: "fiscalite-comptabilite", jur: "juridique-entreprise" };
const ALL_GUIDES = ["facturation-electronique-pme"];

const DEF: Record<string, { materials: string[]; themes: string[]; guides?: string[] }> = {
  "metallurgie-fonderie": { materials: ["acier", "minerai_fer", "fonderie", "tubes_acier", "aluminium", "alu_france", "cuivre", "nickel", "zinc", "electricite_gaz", "gaz_naturel"], themes: [T.achats, T.env, T.fisc, T.jur, T.transport, T.rh], guides: ["indice-insee-acier"] },
  "mecanique-usinage": { materials: ["acier", "tubes_acier", "alu_france", "cuivre_france", "nickel", "zinc", "usinage", "outillage", "peintures", "electricite_gaz"], themes: [T.env, T.achats, T.fisc, T.jur, T.rh, T.transport], guides: ["indice-insee-acier", "clause-indexation-prix-modele"] },
  "machines-equipements": { materials: ["acier", "tubes_acier", "alu_france", "cuivre", "transmission", "moteurs_elec", "composants_elec", "cables", "electricite_gaz"], themes: [T.env, T.achats, T.jur, T.fisc, T.rh, T.transport], guides: ["reglement-machines-2023-1230"] },
  "plasturgie-caoutchouc": { materials: ["plastiques_primaires", "pe", "pp", "pvc", "pet", "styreniques", "pa", "emballages_plastique", "caoutchouc_synth", "caoutchouc_naturel", "electricite_gaz", "brent"], themes: [T.env, T.achats, T.fisc, T.jur, T.transport, T.rh], guides: ["prix-emballages-2027", "ppwr-reglement-emballages"] },
  "emballage-papier-carton": { materials: ["papier_carton", "emballages_carton", "pate_papier", "emballages_plastique", "pe", "gaz_naturel", "electricite_gaz"], themes: [T.env, T.achats, T.transport, T.fisc, T.jur, T.rh], guides: ["prix-emballages-2027", "ppwr-reglement-emballages"] },
  "bois-ameublement": { materials: ["bois_charpente", "panneaux_bois", "peintures", "acier", "tubes_acier", "electricite_gaz"], themes: [T.env, T.achats, T.fisc, T.jur, T.transport, T.rh], guides: ["eudr-reglement-deforestation"] },
  "chimie-peintures": { materials: ["chimie_organique", "peintures", "brent", "gaz_naturel", "plastiques_primaires", "emballages_plastique", "electricite_gaz"], themes: [T.env, T.achats, T.transport, T.fisc, T.jur, T.rh], guides: ["reach-reglement-substances-chimiques"] },
  agroalimentaire: { materials: ["ble", "sucre", "lait", "farines", "cacao", "cafe", "emballages_carton", "emballages_plastique", "verre_creux", "gaz_naturel", "electricite_gaz"], themes: [T.env, T.achats, T.fisc, T.transport, T.jur, T.rh], guides: ["eudr-reglement-deforestation", "ppwr-reglement-emballages"] },
  "electronique-electrique": { materials: ["composants_elec", "cartes_elec", "cuivre", "cuivre_france", "etain", "alu_france", "cables", "piles_batteries", "plastiques_primaires", "electricite_gaz"], themes: [T.env, T.achats, T.jur, T.fisc, T.rh, T.transport], guides: ["reach-reglement-substances-chimiques"] },
  "textile-cuir": { materials: ["coton", "tissus", "pet", "pa", "electricite_gaz", "brent"], themes: [T.env, T.achats, T.fisc, T.jur, T.transport, T.rh], guides: ["reach-reglement-substances-chimiques"] },
  "materiaux-construction": { materials: ["ciment", "verre_plat", "verre_creux", "gaz_naturel", "electricite_gaz", "acier", "structures_metal"], themes: [T.env, T.transport, T.achats, T.fisc, T.jur, T.rh], guides: ["cbam-mecanisme-ajustement-carbone-frontieres"] },
};

export const LETTER_SECTORS: LetterSector[] = GUIDE_SECTORS.filter((s) => DEF[s.id]).map((s) => ({
  id: s.id,
  label: s.label,
  materials: DEF[s.id].materials,
  themes: DEF[s.id].themes,
  guides: [...new Set([...(DEF[s.id].guides ?? []), ...s.guides.map((g) => g.slug), ...ALL_GUIDES])],
}));

export const letterSector = (id: string | null | undefined) => (id ? LETTER_SECTORS.find((s) => s.id === id) ?? null : null);
