import type { SupabaseClient } from "@supabase/supabase-js";
import { EpoQuotaExceeded, PATENT_TERMS, epoConfigured, fetchPatents, type Patent } from "./epo";

/**
 * Collecte nocturne (tâche « brevets ») : publications des 60 derniers jours, une requête par matière (≈ 25, très en
 * deçà du quota gratuit de 4 Go par semaine). Rythme réglé sur l'état de charge annoncé par l'EPO ; en cas de
 * surcharge (constaté le 02/11/2026 : « too busy to serve robots »), arrêt et reprise au passage suivant par les
 * matières les moins récemment collectées. Publications de plus d'un an supprimées.
 */
const MIN_GAP_MS = 3_000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Constaté en production le 02/11/2026 : 298 s pour 22 matières, au ras de la limite de 300 s d'une fonction Vercel.
const BUDGET_MS = 230_000;

export async function collectPatents(db: SupabaseClient, wait = sleep, budgetMs = BUDGET_MS) {
  const started = Date.now();
  if (!epoConfigured()) return { skipped: "EPO_OPS_KEY et EPO_OPS_SECRET non configurés (compte gratuit à créer sur developers.epo.org)" };
  const from = new Date(Date.now() - 60 * 86_400_000);
  // Ordre : matières jamais collectées, puis les moins récemment collectées.
  const { data: done } = await db.from("patent_publications").select("material_id, fetched_at").order("fetched_at", { ascending: false }).limit(5000);
  const last = new Map<string, string>();
  for (const d of done ?? []) if (!last.has(d.material_id)) last.set(d.material_id, d.fetched_at);
  const order = Object.keys(PATENT_TERMS).sort((a, b) => (last.get(a) ?? "").localeCompare(last.get(b) ?? ""));

  let saved = 0;
  let fetched = 0;
  let gap = MIN_GAP_MS;
  const errors: string[] = [];
  for (const id of order) {
    if (Date.now() - started > budgetMs) break;
    try {
      const { patents, throttle } = await fetchPatents(id, from);
      fetched += 1;
      if (patents.length) {
        const { error } = await db.from("patent_publications").upsert(patents.map((p) => ({ ...p, fetched_at: new Date().toISOString() })), { onConflict: "material_id,pub_number" });
        if (error) throw new Error(error.message);
        saved += patents.length;
      }
      if (throttle?.color === "black" || throttle?.color === "red") {
        errors.push(`EPO surchargé (recherche « ${throttle.color} ») : suite au prochain passage`);
        break;
      }
      gap = Math.max(MIN_GAP_MS, throttle?.perMinute ? Math.ceil(60_000 / throttle.perMinute) : MIN_GAP_MS);
    } catch (e) {
      errors.push(`${id} : ${(e as Error).message}`);
      if (e instanceof EpoQuotaExceeded) break;
    }
    await wait(gap);
  }
  await db.from("patent_publications").delete().lt("pub_date", new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10));
  return { saved, fetched, remaining: order.length - fetched, errors };
}

export type PatentRow = Omit<Patent, "material_id"> & { materials: string[] };

/** Une ligne par brevet (fonction pure, testée) : un même brevet peut concerner plusieurs matières. Plus récents d'abord. */
export function mergePatents(rows: Patent[]): PatentRow[] {
  const byNumber = new Map<string, PatentRow>();
  for (const { material_id, ...p } of rows) {
    const cur = byNumber.get(p.pub_number);
    if (cur) {
      if (!cur.materials.includes(material_id)) cur.materials.push(material_id);
    } else byNumber.set(p.pub_number, { ...p, materials: [material_id] });
  }
  return [...byNumber.values()].sort((a, b) => b.pub_date.localeCompare(a.pub_date));
}

/** Onglet « Brevets » de la Presse : toutes les publications conservées (12 mois) sur ces matières. */
export async function loadPatentList(db: SupabaseClient, materialIds: string[], limit = 1000): Promise<PatentRow[]> {
  const ids = materialIds.filter((id) => PATENT_TERMS[id]);
  if (!ids.length) return [];
  const { data } = await db.from("patent_publications").select("material_id, pub_number, title, applicants, pub_date, url").in("material_id", ids).order("pub_date", { ascending: false }).limit(limit);
  return mergePatents((data ?? []) as Patent[]);
}

/** 3 publications au plus par matière, des 90 derniers jours, les plus récentes d'abord. */
export async function loadPatents(db: SupabaseClient, materialIds: string[]): Promise<Record<string, Patent[]>> {
  const ids = materialIds.filter((id) => PATENT_TERMS[id]);
  if (!ids.length) return {};
  const since = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);
  const { data } = await db.from("patent_publications").select("material_id, pub_number, title, applicants, pub_date, url").in("material_id", ids).gte("pub_date", since).order("pub_date", { ascending: false }).limit(ids.length * 10);
  const out: Record<string, Patent[]> = {};
  for (const p of (data ?? []) as Patent[]) {
    const list = (out[p.material_id] ??= []);
    if (list.length < 3) list.push(p);
  }
  return out;
}
