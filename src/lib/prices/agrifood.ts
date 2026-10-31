import type { InseeSeries } from "./insee";

/**
 * Prix hebdomadaires des céréales de la Commission européenne (portail des données agroalimentaires, sans clé ;
 * licence CC BY 4.0). Vérifié le 01/11/2026 : cotations « rendu port » à Rouen, La Pallice, Bordeaux et sur le Rhin
 * pour la France, orge de brasserie en moyenne de l'Union ; les moyennes nationales françaises sont arrêtées depuis
 * juillet 2026 et ne sont pas utilisées.
 */
const API = process.env.EC_AGRIFOOD_URL || "https://www.ec.europa.eu/agrifood/api/cereal/prices";

export type EcSeries = { idbank: string; country: string; product: string; market: string };
/** Séries suivies : identifiant « ec:<pays>:<produit>:<place> » et libellés exacts de l'interface. */
export const EC_SERIES: EcSeries[] = [
  { idbank: "ec:FR:milling-wheat:rouen", country: "FR", product: "Milling wheat", market: "Rouen" },
  { idbank: "ec:FR:milling-wheat:la-pallice", country: "FR", product: "Milling wheat", market: "La Pallice" },
  { idbank: "ec:FR:feed-barley:rouen", country: "FR", product: "Feed barley", market: "Rouen" },
  { idbank: "ec:FR:durum-wheat:la-pallice", country: "FR", product: "Durum wheat", market: "La Pallice" },
  { idbank: "ec:FR:feed-maize:rhin", country: "FR", product: "Feed maize", market: "Rhin" },
  { idbank: "ec:FR:feed-maize:bordeaux", country: "FR", product: "Feed maize", market: "Bordeaux" },
  { idbank: "ec:EU:malting-barley:national-average", country: "EU", product: "Malting barley", market: "National Average" },
];

type Quote = { memberStateCode?: string; productName?: string; marketName?: string; beginDate?: string; price?: string; unit?: string };

/** « €253,79 » → 253.79 ; « 1.234,5 » → 1234.5 ; vide → NaN. */
export const parseEuro = (s: string | undefined) => (/\d/.test(s ?? "") ? Number((s ?? "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) : Number.NaN);

/** Cotations → séries hebdomadaires (fonction pure, testée). Période = premier jour de la semaine cotée. */
export function parseQuotes(quotes: Quote[], series = EC_SERIES): InseeSeries[] {
  return series.map((s) => {
    const byDate = new Map<string, number>();
    for (const q of quotes) {
      if (q.memberStateCode !== s.country || q.productName !== s.product || q.marketName !== s.market) continue;
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(q.beginDate ?? "");
      const value = parseEuro(q.price);
      if (m && Number.isFinite(value) && value > 0) byDate.set(`${m[3]}-${m[2]}-${m[1]}`, value);
    }
    return {
      idbank: s.idbank,
      title: `Commission européenne — ${s.product}, ${s.market} (€ par tonne)`,
      unit: "EUR/t",
      stopped: false,
      updatedAt: null,
      observations: [...byDate].map(([period, value]) => ({ period, value })).sort((a, b) => a.period.localeCompare(b.period)),
    };
  }).filter((s) => s.observations.length > 0);
}

export async function fetchEcCereals(since: Date): Promise<InseeSeries[]> {
  const d = `${String(since.getUTCDate()).padStart(2, "0")}/${String(since.getUTCMonth() + 1).padStart(2, "0")}/${since.getUTCFullYear()}`;
  const quotes: Quote[] = [];
  for (const country of [...new Set(EC_SERIES.map((s) => s.country))]) {
    const res = await fetch(`${API}?memberStateCodes=${country}&beginDate=${d}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(90_000), cache: "no-store" });
    if (!res.ok) throw new Error(`Commission européenne (céréales) : HTTP ${res.status}`);
    quotes.push(...((await res.json()) as Quote[]));
  }
  return parseQuotes(quotes);
}
