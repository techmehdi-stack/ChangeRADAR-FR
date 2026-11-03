/**
 * Veille brevets sur les matières : Open Patent Services (OPS) de l'Office européen des brevets.
 * Conditions lues le 01/11/2026 (https://www.epo.org/en/service-support/ordering/terms-and-conditions/ops-terms-and-conditions) :
 * compte gratuit obligatoire (https://developers.epo.org/user/register), gratuit jusqu'à 4 Go par semaine (charte
 * « fair use »), abonnement de 2 800 € par an au-delà ; les données peuvent être intégrées à des « products and
 * services » (art. 3.1) mais pas mises « as such » à la disposition du public (art. 3.2) : affichage réservé aux
 * utilisateurs connectés, titre, déposants, date et lien Espacenet seulement.
 * Interface : jeton OAuth (client_credentials) puis recherche bibliographique en CQL. Le format de réponse est celui
 * documenté pour OPS 3.2 ; analyse tolérante (objet seul ou tableau) — À VÉRIFIER avec une vraie clé.
 */
const BASE = process.env.EPO_OPS_URL || "https://ops.epo.org/3.2";
export const epoConfigured = () => !!(process.env.EPO_OPS_KEY && process.env.EPO_OPS_SECRET);

/** Termes techniques (anglais, langue de la plupart des publications) par matière suivie. */
export const PATENT_TERMS: Record<string, string[]> = {
  pvc: ["polyvinyl chloride"], pe: ["polyethylene"], pp: ["polypropylene"], pet: ["polyethylene terephthalate"], styreniques: ["polystyrene", "acrylonitrile butadiene styrene"],
  plastiques_primaires: ["recycled plastic", "bioplastic"],
  acier: ["steel alloy", "steelmaking"], aluminium: ["aluminium alloy", "aluminum alloy"], cuivre: ["copper alloy"], nickel: ["nickel alloy"], zinc: ["zinc coating"],
  emballages_carton: ["corrugated board", "paper packaging"], pate_papier: ["wood pulp"], bois_charpente: ["engineered wood", "cross laminated timber"],
  ciment: ["low carbon cement", "cement clinker"], caoutchouc_naturel: ["natural rubber"], coton: ["cotton fibre", "cotton fiber"],
  ble: ["wheat flour", "wheat gluten"], sucre: ["sugar substitute"], cacao: ["cocoa substitute"], composants_elec: ["semiconductor device packaging"],
  piles_batteries: ["lithium ion battery recycling", "sodium ion battery"],
  // Élargi le 03/11/2026 : câbles, mécanique, construction, agroalimentaire, chimie (la nuit, matières les moins récentes d'abord).
  cables: ["power cable insulation"], moteurs_elec: ["electric motor stator"], cartes_elec: ["printed circuit board"],
  usinage: ["machining method"], outillage: ["cutting tool coating"], transmission: ["rolling bearing"], pieces_auto: ["lightweight automotive component"], fonderie: ["foundry casting alloy"],
  structures_metal: ["steel structure connection"], verre_plat: ["float glass"], verre_creux: ["glass container"], panneaux_bois: ["wood based panel"], papier_carton: ["paperboard coating"],
  pa: ["polyamide"], pc: ["polycarbonate"], pu: ["polyurethane foam"], epoxy: ["epoxy resin"], silicones: ["silicone elastomer"], peintures: ["coating composition"],
  caoutchouc_synth: ["synthetic rubber"], pneumatiques: ["tire rubber composition"], tissus: ["technical textile"],
  mais: ["maize starch"], soja: ["soy protein"], lait: ["milk protein"], viandes: ["meat substitute"], farines: ["flour composition"],
  gaz_naturel: ["natural gas liquefaction"], electricite_gaz: ["grid energy storage"],
};

export type Patent = { material_id: string; pub_number: string; title: string; applicants: string[]; pub_date: string; url: string };

const arr = <T>(x: T | T[] | undefined | null): T[] => (x == null ? [] : Array.isArray(x) ? x : [x]);
const text = (x: unknown): string | null => (x && typeof x === "object" && "$" in x ? String((x as { $: unknown }).$) : typeof x === "string" ? x : null);
const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

/** Recherche CQL : titre ou résumé, publications de la période. */
export function cqlQuery(materialId: string, from: Date, to: Date): string | null {
  const terms = PATENT_TERMS[materialId];
  if (!terms?.length) return null;
  return `(${terms.map((t) => `ta="${t}"`).join(" or ")}) and pd within "${ymd(from)} ${ymd(to)}"`;
}

type Doc = Record<string, unknown>;

