import "server-only";
import type { RadarConnector, RawEvent } from "../types";

/**
 * Connecteur BOFiP-Impôts : actualités de la doctrine fiscale publiées par la DGFiP, via le jeu de données
 * ouvert « BOFiP Impôts - publications en vigueur » (data.economie.gouv.fr, Licence Ouverte 2.0).
 * Sans identifiants. Vérifié le 31/10/2026 : ≈ 15 actualités par mois.
 */
const DATASET_URL = process.env.BOFIP_DATASET_URL || "https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/bofip-vigueur/records";

/** Séries du BOFiP utiles à une entreprise (libellé ajouté à la description, repris par l'analyse). */
export const BUSINESS_SERIES: Record<string, string> = {
  IS: "impôt sur les sociétés",
  BIC: "bénéfices industriels et commerciaux",
  TVA: "taxe sur la valeur ajoutée",
  TCA: "taxes sur le chiffre d'affaires",
  TFP: "taxes sur les salaires et taxes diverses",
  RSA: "revenus salariaux et assimilés",
  IF: "impôts fonciers et cotisation foncière des entreprises",
  CVAE: "cotisation sur la valeur ajoutée des entreprises",
  AIS: "accises et taxes sur l'énergie",
  EAT: "énergie, alcools et tabacs",
  CF: "contrôle fiscal",
  REC: "recouvrement",
  INT: "fiscalité internationale",
  ENR: "droits d'enregistrement",
};

type Record_ = { type?: string; titre?: string; debut_de_validite?: string; serie?: string; identifiant_juridique?: string; permalien?: string };

/** Séries citées en tête du titre : « BIC - IS - Titre » → BIC, IS. */
export function seriesOf(title: string): string[] {
  const out: string[] = [];
  for (const part of title.split(" - ")) {
    const code = part.trim();
    if (!/^[A-Z]{2,5}$/.test(code)) break;
    out.push(code);
  }
  return out;
}

/** Transforme une actualité BOFiP en publication (fonction pure, testée). Fiscalité purement personnelle écartée. */
export function bofipEvent(r: Record_): RawEvent | null {
  const title = r.titre?.replace(/\s+/g, " ").trim();
  const id = r.identifiant_juridique?.trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(r.debut_de_validite ?? "") ? r.debut_de_validite! : null;
  if (r.type !== "Actualité" || !title || !id || !date || !r.permalien?.startsWith("https://bofip.impots.gouv.fr/")) return null;
  const series = [...new Set([...seriesOf(title), r.serie ?? ""].filter(Boolean))];
  const business = series.filter((s) => BUSINESS_SERIES[s]);
  // Revenus du patrimoine, impôt sur le revenu des particuliers, bénéfices agricoles ou non commerciaux seuls : hors cible.
  if (!business.length) return null;
  return {
    // Une actualité peut être republiée (mise à jour) : chaque publication est un événement distinct.
    external_reference: `${id}@${date}`,
    title,
    description: `Actualité du Bulletin officiel des finances publiques (BOFiP-Impôts) publiée le ${date}. Séries : ${business.map((s) => `${s} (${BUSINESS_SERIES[s]})`).join(", ")}.`,
    published_at: date,
    effective_at: null,
    source_url: r.permalien,
    metadata: { act_type: "Doctrine fiscale", subjects: [], series: business },
  };
}

export const bofipConnector: RadarConnector = {
  id: "bofip",
  configured: () => true,
  async fetchSince(since, until = new Date()) {
    const d = (x: Date) => x.toISOString().slice(0, 10);
    const out: RawEvent[] = [];
    const LIMIT = 100;
    for (let offset = 0; offset < 1000; offset += LIMIT) {
      const params = new URLSearchParams({
        select: "type,titre,debut_de_validite,serie,identifiant_juridique,permalien",
        where: `type="Actualité" and debut_de_validite>="${d(since)}" and debut_de_validite<="${d(until)}"`,
        order_by: "debut_de_validite desc",
        limit: String(LIMIT),
        offset: String(offset),
      });
      const res = await fetch(`${DATASET_URL}?${params}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`BOFiP (data.economie.gouv.fr) : HTTP ${res.status}`);
      const json = (await res.json()) as { results?: Record_[] };
      for (const r of json.results ?? []) {
        const e = bofipEvent(r);
        if (e) out.push(e);
      }
      if ((json.results?.length ?? 0) < LIMIT) return out;
    }
    throw new Error("BOFiP : plus de 1 000 actualités sur la période ; collecte interrompue pour éviter une perte.");
  },
};
