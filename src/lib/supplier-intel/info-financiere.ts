import { fold } from "@/lib/impact/text";
import { searchName } from "@/lib/watch/signals";

/**
 * Communiqués officiels des sociétés cotées : info-financiere.gouv.fr, « mécanisme officiel français de stockage
 * centralisé des informations réglementées » (flux transmis par l'AMF, diffusé par la DILA sous Licence Ouverte —
 * jeu « INFO-FINANCIERE » de data.gouv.fr, vérifié le 02/11/2026). Interface ouverte sans clé.
 * Retenus : informations privilégiées, information financière trimestrielle, rapports annuels et semestriels,
 * offres publiques, autres communiqués. Écartés (bruit boursier) : droits de vote, rachats d'actions, contrats de
 * liquidité, mises à disposition de documents d'assemblée, émissions de titres.
 */
const API = process.env.INFO_FINANCIERE_URL || "https://www.info-financiere.gouv.fr/api/explore/v2.1/catalog/datasets/flux-amf-new-prod/records";
export const INFO_FINANCIERE_SOURCE = "Info-financière (AMF)";

export const KEPT_SUBTYPES = [
  "Informations privilégiées",
  "Information financière trimestrielle",
  "Rapports financiers et d'audit annuels",
  "Rapports financiers et d'audit semestriels/examens réduits",
  "Communiqués publiés en période d'offre publique d'acquisition",
  "Autres communiqués",
];

export type Disclosure = { identificationsociete_iso_nom_soc?: string | null; informationdeposee_inf_tit_inf?: string | null; informationdeposee_inf_dat_emt?: string | null; url_de_recuperation?: string | null; sous_type_d_information?: string | null };
export type DisclosureArticle = { title: string; url: string; published_at: string; domain: string; language: string; source_name: string };

/**
 * Publications → articles (fonction pure, testée). Le nom officiel de la société est placé en tête du titre quand il
 * n'y figure pas, pour que le rapprochement avec les fournisseurs et les entreprises suivies se fasse sur ce nom.
 * Dates invalides du flux (constaté : années « 5015 », « 4201 ») écartées.
 */
export function parseDisclosures(records: Disclosure[], now = new Date()): DisclosureArticle[] {
  const out: DisclosureArticle[] = [];
  const seen = new Set<string>();
  for (const r of records) {
    const issuer = (r.identificationsociete_iso_nom_soc ?? "").replace(/\s+/g, " ").trim();
    const title = (r.informationdeposee_inf_tit_inf ?? "").replace(/\s+/g, " ").trim();
    const url = r.url_de_recuperation ?? "";
    const when = r.informationdeposee_inf_dat_emt ? new Date(r.informationdeposee_inf_dat_emt) : null;
    if (!issuer || !title || !/^https:\/\//.test(url) || !when || Number.isNaN(when.getTime()) || when > now || when.getUTCFullYear() < 2000) continue;
    const key = searchName(issuer);
    const full = key && fold(title).includes(` ${key} `) ? title : `${issuer} : ${title}`;
    if (seen.has(url)) continue;
    seen.add(url);
    out.push({ title: full.slice(0, 400), url, published_at: when.toISOString(), domain: "info-financiere.gouv.fr", language: "French", source_name: INFO_FINANCIERE_SOURCE });
  }
  return out;
}

/** Publications en français des `days` derniers jours (100 par page, 1 000 au plus). */
export async function fetchDisclosures(days = 14, maxRecords = 1000): Promise<DisclosureArticle[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const subtypes = KEPT_SUBTYPES.map((s) => `"${s}"`).join(",");
  const where = `informationdeposee_inf_dat_emt >= date'${since}' and informationdeposee_inf_dat_emt <= now() and sous_type_d_information in (${subtypes}) and informationdeposee_inf_lng_inf = "Français"`;
  const records: Disclosure[] = [];
  for (let offset = 0; offset < maxRecords; offset += 100) {
    const params = new URLSearchParams({ where, limit: "100", offset: String(offset), order_by: "informationdeposee_inf_dat_emt desc", select: "identificationsociete_iso_nom_soc,informationdeposee_inf_tit_inf,informationdeposee_inf_dat_emt,url_de_recuperation,sous_type_d_information" });
    const res = await fetch(`${API}?${params}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000), cache: "no-store" });
    if (!res.ok) throw new Error(`Info-financière : HTTP ${res.status}`);
    const json = (await res.json()) as { results?: Disclosure[] };
    records.push(...(json.results ?? []));
    if ((json.results?.length ?? 0) < 100) break;
  }
  return parseDisclosures(records);
}
