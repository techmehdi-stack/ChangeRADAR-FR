import { hasTerm } from "@/lib/impact/text";
import { THEMES, type ThemeId } from "@/lib/radar/themes";
import type { MatchedEntity, MatchLevel } from "./types";

/** Profil de veille de l'entreprise : ce qui rend un texte applicable sans données d'achats. */
export type OrgProfile = {
  watchedThemes: string[];
  employeeCount: string | null;
  /** Numéros IDCC des conventions collectives appliquées. */
  idcc: number[];
  taxRegime: "is" | "ir" | null;
  icpe: boolean;
  hazardous: boolean;
  transport: "aucune" | "compte_propre" | "compte_autrui";
};

export const parseIdcc = (v: string | null | undefined): number[] =>
  [...new Set((v ?? "").split(",").map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0 && n < 10000))];

/** Tranche d'effectif « 50-249 » ou « 5000+ » → bornes. */
export function employeeRange(v: string | null): { min: number; max: number } | null {
  const m = /^(\d+)(?:-(\d+)|\+)$/.exec(v ?? "");
  return m ? { min: Number(m[1]), max: m[2] ? Number(m[2]) : Number.POSITIVE_INFINITY } : null;
}

export const hasProfileData = (p: OrgProfile | undefined) =>
  !!p && (!!p.employeeCount || p.idcc.length > 0 || !!p.taxRegime || p.icpe || p.hazardous || p.transport !== "aucune");

const has = (folded: string, terms: string[]) => terms.find((t) => hasTerm(folded, t)) ?? null;
// Le texte replié (fold) ne contient que [a-z0-9 ] : « n° 292 » devient « n 292 ».
const re = (folded: string, r: RegExp) => r.exec(folded);

type Ctx = { folded: string; themes: string[]; profile: OrgProfile; inZone: boolean; sectorHit: boolean };

function entity(theme: ThemeId, key: string, label: string, method: string, level: MatchLevel, justification: string): MatchedEntity {
  return { entity_type: "profil", entity_id: `${theme}:${key}`, entity_label: `${THEMES[theme].short} — ${label}`, match_method: method, match_confidence: level, justification, impact_dimensions: ["reglementaire"], weight: 1 };
}

/**
 * Intitulés des principales conventions collectives des PME industrielles et de services techniques.
 * Constaté sur le Journal officiel : les arrêtés d'extension citent la convention par son NOM, rarement
 * par son numéro IDCC. Un IDCC absent de cette table n'est reconnu que par son numéro.
 */
export const IDCC_NAMES: Record<number, string> = {
  16: "transports routiers",
  44: "industries chimiques",
  292: "plasturgie",
  573: "commerces de gros",
  1090: "services de l'automobile",
  1486: "bureaux d'études techniques",
  1517: "commerces de détail non alimentaires",
  1596: "ouvriers employés par les entreprises du bâtiment",
  1597: "ouvriers employés par les entreprises du bâtiment",
  1702: "ouvriers de travaux publics",
  2216: "commerce de détail et de gros à prédominance alimentaire",
  3043: "entreprises de propreté",
  3248: "métallurgie",
};

/** Seuils écrits en toutes lettres (constaté : « entreprises de moins de deux cent cinquante salariés »). */
const NUMBER_WORDS: Array<[RegExp, string]> = [
  [/\bdeux cent cinquante\b/g, "250"], [/\btrois cents\b/g, "300"], [/\bcinq cents\b/g, "500"], [/\bdeux mille\b/g, "2000"],
  [/\bmille\b/g, "1000"], [/\bcent\b/g, "100"], [/\bcinquante\b/g, "50"], [/\bvingt\b/g, "20"], [/\bonze\b/g, "11"],
];
export const numbersInWords = (folded: string) => NUMBER_WORDS.reduce((t, [r, n]) => t.replace(r, n), folded);

