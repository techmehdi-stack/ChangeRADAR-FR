import "server-only";
import { ConnectorNotConfigured, type RadarConnector, type RawEvent } from "../types";

/**
 * Connecteur Légifrance : API officielle de la DILA via la plateforme PISTE (OAuth2,
 * « client credentials »). Collecte les textes publiés au Journal officiel (fond JORF).
 * Vérifié contre l'API de production le 30/10/2026 (≈ 800 textes par semaine, dont ≈ 680 lois,
 * ordonnances, décrets, arrêtés et avis). Sans PISTE_CLIENT_ID / PISTE_CLIENT_SECRET, la source est
 * affichée « non connectée » et aucune donnée n'est inventée.
 */
const OAUTH_URL = process.env.PISTE_OAUTH_URL || "https://oauth.piste.gouv.fr/api/oauth/token";
export const API_URL = process.env.PISTE_API_URL || "https://api.piste.gouv.fr/dila/legifrance/lf-engine-app";

let cachedToken: { value: string; expires: number } | null = null;

/** Jeton OAuth PISTE, partagé par les connecteurs Légifrance (JORF) et conventions collectives (KALI). */
export async function token(): Promise<string> {
  const id = process.env.PISTE_CLIENT_ID;
  const secret = process.env.PISTE_CLIENT_SECRET;
  if (!id || !secret) throw new ConnectorNotConfigured("Identifiants PISTE absents (PISTE_CLIENT_ID, PISTE_CLIENT_SECRET).");
  if (cachedToken && cachedToken.expires > Date.now() + 30_000) return cachedToken.value;
  const res = await fetch(OAUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: id, client_secret: secret, scope: "openid" }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Authentification PISTE refusée (HTTP ${res.status}) : vérifiez les identifiants et l'abonnement à l'API Légifrance.`);
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) throw new Error("Réponse PISTE sans jeton d'accès.");
  cachedToken = { value: json.access_token, expires: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return cachedToken.value;
}

type SearchResult = {
  titles?: Array<{ id?: string; cid?: string; title?: string }>;
  nature?: string;
  nor?: string;
  datePublication?: string | number;
  date?: string | number;
  dateDebut?: string | number;
};

export const toDate = (v: unknown): string | null => {
  if (v == null || v === "") return null;
  const d = typeof v === "number" ? new Date(v) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
};

/** Natures de texte collectées : les normes et les avis (ex. avis aux importateurs). */
export const COLLECTED_NATURES = ["LOI", "ORDONNANCE", "DECRET", "ARRETE", "AVIS"];

/**
 * Mesures individuelles ou de gestion interne de l'administration, sans portée pour une entreprise
 * (nominations, carrières, concours…). Constaté sur l'API réelle : ≈ 40 % des arrêtés et avis.
 */
const INDIVIDUAL_MEASURE = new RegExp(
  [
    "nomination", "portant nomination", "admission à la retraite", "promotion", "tableau d.avancement", "tableau de classement", "cessation de fonctions",
    "naturalisation", "médaille", "citation à l.ordre", "délégation de signature", "portant affectation", "détachement",
    "radiation des cadres", "mise à disposition", "\\bjury\\b", "places offertes", "examen professionnel", "\\bconcours\\b",
    "vacance d.emploi", "renouvellement dans l.emploi", "société d.exercice libéral", "attributions individuelles",
    "titularisation", "intégration dans le corps", "élection", "portant agrément de (?:l.association|la fondation)",
  ].join("|"),
  "i",
);
export const isIndividualMeasure = (title: string) => INDIVIDUAL_MEASURE.test(title);

/** Identifiant de texte JORF : le `cid`, ou l'`id` sans son suffixe de version (`_01-01-2999`). */
function textId(t: { id?: string; cid?: string }): string | null {
  const raw = t.cid ?? t.id ?? "";
  const m = /^(JORFTEXT\d{6,})(?:_\d{2}-\d{2}-\d{4})?$/.exec(raw);
  return m ? m[1] : null;
}

/** Transforme une réponse de recherche JORF en publications (fonction pure, testée). */
export function parseSearchResults(results: SearchResult[]): RawEvent[] {
  const out: RawEvent[] = [];
  for (const r of results) {
    const t = r.titles?.[0];
    const id = t ? textId(t) : null;
    const title = t?.title?.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (!id || !title || isIndividualMeasure(title)) continue;
    const published = toDate(r.datePublication ?? r.date);
    out.push({
      external_reference: id,
      title,
      description: [r.nature ? `${r.nature} publié(e) au Journal officiel de la République française.` : "Texte publié au Journal officiel.", published ? `Publication : ${published}.` : ""].filter(Boolean).join(" "),
      published_at: published,
      effective_at: toDate(r.dateDebut),
      source_url: `https://www.legifrance.gouv.fr/jorf/id/${id}`,
      // NOR : identifiant du texte dont les 3 premières lettres désignent le ministère émetteur.
      metadata: { act_type: r.nature ?? undefined, subjects: [], nor: typeof r.nor === "string" && /^[A-Z]{4}\d{7}[A-Z]$/.test(r.nor) ? r.nor : undefined },
    });
  }
  return out;
}

