import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { API_URL, token } from "./connectors/legifrance";
import { articleLabel, diffArticle, extractArticleRefs, modifiedBy, normalizeArticle, type ArticleChange } from "./changes";

const TIMEOUT_MS = 8_000;
const BUDGET_MS = 18_000;
/** Une version d'article n'est cherchée que parmi les plus récentes : le texte vient de paraître. */
const MAX_VERSIONS = 5;

type ApiVersion = { id: string; dateDebut?: number };
type ApiArticle = { id?: string; cid?: string; texteHtml?: string; texte?: string; articleVersions?: ApiVersion[]; lienModifications?: Array<{ textCid?: string; linkType?: string }> };

async function post<T>(path: string, body: unknown): Promise<T | null> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store",
  });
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
  const articles = [...(text?.articles ?? []), ...(text?.sections ?? []).flatMap((s) => s.articles ?? [])];
  const body = articles.map((a) => (a.content ?? a.texte ?? "").replace(/<[^>]+>/g, " ")).join(" ").replace(/l['’]\s*article/gi, "article");
  const byName = await codes();
  const refs = extractArticleRefs(body, [...byName.keys()]);
  const out: ArticleChange[] = [];
  const started = Date.now();
  for (const r of refs) {
    // Budget dépassé : erreur, donc rien de conservé et nouvel essai à la visite suivante (jamais un résultat partiel).
    if (Date.now() - started > BUDGET_MS) throw new Error("Comparaison trop longue : nouvel essai à la prochaine consultation.");
    const change = await compareArticle(textCid, byName.get(r.code)!, r.num, r.code).catch(() => null);
    if (change) out.push(change);
  }
  return out;
}

/**
 * Comparaison d'un texte, calculée à la première consultation puis conservée (y compris « rien à comparer »). Seuls les
 * textes du Journal officiel sont concernés. Une erreur de l'API n'est pas conservée : nouvel essai à la visite suivante.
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
    console.error("[ce qui change]", (e as Error).message);
    return [];
  }
}