function travail({ folded: raw, profile }: Ctx): MatchedEntity | null {
  const folded = numbersInWords(raw);
  const range = employeeRange(profile.employeeCount);
  if (!range) return null;
  const collective = /convention collective|accord(s)? (de branche|regionaux|regional|territorial|national|professionnel)|avenant/.test(folded);
  // 1. Convention collective : seule celle de l'entreprise compte ; les autres branches sont écartées.
  if (collective) {
    // Texte rattaché à son IDCC (conventions collectives KALI) : seul le numéro fait foi, pas l'intitulé
    // (les deux conventions du bâtiment, 1596 et 1597, portent le même nom).
    const cited = [...folded.matchAll(/\bidcc\s+0*(\d{1,4})\b/g)].map((m) => Number(m[1]));
    const hit = cited.length
      ? profile.idcc.find((n) => cited.includes(n))
      : profile.idcc.find((n) => re(folded, new RegExp(`\\bn\\s+0*${n}\\b`)) || (IDCC_NAMES[n] && hasTerm(folded, IDCC_NAMES[n])));
    if (!hit) return null;
    const name = IDCC_NAMES[hit] ? `${IDCC_NAMES[hit]} (IDCC ${hit})` : `IDCC ${hit}`;
    // Un accord territorial ou régional ne couvre qu'une partie du territoire : à vérifier selon les sites.
    if (/accords? (territorial|territoriaux|regional|regionaux|departemental)/.test(folded)) {
      return entity("travail_rh", `idcc-${hit}-territorial`, `accord territorial, convention ${name}`, "accord territorial de la branche", "potentielle", `Accord territorial de votre convention collective (${name}) : vérifier s'il couvre le département de vos sites.`);
    }
    // Accord non étendu : il n'oblige que les adhérents d'une organisation patronale signataire.
    if (/\bnon etendu\b/.test(folded)) {
      return entity("travail_rh", `idcc-${hit}`, `convention collective ${name}`, "convention collective visée (texte non étendu)", "forte", `Texte de votre convention collective (${name}), non étendu à ce jour : il s'applique si votre entreprise adhère à une organisation patronale signataire, et à toute la branche s'il est étendu.`);
    }
    return entity("travail_rh", `idcc-${hit}`, `convention collective ${name}`, "convention collective visée", "exacte", `Votre convention collective (${name}) est visée par le texte : salaires minima, classifications ou règles applicables à vos salariés.`);
  }
  // 2. Seuil d'effectif cité par le texte.
  const min = re(folded, /\b(?:au moins|d au moins|a partir de|plus de|de plus de)\s+(\d{1,5})\s+salaries\b/);
  if (min) {
    const t = Number(min[1]);
    if (range.max < t) return null; // entreprise sous le seuil : non concernée
    if (range.min >= t) return entity("travail_rh", `seuil-${t}`, `seuil de ${t} salariés`, "seuil d'effectif", "forte", `Le texte vise les entreprises d'au moins ${t} salariés ; votre effectif (${profile.employeeCount}) est concerné.`);
    return entity("travail_rh", `seuil-${t}`, `seuil de ${t} salariés`, "seuil d'effectif", "potentielle", `Le texte vise les entreprises d'au moins ${t} salariés ; votre tranche d'effectif (${profile.employeeCount}) chevauche ce seuil : à vérifier.`);
  }
  const max = re(folded, /\bmoins de\s+(\d{1,5})\s+salaries\b/);
  if (max && range.min >= Number(max[1])) return null;
  return entity("travail_rh", "employeur", "employeur", "employeur", "potentielle", `Texte de droit du travail ; votre entreprise emploie des salariés (${profile.employeeCount}). Applicabilité à confirmer.`);
}

function fiscalite({ folded, profile }: Ctx): MatchedEntity | null {
  if (profile.taxRegime === "is" && has(folded, ["impot sur les societes"])) return entity("fiscalite", "is", "impôt sur les sociétés", "régime fiscal", "forte", "Le texte porte sur l'impôt sur les sociétés, auquel votre entreprise est soumise.");
  if (profile.taxRegime === "ir" && has(folded, ["impot sur le revenu", "benefices industriels et commerciaux"])) return entity("fiscalite", "ir", "impôt sur le revenu", "régime fiscal", "forte", "Le texte porte sur l'imposition des bénéfices à l'impôt sur le revenu, votre régime.");
  return entity("fiscalite", "entreprise", "entreprise imposable", "fiscalité des entreprises", "potentielle", "Texte fiscal pouvant s'appliquer aux entreprises ; à faire vérifier par votre expert-comptable.");
}

function environnement({ folded, profile, sectorHit }: Ctx): MatchedEntity | null {
  if (profile.icpe && has(folded, ["installations classees", "installation classee", "icpe", "nomenclature des installations"])) return entity("environnement_qhse", "icpe", "installation classée", "installation classée", "forte", "Vous exploitez une installation classée pour la protection de l'environnement, visée par le texte.");
  // Chimie industrielle seulement : les « substances actives » des pesticides (homologations européennes,
  // constatées en nombre sur EUR-Lex) ne concernent pas une entreprise qui utilise des produits dangereux.
  const phyto = has(folded, ["substance active", "substances actives", "phytopharmaceutique", "phytosanitaire"]);
  if (profile.hazardous && !phyto) {
    const t = has(folded, ["substances dangereuses", "reach", "produits chimiques", "cancerogene", "cancerigene", "mutagene", "reprotoxique", "classification etiquetage", "fiches de donnees de securite"]);
    if (t) return entity("environnement_qhse", "substances", "substances dangereuses", "substances utilisées", "forte", `Vous utilisez des substances dangereuses ; le texte porte sur « ${t} ».`);
  }
  if (sectorHit) return entity("environnement_qhse", "secteur", "secteur visé", "secteur visé", "potentielle", "Texte environnement ou QHSE visant votre secteur d'activité ; applicabilité à confirmer.");
  return null;
}

