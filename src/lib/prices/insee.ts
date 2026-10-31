/**
 * Lecture des séries de l'INSEE (Banque de données macroéconomiques, interface SDMX en accès libre, sans clé ;
 * Licence Ouverte). Vérifié le 01/11/2026 : séries mensuelles, observations de la plus récente à la plus ancienne.
 */
const SDMX_URL = process.env.INSEE_SDMX_URL || "https://bdm.insee.fr/series/sdmx/data/SERIES_BDM";

export type InseeSeries = { idbank: string; title: string; unit: string | null; stopped: boolean; updatedAt: string | null; observations: Array<{ period: string; value: number }> };

const attr = (s: string, name: string) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(s);
  return m ? m[1].replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") : null;
};

/** Analyse d'une réponse SDMX « StructureSpecificData » (fonction pure, testée). */
export function parseSdmx(xml: string): InseeSeries[] {
  const out: InseeSeries[] = [];
  for (const m of xml.matchAll(/<Series\s[^>]*>[\s\S]*?<\/Series>/g)) {
    const head = /<Series\s[^>]*>/.exec(m[0])![0];
    const idbank = attr(head, "IDBANK");
    if (!idbank || !/^\d{9}$/.test(idbank)) continue;
    const observations: InseeSeries["observations"] = [];
    for (const o of m[0].matchAll(/<Obs\s[^>]*\/>/g)) {
      const period = attr(o[0], "TIME_PERIOD");
      const value = Number(attr(o[0], "OBS_VALUE"));
      // Valeur absente (« NaN ») ou période non mensuelle : ignorée, jamais complétée.
      if (period && /^\d{4}-\d{2}$/.test(period) && Number.isFinite(value)) observations.push({ period: `${period}-01`, value });
    }
    observations.sort((a, b) => a.period.localeCompare(b.period));
    const unit = attr(head, "UNIT_MEASURE");
    out.push({
      idbank,
      title: attr(head, "TITLE_FR") ?? idbank,
      unit: unit && unit !== "SO" ? unit : null,
      stopped: attr(head, "SERIE_ARRETEE") === "TRUE",
      updatedAt: attr(head, "LAST_UPDATE"),
      observations,
    });
  }
  return out;
}

/** Téléchargement groupé (par lots de 30 identifiants) depuis `startPeriod` (AAAA-MM). */
export async function fetchInseeSeries(idbanks: string[], startPeriod: string): Promise<InseeSeries[]> {
  const out: InseeSeries[] = [];
  for (let i = 0; i < idbanks.length; i += 30) {
    const ids = idbanks.slice(i, i + 30).join("+");
    const res = await fetch(`${SDMX_URL}/${ids}?startPeriod=${startPeriod}`, { headers: { Accept: "application/xml" }, signal: AbortSignal.timeout(60_000), cache: "no-store" });
    if (!res.ok) throw new Error(`INSEE : HTTP ${res.status}`);
    out.push(...parseSdmx(await res.text()));
  }
  return out;
}
