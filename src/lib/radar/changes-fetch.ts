import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { API_URL, token } from "./connectors/legifrance";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  articleLabel, diffArticle, extractArticleRefs, failureOutcome, hasChanges, LegifranceUnavailable, modifiedBy, normalizeArticle, orderPending, TextTooLong,
  type ArticleChange, type PendingText,
} from "./changes";

const TIMEOUT_MS = 8_000;
const BUDGET_MS = 18_000;
/** Une version d'article n'est cherchée que parmi les plus récentes : le texte vient de paraître. */
const MAX_VERSIONS = 5;

type ApiVersion = { id: string; dateDebut?: number };
type ApiArticle = { id?: string; cid?: string; texteHtml?: string; texte?: string; articleVersions?: ApiVersion[]; lienModifications?: Array<{ textCid?: string; linkType?: string }> };

async function post<T>(path: string, body: unknown): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store",
    });
  } catch (e) {
    // Réseau coupé ou délai dépassé : Légifrance est injoignable, rien ne doit être conservé.
    throw new LegifranceUnavailable(`Légifrance injoignable : ${(e as Error).message}`);
  }
  // Service saturé ou indisponible : erreur, pour que rien ne soit conservé. Un article introuvable reste un simple « rien ».
  if (res.status === 429 || res.status === 503) throw new LegifranceUnavailable(`Légifrance indisponible (${res.status})`);
  return res.ok ? ((await res.json()) as T) : null;
}

let codeList: { at: number; byName: Map<string, string> } | null = null;
/** Codes en vigueur : nom en minuscules → identifiant (conservé 24 heures). */
async function codes(): Promise<Map<string, string>> {
  if (codeList && Date.now() - codeList.at < 86_400_000) return codeList.byName;
  const json = await post<{ results?: Array<{ titre?: string; title?: string; cid?: string; id?: string }> }>("/list/code", { pageSize: 200, pageNumber: 1, states: ["VIGUEUR"] });
  const byName = new Map<string, string>();
  for (const c of json?.results ?? []) {
    const name = (c.titre ?? c.title ?? "").replace(/\s+/g, " ").trim().toLowerCase();
    const id = c.cid ?? c.id;
    if (name && id) byName.set(name, id);
  }
  if (byName.size) codeList = { at: Date.now(), byName };
  return byName;
}

const getArticle = async (id: string) => (await post<{ article?: ApiArticle }>("/consult/getArticle", { id }))?.article ?? null;

/** Comparaison d'un article : la version produite par ce texte et celle d'avant ; `null` si le lien n'est pas établi. */
async function compareArticle(textCid: string, codeId: string, num: string, code: string): Promise<ArticleChange | null> {
  const current = (await post<{ article?: ApiArticle }>("/consult/getArticleWithIdAndNum", { id: codeId, num }))?.article;
  const versions = [...(current?.articleVersions ?? [])].sort((x, y) => (y.dateDebut ?? 0) - (x.dateDebut ?? 0));
  for (let i = 0; i < Math.min(versions.length - 1, MAX_VERSIONS); i++) {
    const after = await getArticle(versions[i].id);
    if (!after || !modifiedBy(after.lienModifications, textCid)) continue;
    const before = await getArticle(versions[i + 1].id);
    if (!before) return null;
    const parts = diffArticle(normalizeArticle(before.texteHtml ?? before.texte), normalizeArticle(after.texteHtml ?? after.texte));
    if (!parts) return null;
    return { num, label: articleLabel(num), code, url: `https://www.legifrance.gouv.fr/codes/article_lc/${versions[i].id}`, from: versions[i].dateDebut ? new Date(versions[i].dateDebut!).toISOString().slice(0, 10) : null, parts };
  }
  return null;
}

