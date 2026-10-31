import type { InseeSeries } from "./insee";

/**
 * Prix de production allemands par produit (Destatis, GENESIS-Online, cube 61241BM007 : sélection de produits à
 * 9 chiffres, mensuel, base 100 en 2021). Jeton d'API personnel (DESTATIS_TOKEN), transmis dans l'en-tête
 * « username » avec un mot de passe vide. Licence : Datenlizenz Deutschland – Namensnennung 2.0.
 * Vérifié le 01/11/2026 : le filtre par produit est ignoré par le service, le cube complet (≈ 1 Mo par an) est lu
 * et seuls les codes du catalogue sont gardés.
 */
const API = process.env.DESTATIS_API_URL || "https://www-genesis.destatis.de/genesisWS/rest/2020";
const CUBE = "61241BM007";

/** Lignes « D;GP19-201651300;DG;MONAT09;2026;125.6;e » → séries (fonction pure, testée). */
export function parseCube(text: string, codes: string[]): InseeSeries[] {
  const wanted = new Set(codes);
  const byCode = new Map<string, Map<string, number>>();
  for (const line of text.split(/\r?\n/)) {
    const f = line.split(";");
    if (f[0] !== "D" || f.length < 6 || !wanted.has(f[1])) continue;
    const m = /^MONAT(\d{2})$/.exec(f[3]);
    const value = Number(f[5]);
    // « ... », « - » ou « . » : valeur non disponible ou secrète, jamais complétée.
    if (!m || !/^\d{4}$/.test(f[4]) || !Number.isFinite(value) || f[5].trim() === "") continue;
    const series = byCode.get(f[1]) ?? new Map<string, number>();
    series.set(`${f[4]}-${m[1]}-01`, value); // le cube répète certaines lignes : une valeur par mois
    byCode.set(f[1], series);
  }
  return [...byCode].map(([code, obs]) => ({
    idbank: `destatis:${code}`,
    title: `Destatis — indice des prix de production, ${code}`,
    unit: "2021=100",
    stopped: false,
    updatedAt: null,
    observations: [...obs].map(([period, value]) => ({ period, value })).sort((a, b) => a.period.localeCompare(b.period)),
  }));
}

export const destatisConfigured = () => !!process.env.DESTATIS_TOKEN;

export async function fetchDestatisSeries(codes: string[], startYear: number): Promise<InseeSeries[]> {
  const token = process.env.DESTATIS_TOKEN;
  if (!token || !codes.length) return [];
  const res = await fetch(`${API}/data/cubefile`, {
    method: "POST",
    headers: { username: token, password: "", "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ name: CUBE, area: "all", startyear: String(startYear), language: "de" }),
    signal: AbortSignal.timeout(180_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Destatis : HTTP ${res.status}`);
  const text = await res.text();
  if (!text.includes(`D;${CUBE}`)) throw new Error(`Destatis : réponse inattendue (${text.slice(0, 120).replace(/\s+/g, " ")})`);
  return parseCube(text, codes);
}
