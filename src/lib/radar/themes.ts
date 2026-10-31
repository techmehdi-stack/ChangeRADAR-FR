import { fold, hasTerm } from "@/lib/impact/text";

/** Thèmes de veille proposés aux PME industrielles et de services techniques. */
export const THEMES = {
  supply_chain: { label: "Achats et commerce international", short: "Achats" },
  environnement_qhse: { label: "Environnement et QHSE", short: "Environnement" },
  travail_rh: { label: "Droit du travail et RH", short: "Travail / RH" },
  fiscalite: { label: "Fiscalité et comptabilité", short: "Fiscalité" },
  transport: { label: "Transport", short: "Transport" },
  juridique: { label: "Veille juridique générale", short: "Juridique" },
} as const;
export type ThemeId = keyof typeof THEMES;
export const THEME_IDS = Object.keys(THEMES) as ThemeId[];
export const isThemeId = (v: unknown): v is ThemeId => typeof v === "string" && Object.hasOwn(THEMES, v);

/** Termes repérés dans le titre, la description et les thèmes officiels (recherche en début de mot). */
const TERMS: Record<ThemeId, string[]> = {
  supply_chain: ["antidumping", "anti-dumping", "importation", "exportation", "douane", "droit de douane", "tarif douanier", "origine préférentielle", "mesures restrictives", "gel des avoirs", "embargo", "sanction", "approvisionnement", "matières premières", "devoir de vigilance", "contrefaçon", "compensateur"],
  environnement_qhse: ["environnement", "installation classée", "installations classées", "ICPE", "déchet", "recyclage", "emballage", "pollution", "émissions", "effet de serre", "carbone", "biodiversité", "eau potable", "eaux usées", "substance", "REACH", "produits chimiques", "biocide", "amiante", "santé et sécurité au travail", "sécurité au travail", "risques professionnels", "équipements de protection", "machines", "radioprotection", "matériaux et objets", "contact avec des denrées", "durabilité", "énergie", "efficacité énergétique", "sécurité des produits", "mise sur le marché", "rappel"],
  travail_rh: ["salarié", "salariés", "salariale", "droit du travail", "code du travail", "contrat de travail", "convention collective", "accord de branche", "accords de branche", "temps de travail", "durée du travail", "congés", "licenciement", "apprentissage", "apprenti", "formation professionnelle", "cotisations sociales", "URSSAF", "paie", "salaire minimum", "SMIC", "épargne salariale", "intéressement", "comité social et économique", "égalité professionnelle", "médecine du travail", "travailleurs", "détachement de travailleurs", "prévoyance"],
  fiscalite: ["impôt", "impôts", "fiscal", "fiscale", "TVA", "taxe sur la valeur ajoutée", "taxe", "crédit d'impôt", "contribution économique territoriale", "cotisation foncière des entreprises", "plan comptable", "normes comptables", "comptes annuels", "facturation électronique", "facture électronique", "commissaire aux comptes", "amortissement", "droits d'enregistrement"],
  transport: ["transport", "transports", "routier", "routière", "véhicule", "véhicules", "poids lourd", "conducteur", "conducteurs", "chauffeur", "chronotachygraphe", "marchandises dangereuses", "ferroviaire", "fluvial", "maritime", "navire", "aérien", "logistique", "carburant", "gazole", "péage", "permis de conduire"],
  juridique: ["droit des sociétés", "société commerciale", "sociétés commerciales", "code de commerce", "registre du commerce", "entreprises en difficulté", "procédure collective", "redressement judiciaire", "données à caractère personnel", "protection des données", "cybersécurité", "propriété intellectuelle", "droit des marques", "brevet d'invention", "concurrence", "pratiques commerciales", "bail commercial", "délais de paiement"],
};

/**
 * Gestion administrative interne de l'État (constaté sur le Journal officiel réel : vacances de poste,
 * fins de fonctions, intérims, crédits budgétaires, composition de comités) : aucun thème pour une entreprise.
 */
const ADMINISTRATIVE = /\b(vacance d.(un )?emploi|fin de fonctions|cessation de fonctions|interim de l emploi|portant nomination|nomination|reintegration|affectation|renouvellement d (un|une) membre|composition d|ouverture et annulation de credits|credits a titre d avance|comite social d administration|admission a la retraite|tableau d avancement|emploi de directeur|emplois de direction|decharge de fonctions|attribution de fonctions|maintien en disponibilite|agent public)\b/;

/** Contextes du secteur public : un texte sur le statut des fonctionnaires n'est pas du droit du travail pour une PME. */
const PUBLIC_SECTOR = ["fonction publique", "fonctionnaires", "agents publics", "agents contractuels de l'Etat", "militaires", "magistrats", "corps des", "personnel de l'Union"];

/** Ministère émetteur (3 premières lettres du NOR, vérifiées sur l'API Légifrance) : appui quand aucun terme ne ressort. */
const NOR_HINT: Array<[RegExp, ThemeId]> = [
  // Justice (JUS) et Comptes publics (CPP) écartés : constaté sur données réelles, surtout de la gestion interne.
  [/^TRS/, "travail_rh"], [/^TRA/, "transport"], [/^TEC/, "environnement_qhse"], [/^ECOT/, "supply_chain"],
];

export type ThemeInput = { title: string; description?: string | null; subjects?: string[]; category?: string; nor?: string | null };

/** Thèmes d'une publication : plusieurs possibles, aucun si elle ne concerne pas les entreprises visées. */
export function classifyThemes(e: ThemeInput): ThemeId[] {
  const text = fold([e.title, e.description ?? "", (e.subjects ?? []).join(" ")].join(" "));
  if (ADMINISTRATIVE.test(fold(e.title))) return [];
  const publicSector = PUBLIC_SECTOR.some((t) => hasTerm(text, t));
  const out = new Set<ThemeId>();
  for (const id of THEME_IDS) {
    if (id === "travail_rh" && publicSector) continue;
    if (TERMS[id].some((t) => hasTerm(text, t))) out.add(id);
  }
  if (e.category === "commercial") out.add("supply_chain");
  if (!out.size && e.nor && !publicSector) {
    const hint = NOR_HINT.find(([re]) => re.test(e.nor!));
    if (hint) out.add(hint[1]);
  }
  return THEME_IDS.filter((t) => out.has(t));
}