function transport({ folded, profile }: Ctx): MatchedEntity | null {
  if (profile.transport === "aucune") return null;
  if (profile.transport === "compte_autrui") {
    const t = has(folded, ["transport public", "pour compte d autrui", "commissionnaire", "entreprises de transport", "transporteurs"]);
    if (t) return entity("transport", "autrui", "transport pour compte d'autrui", "activité de transport", "forte", `Vous exercez une activité de transport pour compte d'autrui ; le texte vise « ${t} ».`);
  }
  // Sujets propres à l'exploitation d'une flotte. Carburants, permis de conduire ou aides au secteur du
  // transport ne suffisent pas (constaté : prix des carburants outre-mer, agrément d'examinateurs).
  const t = has(folded, ["transport routier", "poids lourd", "vehicules lourds", "temps de conduite", "conducteurs routiers", "chronotachygraphe", "marchandises dangereuses"]);
  if (t) return entity("transport", "flotte", "véhicules et conducteurs", "flotte de véhicules", "forte", `Votre entreprise exploite des véhicules ; le texte porte sur « ${t} ».`);
  return entity("transport", "activite", "activité de transport", "activité de transport", "potentielle", "Texte relatif aux transports ; applicabilité à votre flotte à confirmer.");
}

function juridique({ folded }: Ctx): MatchedEntity | null {
  // Fichiers de l'administration (constaté : « traitement … dénommé SISPoPP », politique pénale) : pas une règle pour les entreprises.
  if (/\b(creation d un traitement|traitement automatise de donnees a caractere personnel denomme)\b/.test(folded)) return null;
  const t = has(folded, ["code de commerce", "droit des societes", "societes commerciales", "procedure collective", "entreprises en difficulte", "delais de paiement", "donnees a caractere personnel", "registre du commerce"]);
  return t ? entity("juridique", "entreprise", "toute entreprise", "droit des affaires", "potentielle", `Texte de droit des affaires (« ${t} ») applicable aux entreprises ; à vérifier.`) : null;
}

const RULES: Partial<Record<ThemeId, (c: Ctx) => MatchedEntity | null>> = { travail_rh: travail, fiscalite, environnement_qhse: environnement, transport, juridique };

/**
 * Rapprochement d'une publication avec le profil de l'entreprise, pour les thèmes qu'elle suit.
 * Règles explicites, chacune justifiée ; un texte hors zone (ni France ni UE) n'est jamais rapproché.
 */
export function matchProfile(folded: string, themes: string[], profile: OrgProfile | undefined, inZone: boolean, sectorHit: boolean): MatchedEntity[] {
  if (!profile || !inZone) return [];
  const out: MatchedEntity[] = [];
  for (const theme of themes) {
    if (!profile.watchedThemes.includes(theme)) continue;
    const rule = RULES[theme as ThemeId];
    const m = rule?.({ folded, themes, profile, inZone, sectorHit });
    if (m) out.push(m);
  }
  return out;
}

/** Vérification à mener selon le thème, pour les recommandations. */
export const PROFILE_RECOMMENDATION: Record<string, { title: string; description: string }> = {
  travail_rh: { title: "Vérifier l'impact RH et paie", description: "Transmettre au service RH ou au gestionnaire de paie ; vérifier s'il faut informer ou consulter le CSE." },
  fiscalite: { title: "Transmettre à l'expert-comptable", description: "Faire vérifier l'effet du texte sur vos déclarations, votre facturation ou vos impositions." },
  environnement_qhse: { title: "Mettre à jour la veille QHSE", description: "Vérifier l'effet sur vos autorisations, registres et consignes (arrêté préfectoral ICPE, fiches de données de sécurité…)." },
  transport: { title: "Vérifier la conformité de la flotte", description: "Contrôler l'effet sur les véhicules, les conducteurs, les documents de transport et les coûts de carburant." },
  juridique: { title: "Faire vérifier par votre conseil", description: "Faire relire le texte par votre juriste ou avocat si votre entreprise est concernée." },
};
