import "server-only";
import type { RadarConnector, RawEvent } from "../types";

/**
 * Journal officiel américain (Federal Register), interface publique sans clé ; textes du gouvernement fédéral
 * dans le domaine public. Deux collectes (vérifiées le 01/11/2026) :
 * - avis de la direction du commerce international et du représentant au Commerce (≈ 120 par mois : antidumping,
 *   droits compensateurs, sanctions commerciales section 301) ;
 * - décrets présidentiels sur les importations et les sanctions (droits « section 232 » sur l'acier, l'aluminium,
 *   les machines…), filtrés sur le titre : les proclamations commémoratives sont écartées.
 */
const API = process.env.FEDERAL_REGISTER_API_URL || "https://www.federalregister.gov/api/v1/documents.json";
const FIELDS = ["title", "abstract", "publication_date", "effective_on", "document_number", "html_url", "type", "subtype"];

type Doc = { title?: string; abstract?: string | null; publication_date?: string; effective_on?: string | null; document_number?: string; html_url?: string; type?: string; subtype?: string | null };

/** Avis administratifs sans portée commerciale (réunions, missions, formulaires). */
const NOISE = /\b(trade mission|meetings?|advisory committee|information collection|privacy act|export trade certificate|request for nominations|webinar)\b/i;
/** Décrets présidentiels retenus : importations, droits, sanctions, contrôle des exportations. */
const PRESIDENTIAL_TRADE = /\b(adjusting imports|imports?|duties|tariffs?|sanction\w*|export controls?|trade)\b/i;

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

/** Réponse de l'interface → publications (fonction pure, testée). */
export function parseDocuments(docs: Doc[], presidential: boolean): RawEvent[] {
  const out: RawEvent[] = [];
  for (const d of docs) {
    const title = d.title?.replace(/\s+/g, " ").trim();
    if (!title || !d.document_number || !d.html_url?.startsWith("https://www.federalregister.gov/")) continue;
    if (NOISE.test(title) || (presidential && !PRESIDENTIAL_TRADE.test(title))) continue;
    const kind = presidential ? (d.subtype ?? "Décret présidentiel") : "Avis";
    out.push({
      external_reference: d.document_number,
      title,
      description: [`${presidential ? "Décret présidentiel" : "Avis du département du Commerce ou du représentant au Commerce"} publié au Federal Register (États-Unis).`, d.abstract?.replace(/\s+/g, " ").trim().slice(0, 600) ?? ""].filter(Boolean).join(" "),
      published_at: day(d.publication_date),
      effective_at: day(d.effective_on),
      source_url: d.html_url,
      metadata: { act_type: presidential ? `Décret présidentiel américain (${kind})` : "Avis commercial américain", subjects: [] },
    });
  }
  return out;
}

async function query(params: URLSearchParams): Promise<Doc[]> {
  const out: Doc[] = [];
  let url: string | null = `${API}?${params}`;
  for (let page = 0; url && page < 10; page++) {
    const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(60_000), cache: "no-store" });
    if (!res.ok) throw new Error(`Federal Register : HTTP ${res.status}`);
    const json = (await res.json()) as { results?: Doc[]; next_page_url?: string | null };
    out.push(...(json.results ?? []));
    url = json.next_page_url ?? null;
  }
  return out;
}

export const federalRegisterConnector: RadarConnector = {
  id: "federal_register",
  configured: () => true,
  async fetchSince(since, until = new Date()) {
    const d = (x: Date) => x.toISOString().slice(0, 10);
    const base = () => {
      const p = new URLSearchParams({ per_page: "200", order: "newest", "conditions[publication_date][gte]": d(since), "conditions[publication_date][lte]": d(until) });
      FIELDS.forEach((f) => p.append("fields[]", f));
      return p;
    };
    const notices = base();
    notices.append("conditions[agencies][]", "international-trade-administration");
    notices.append("conditions[agencies][]", "trade-representative-office-of-united-states");
    const presidential = base();
    presidential.append("conditions[type][]", "PRESDOCU");
    return [...parseDocuments(await query(notices), false), ...parseDocuments(await query(presidential), true)];
  },
};
