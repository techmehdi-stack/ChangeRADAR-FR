import type { SupabaseClient } from "@supabase/supabase-js";
import { EpoQuotaExceeded, PATENT_TERMS, epoConfigured, fetchPatents, type Patent } from "./epo";

/**
 * Collecte hebdomadaire (tâche « brevets ») : publications des 60 derniers jours pour chaque matière, une requête par
 * matière (≈ 25 par semaine, très en deçà du quota gratuit de 4 Go). Publications de plus d'un an supprimées.
 */
export async function collectPatents(db: SupabaseClient) {
  if (!epoConfigured()) return { skipped: "EPO_OPS_KEY et EPO_OPS_SECRET non configurés (compte gratuit à créer sur developers.epo.org)" };
  const from = new Date(Date.now() - 60 * 86_400_000);
  let saved = 0;
  const errors: string[] = [];
  for (const id of Object.keys(PATENT_TERMS)) {
    try {
      const rows = await fetchPatents(id, from);
      if (rows.length) {
        const { error } = await db.from("patent_publications").upsert(rows, { onConflict: "material_id,pub_number", ignoreDuplicates: true });
        if (error) throw new Error(error.message);
        saved += rows.length;
      }
    } catch (e) {
      errors.push(`${id} : ${(e as Error).message}`);
      if (e instanceof EpoQuotaExceeded) break;
    }
  }
  await db.from("patent_publications").delete().lt("pub_date", new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10));
  return { saved, errors };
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
