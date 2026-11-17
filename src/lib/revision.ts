/**
 * Formule de révision des prix (fonction pure, testée) : P = P0 × (a + b × I / I0), avec a la partie fixe et b = 1 − a,
 * comme dans le guide « formule-revision-prix-indice-insee » (exemple acier : 1 000 €, 15 % fixe, 96,4 → 107,9 = 1 101,40 €).
 */
export type Revision = {
  /** Prix révisé, arrondi au centime. */
  price: number;
  /** Variation du prix, en %. */
  pricePct: number;
  /** Variation de l'indice, en %. */
  indexPct: number;
  /** Prix si tout le prix suivait l'indice (sans partie fixe). */
  fullyIndexed: number;
};

const cents = (n: number) => Math.round(n * 100) / 100;

export function computeRevision(p0: number, fixedPct: number, i0: number, i: number): Revision | null {
  if (!(p0 > 0) || !(i0 > 0) || !(i > 0) || !(fixedPct >= 0 && fixedPct <= 100)) return null;
  const a = fixedPct / 100;
  const ratio = i / i0;
  const price = cents(p0 * (a + (1 - a) * ratio));
  return {
    price,
    pricePct: Math.round(((price - p0) / p0) * 1000) / 10,
    indexPct: Math.round((ratio - 1) * 1000) / 10,
    fullyIndexed: cents(p0 * ratio),
  };
}

/** Nombre décimal saisi à la française (« 1 000,50 ») ou à l'anglaise (« 1000.50 ») ; null si illisible. */
export function parseAmount(v: string): number | null {
  const s = v.replace(/[\s  €%]/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}
