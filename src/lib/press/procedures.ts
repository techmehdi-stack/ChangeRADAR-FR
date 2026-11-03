import { sectorKey } from "./sectors";
import { sectorFromNaf } from "@/lib/company/auto-profile";
import type { PressArticle } from "./sources";

/**
 * Procédures collectives par secteur : jugements publiés au BODACC (Licence Ouverte, DILA), rattachés au secteur de
 * l'entreprise par son code NAF (annuaire Sirene). Ainsi « Tecmaplast en redressement judiciaire » apparaît dans
 * l'actualité de la plasturgie même si aucun titre de presse ne cite le mot (constaté le 03/11/2026).
 */
export const BODACC_URL = "https://bodacc-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/annonces-commerciales/records";

/** Code NAF (rév. 2) → secteur de ChangeRadar, par préfixe (le plus long l'emporte). */
export const SECTOR_NAF: Record<string, string[]> = {
  "Chimie et plasturgie": ["20.1", "20.2", "20.3", "20.4", "20.5", "20.6", "22."],
  "Automobile": ["29.", "45.3"],
  "Aéronautique et défense": ["30.3", "30.4", "33.16"],
  "Agroalimentaire": ["10.", "11."],
  "Métallurgie et mécanique": ["24.", "25."],
  "Équipements industriels": ["28.", "33.1", "33.2"],
  "Électronique et électrique": ["26.", "27."],
  "Textile": ["13.", "14.", "15."],
  "Matériaux et construction": ["16.", "23.", "41.", "42.", "43."],
  "Énergie": ["05.", "06.", "19.", "35."],
  "Pharmacie et santé": ["21.", "32.5"],
  "Logistique et transport": ["49.", "50.", "51.", "52.", "53."],
};

export function sectorOfNaf(naf: string | null | undefined): string | null {
  if (!naf) return null;
  let best: { sector: string; len: number } | null = null;
  for (const [sector, prefixes] of Object.entries(SECTOR_NAF)) {
    for (const p of prefixes) if (naf.startsWith(p) && (!best || p.length > best.len)) best = { sector, len: p.length };
  }
  if (best) return best.sector;
  // Hors des préfixes industriels : même rattachement que le profil d'une entreprise (commerce, services, santé…).
  const sector = sectorFromNaf(naf);
  return sector === "Autre industrie" ? null : sector;
}

/**
 * Nature d'un jugement → libellé court, ou `null` si le jugement n'intéresse pas un acheteur (clôture, dépôt de l'état
 * des créances, modification de plan…). Retenus : ouvertures, liquidations, plans de cession.
 */
export function procedureLabel(nature: string | null | undefined): string | null {
  const n = (nature ?? "").toLowerCase();
  if (!n || /cl[oô]ture|état des créances|etat des creances|rectificati|modification du plan|rapport/.test(n)) return null;
  if (/plan de cession/.test(n)) return "Plan de cession";
  if (/liquidation judiciaire/.test(n)) return "Liquidation judiciaire";
  if (/redressement judiciaire/.test(n) && /ouverture|conversion|prononçant/.test(n)) return "Redressement judiciaire";
  if (/sauvegarde/.test(n) && /ouverture/.test(n)) return "Procédure de sauvegarde";
  return null;
}

export type BodaccProcedure = { id: string; dateparution: string; registre?: string[] | null; commercant?: string | null; ville?: string | null; numerodepartement?: string | null; jugement?: string | null; url_complete?: string | null };

/** SIREN d'une annonce (premier identifiant à 9 chiffres). */
export const sirenOf = (r: BodaccProcedure) => (r.registre ?? []).map((x) => x.replace(/\s/g, "")).find((x) => /^\d{9}$/.test(x)) ?? null;

/** Nature du jugement (champ JSON « jugement » du BODACC). */
export function natureOf(r: BodaccProcedure): string | null {
  try {
    return (JSON.parse(r.jugement ?? "{}") as { nature?: string }).nature ?? null;
  } catch {
    return null;
  }
}

/**
 * Annonces → articles de l'onglet secteur (fonction pure, testée) : une ligne par jugement retenu, rattachée au secteur
 * du code NAF, titre « Redressement judiciaire : TECMAPLAST (Martignat, 01) · NAF 22.29A », lien vers l'annonce.
 */
export function procedureArticles(records: BodaccProcedure[], nafBySiren: Map<string, string | null>): PressArticle[] {
  const out: PressArticle[] = [];
  for (const r of records) {
    const label = procedureLabel(natureOf(r));
    const siren = sirenOf(r);
    const naf = siren ? nafBySiren.get(siren) : null;
    const sector = sectorOfNaf(naf);
    if (!label || !sector || !r.commercant || !/^https:\/\//.test(r.url_complete ?? "")) continue;
    const place = [r.ville, r.numerodepartement].filter(Boolean).join(", ");
    out.push({
      material_id: sectorKey(sector),
      url: r.url_complete!,
      title: `${label} : ${r.commercant.trim()}${place ? ` (${place})` : ""} · NAF ${naf}`.slice(0, 400),
      domain: "bodacc.fr",
      language: "French",
      source: "bodacc",
      seen_at: `${r.dateparution}T08:00:00Z`,
    });
  }
  return out;
}