/** Articles de codes modifiés par un texte du Journal officiel. */
export async function computeTextChanges(textCid: string): Promise<ArticleChange[]> {
  const text = await post<{ articles?: Array<{ content?: string; texte?: string }>; sections?: Array<{ articles?: Array<{ content?: string; texte?: string }> }> }>("/consult/jorf", { textCid });
  // Texte introuvable : nouvel essai plus tard, sans bloquer les autres textes.
  if (!text) throw new Error(`Texte ${textCid} indisponible sur Légifrance.`);
  const articles = [...(text.articles ?? []), ...(text.sections ?? []).flatMap((s) => s.articles ?? [])];
  const body = articles.map((a) => (a.content ?? a.texte ?? "").replace(/<[^>]+>/g, " ")).join(" ").replace(/l['’]\s*article/gi, "article");
  const byName = await codes();
  // Sans la liste des codes, « rien à comparer » serait conservé à tort.
  if (!byName.size) throw new LegifranceUnavailable("Liste des codes indisponible.");
  const refs = extractArticleRefs(body, [...byName.keys()]);
  const out: ArticleChange[] = [];
  const started = Date.now();
  for (const r of refs) {
    // Texte trop long à comparer : abandon définitif (jamais un résultat partiel), pour ne pas le recalculer à chaque passage.
    if (Date.now() - started > BUDGET_MS) throw new TextTooLong(`Texte ${textCid} trop long à comparer.`);
    const change = await compareArticle(textCid, byName.get(r.code)!, r.num, r.code);
    if (change) out.push(change);
  }
  return out;
}

/**
 * Comparaison d'un texte, calculée à la première consultation puis conservée (y compris « rien à comparer » et « trop
 * long »). Seuls les textes du Journal officiel sont concernés. Une indisponibilité n'est pas conservée : nouvel essai plus tard.
 */
export async function loadTextChanges(eventId: string, sourceId: string, reference: string): Promise<ArticleChange[]> {
  if (sourceId !== "legifrance" || !/^JORFTEXT\d+$/.test(reference)) return [];
  const db = createAdminClient();
  const { data } = await db.from("text_changes").select("changes").eq("event_id", eventId).maybeSingle();
  if (data) return data.changes as ArticleChange[];
  try {
    const changes = await computeTextChanges(reference);
    await db.from("text_changes").upsert({ event_id: eventId, changes });
    return changes;
  } catch (e) {
    if (failureOutcome(e) === "store_empty") await db.from("text_changes").upsert({ event_id: eventId, changes: [] });
    console.error("[ce qui change]", (e as Error).message);
    return [];
  }
}

const DAYS = 30;
const MAX_ERRORS = 3;

/**
 * Comparaison à l'avance des textes récents du Journal officiel, pour signaler l'avant/après dans la liste du Radar et dans
 * les e-mails. Les textes qui comptent pour un client passent d'abord ; le reste suit au passage suivant. Un texte trop long
 * est mis de côté pour de bon ; un texte introuvable est réessayé au passage suivant sans bloquer les autres. Seules trois
 * indisponibilités de Légifrance de suite arrêtent le passage, sans rien conserver.
 */
export async function precomputeTextChanges(db: SupabaseClient, budgetMs: number) {
  const started = Date.now();
  const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
  const [{ data: texts, error }, { data: urgent }] = await Promise.all([
    db.from("external_events").select("id, external_reference, published_at").eq("source_id", "legifrance").gte("published_at", since).order("published_at", { ascending: false }).limit(3000),
    db.from("impact_analyses").select("event_id, external_events!inner(source_id, published_at)").in("level", ["critique", "eleve"]).eq("external_events.source_id", "legifrance").gte("external_events.published_at", since).limit(3000),
  ]);
  if (error) throw new Error(error.message);
  const done = new Set<string>();
  const ids = (texts ?? []).map((t) => t.id as string);
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("text_changes").select("event_id").in("event_id", ids.slice(i, i + 200));
    (data ?? []).forEach((d) => done.add(d.event_id as string));
  }
  const pending = orderPending((texts ?? []) as PendingText[], done, new Set((urgent ?? []).map((u) => u.event_id as string)));
  let compared = 0;
  let withChanges = 0;
  let tooLong = 0;
  let skipped = 0;
  let outages = 0;
  for (const t of pending) {
    if (Date.now() - started > budgetMs || outages >= MAX_ERRORS) break;
    try {
      const changes = await computeTextChanges(t.external_reference);
      const { error: e } = await db.from("text_changes").upsert({ event_id: t.id, changes });
      if (e) throw new Error(e.message);
      compared += 1;
      if (changes.length) withChanges += 1;
      outages = 0;
    } catch (e) {
      const outcome = failureOutcome(e);
      if (outcome === "store_empty") {
        await db.from("text_changes").upsert({ event_id: t.id, changes: [] });
        tooLong += 1;
      } else if (outcome === "stop_count") outages += 1;
      else skipped += 1;
      console.error("[ce qui change]", (e as Error).message);
    }
  }
  return { pending: pending.length, compared, withChanges, tooLong, skipped, stopped: outages >= MAX_ERRORS };
}

/** Lot de textes interrogé à la fois : une liste d'identifiants trop longue dépasserait la taille d'adresse acceptée. */
const IDS_PER_QUERY = 100;

/** Textes de cette liste qui ont un avant/après. Donnée publique, lue par le serveur seul. */
export async function textsWithChanges(db: SupabaseClient, eventIds: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  for (let i = 0; i < eventIds.length; i += IDS_PER_QUERY) {
    const { data, error } = await db.from("text_changes").select("event_id, changes").in("event_id", eventIds.slice(i, i + IDS_PER_QUERY));
    if (error) throw new Error(error.message);
    (data ?? []).filter((d) => hasChanges(d.changes)).forEach((d) => out.add(d.event_id as string));
  }
  return out;
}