/**
 * Découpe une période en tranches de 7 jours au plus (bornes incluses, AAAA-MM-JJ) : une semaine de JO
 * compte ≈ 700 textes, sous la limite de pagination ; la première collecte (30 jours) reste possible.
 */
export function weekWindows(since: Date, until: Date): Array<{ start: string; end: string }> {
  const day = (d: Date) => d.toISOString().slice(0, 10);
  const out: Array<{ start: string; end: string }> = [];
  const cursor = new Date(`${day(since)}T00:00:00Z`);
  const last = day(until);
  while (day(cursor) <= last) {
    const end = new Date(cursor);
    end.setUTCDate(end.getUTCDate() + 6);
    out.push({ start: day(cursor), end: day(end) < last ? day(end) : last });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return out;
}

export const legifranceConnector: RadarConnector = {
  id: "legifrance",
  configured: () => !!process.env.PISTE_CLIENT_ID && !!process.env.PISTE_CLIENT_SECRET,
  async fetchSince(since, until = new Date()) {
    const access = await token();
    const all: RawEvent[] = [];
    for (const w of weekWindows(since, until)) all.push(...(await fetchWindow(access, w.start, w.end)));
    return all;
  },
};

async function fetchWindow(access: string, start: string, end: string): Promise<RawEvent[]> {
    const all: RawEvent[] = [];
    const MAX_PAGES = 20;
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await fetch(`${API_URL}/search`, {
        method: "POST",
        headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          fond: "JORF",
          recherche: {
            champs: [{ typeChamp: "ALL", criteres: [{ typeRecherche: "TOUS_LES_MOTS_DANS_UN_CHAMP", valeur: "*", operateur: "ET" }], operateur: "ET" }],
            filtres: [
              { facette: "DATE_PUBLICATION", dates: { start, end } },
              { facette: "NATURE", valeurs: COLLECTED_NATURES },
            ],
            pageNumber: page, pageSize: 100, sort: "PUBLICATION_DATE_DESC", typePagination: "DEFAUT", operateur: "ET",
          },
        }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw new Error(`API Légifrance : HTTP ${res.status}`);
      const json = (await res.json()) as { results?: SearchResult[]; totalResultNumber?: number };
      const items = parseSearchResults(json.results ?? []);
      all.push(...items);
      if ((json.results?.length ?? 0) < 100) break;
      // Jamais de perte silencieuse : une période trop chargée est signalée en erreur (relancer sur une période plus courte).
      if (page === MAX_PAGES) throw new Error(`Légifrance : plus de ${MAX_PAGES * 100} textes du ${start} au ${end} (${json.totalResultNumber ?? "?"}) ; collecte interrompue pour éviter une perte.`);
    }
    return all;
}
