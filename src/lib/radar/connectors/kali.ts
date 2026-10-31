import "server-only";
import { ConnectorNotConfigured, type RadarConnector, type RawEvent } from "../types";
import { API_URL, token, weekWindows } from "./legifrance";

/**
 * Connecteur des conventions collectives (fond KALI de Légifrance, même accès PISTE que le Journal officiel).
 * Collecte les accords et avenants publiés au Bulletin officiel des conventions collectives, puis lit la fiche
 * de chaque texte pour connaître sa convention (numéro IDCC) : les titres ne la nomment presque jamais.
 * Vérifié contre l'API de production le 31/10/2026 (≈ 10 à 20 textes par semaine).
 */

type KaliSearchResult = { titles?: Array<{ id?: string; cid?: string; title?: string }>; nature?: string; etat?: string; datePublication?: string };

/** Fiche d'un texte KALI (champs utilisés). */
export type KaliText = {
  cid?: string;
  title?: string;
  jurisState?: string;
  modifDate?: string | null;
  originePubli?: string | null;
  typeTexte?: string | null;
  libelleExtension?: string | null;
  conteneurs?: Array<{ num?: string | null; titre?: string | null }>;
};

const day = (v: unknown): string | null => {
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v ?? ""));
  return m ? m[1] : null;
};

/** « Convention collective nationale de l'industrie textile du 1er février 1951. Etendue par… » → intitulé court. */
export function conventionName(titre: string): string {
  return titre
    .replace(/\s+/g, " ")
    .split(/\.\s/)[0]
    .replace(/\s+du\s+(1er|\d{1,2})\s+\S+\s+\d{4}\s*$/i, "")
    .replace(/\.$/, "")
    .trim();
}

const ETAT: Record<string, string> = {
  VIGUEUR_ETEN: "Texte étendu : applicable à toutes les entreprises de la branche.",
  VIGUEUR_NON_ETEN: "Texte non étendu à ce jour : applicable aux entreprises adhérentes d'une organisation patronale signataire ; il le sera à toute la branche s'il est étendu par arrêté.",
};

/** Transforme une fiche KALI en publication (fonction pure, testée). Sans convention identifiée, le texte est écarté. */
export function kaliEvent(t: KaliText, published: string | null): RawEvent | null {
  const id = t.cid ?? "";
  const title = t.title?.replace(/\s+/g, " ").trim();
  const conv = t.conteneurs?.find((c) => c.num && /^\d{1,4}$/.test(c.num.trim()) && c.titre);
  if (!/^KALITEXT\d+$/.test(id) || !title || !conv) return null;
  const idcc = Number(conv.num!.trim());
  const convention = conventionName(conv.titre!);
  return {
    external_reference: id,
    title: `${title} — ${convention} (IDCC ${idcc})`,
    description: [
      `Texte de la convention collective ${convention} (IDCC ${idcc}), publié au Bulletin officiel des conventions collectives${t.originePubli ? ` (${t.originePubli})` : ""}.`,
      ETAT[t.jurisState ?? ""] ?? "",
      t.libelleExtension ? `${t.libelleExtension}.` : "",
    ].filter(Boolean).join(" "),
    published_at: published,
    effective_at: day(t.modifDate),
    source_url: `https://www.legifrance.gouv.fr/conv_coll/id/${id}`,
    metadata: { act_type: "Accord de branche", subjects: [], idcc, convention, etat: t.jurisState ?? undefined, type_texte: t.typeTexte ?? undefined },
  };
}

async function post<T>(access: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`API Légifrance (conventions collectives) : HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function fetchWindow(access: string, start: string, end: string): Promise<RawEvent[]> {
  const found: Array<{ id: string; published: string | null }> = [];
  const MAX_PAGES = 5;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const json = await post<{ results?: KaliSearchResult[] }>(access, "/search", {
      fond: "KALI",
      recherche: {
        champs: [{ typeChamp: "ALL", criteres: [{ typeRecherche: "TOUS_LES_MOTS_DANS_UN_CHAMP", valeur: "*", operateur: "ET" }], operateur: "ET" }],
        filtres: [{ facette: "DATE_PUBLICATION", dates: { start, end } }],
        pageNumber: page, pageSize: 100, sort: "PUBLICATION_DATE_DESC", typePagination: "DEFAUT", operateur: "ET",
      },
    });
    for (const r of json.results ?? []) {
      const id = r.titles?.[0]?.cid ?? r.titles?.[0]?.id;
      if (id && /^KALITEXT\d+$/.test(id)) found.push({ id, published: day(r.datePublication) });
    }
    if ((json.results?.length ?? 0) < 100) break;
    if (page === MAX_PAGES) throw new Error(`Conventions collectives : plus de ${MAX_PAGES * 100} textes du ${start} au ${end} ; collecte interrompue pour éviter une perte.`);
  }
  const out: RawEvent[] = [];
  for (const f of found) {
    const e = kaliEvent(await post<KaliText>(access, "/consult/kaliText", { id: f.id }), f.published);
    if (e) out.push(e);
  }
  return out;
}

export const kaliConnector: RadarConnector = {
  id: "kali",
  configured: () => !!process.env.PISTE_CLIENT_ID && !!process.env.PISTE_CLIENT_SECRET,
  async fetchSince(since, until = new Date()) {
    if (!this.configured()) throw new ConnectorNotConfigured("Identifiants PISTE absents (PISTE_CLIENT_ID, PISTE_CLIENT_SECRET).");
    const access = await token();
    const all: RawEvent[] = [];
    for (const w of weekWindows(since, until)) all.push(...(await fetchWindow(access, w.start, w.end)));
    return all;
  },
};