/** Titres souvent publiés EN MAJUSCULES (constaté le 02/11/2026) : remis en casse de phrase, sans point final. */
export function readableTitle(raw: string): string {
  const t = raw.replace(/\s+/g, " ").trim().replace(/\.$/, "").slice(0, 400);
  const letters = t.replace(/[^\p{L}]/gu, "");
  return letters && letters === letters.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t;
}
/** Réponse de recherche « biblio » → publications (fonction pure, testée). */
export function parseOpsSearch(json: unknown, materialId: string): Patent[] {
  const root = (json as Doc)?.["ops:world-patent-data"] as Doc | undefined;
  const result = ((root?.["ops:biblio-search"] as Doc)?.["ops:search-result"] as Doc) ?? {};
  const out: Patent[] = [];
  const seen = new Set<string>();
  for (const wrap of arr(result["exchange-documents"] as Doc | Doc[])) {
    for (const doc of arr((wrap as Doc)["exchange-document"] as Doc | Doc[])) {
      const country = String(doc["@country"] ?? "");
      const number = String(doc["@doc-number"] ?? "");
      const kind = String(doc["@kind"] ?? "");
      const bib = (doc["bibliographic-data"] as Doc) ?? {};
      const titles = arr(bib["invention-title"] as Doc | Doc[]);
      const title = text(titles.find((t) => t["@lang"] === "en") ?? titles.find((t) => t["@lang"] === "fr") ?? titles[0]);
      const ids = arr(((bib["publication-reference"] as Doc)?.["document-id"]) as Doc | Doc[]);
      const date = text((ids.find((d) => d["@document-id-type"] === "docdb") ?? ids[0])?.date);
      if (!country || !number || !title || !date || !/^\d{8}$/.test(date)) continue;
      const pub = `${country}${number}${kind}`;
      if (seen.has(pub)) continue;
      seen.add(pub);
      const applicants = arr((((bib.parties as Doc)?.applicants as Doc)?.applicant) as Doc | Doc[])
        .filter((a) => a["@data-format"] !== "original")
        .map((a) => text((a["applicant-name"] as Doc)?.name)?.replace(/\s*\[[A-Z]{2}\]\s*$/, "").replace(/\s+/g, " ").trim())
        .filter((n): n is string => !!n);
      out.push({
        material_id: materialId,
        pub_number: pub,
        title: readableTitle(title),
        applicants: [...new Set(applicants)].slice(0, 5),
        pub_date: `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`,
        url: `https://worldwide.espacenet.com/patent/search?q=pn%3D${encodeURIComponent(`${country}${number}`)}`,
      });
    }
  }
  return out;
}

let token: { value: string; until: number } | null = null;
async function accessToken(): Promise<string> {
  if (token && token.until > Date.now() + 30_000) return token.value;
  const basic = Buffer.from(`${process.env.EPO_OPS_KEY}:${process.env.EPO_OPS_SECRET}`).toString("base64");
  const res = await fetch(`${BASE}/auth/accesstoken`, {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Brevets (EPO) : authentification refusée (HTTP ${res.status})`);
  const json = (await res.json()) as { access_token?: string; expires_in?: string | number };
  if (!json.access_token) throw new Error("Brevets (EPO) : jeton absent de la réponse");
  token = { value: json.access_token, until: Date.now() + Number(json.expires_in ?? 1200) * 1000 };
  return token.value;
}

/** Quota hebdomadaire, débit dépassé ou serveur surchargé (« CLIENT.RobotDetected ») : arrêt du passage. */
export class EpoQuotaExceeded extends Error {}

/**
 * État de charge renvoyé par l'EPO (en-tête X-Throttling-Control, constaté le 02/11/2026) :
 * « overloaded (images=green:50, …, search=black:0) ». Couleur et nombre de recherches autorisées par minute.
 */
export function searchThrottle(header: string | null): { color: string; perMinute: number } | null {
  const m = /search=(\w+):(\d+)/.exec(header ?? "");
  return m ? { color: m[1], perMinute: Number(m[2]) } : null;
}

export async function fetchPatents(materialId: string, from: Date, to = new Date()): Promise<{ patents: Patent[]; throttle: ReturnType<typeof searchThrottle> }> {
  const q = cqlQuery(materialId, from, to);
  if (!q || !epoConfigured()) return { patents: [], throttle: null };
  const res = await fetch(`${BASE}/rest-services/published-data/search/biblio?q=${encodeURIComponent(q)}`, {
    headers: { Authorization: `Bearer ${await accessToken()}`, Accept: "application/json", "X-OPS-Range": "1-25" },
    signal: AbortSignal.timeout(45_000),
    cache: "no-store",
  });
  const throttle = searchThrottle(res.headers.get("x-throttling-control"));
  if (res.status === 404) return { patents: [], throttle }; // OPS répond 404 quand la recherche ne trouve rien.
  if (res.status === 403 || res.status === 429) throw new EpoQuotaExceeded(`Brevets (EPO) : quota dépassé ou serveur surchargé (HTTP ${res.status}), suite au prochain passage`);
  if (!res.ok) throw new Error(`Brevets (EPO) : HTTP ${res.status}`);
  return { patents: parseOpsSearch(await res.json(), materialId), throttle };
}
