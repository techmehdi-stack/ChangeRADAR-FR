import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAutoProfile } from "@/lib/company/auto-profile";
import { fetchBodacc, fetchCompany, toSnapshot } from "@/lib/suppliers/sources";
import { lastAccountsFiling } from "@/lib/suppliers/signals";
import { bodaccSignals, titleCites, watchDiff, type CompanySignal, type WatchSnapshot } from "./signals";
import { boampSignals, fetchBoampAwards } from "./boamp";

type Row = { id: string; organization_id: string; siren: string; name: string; snapshot: WatchSnapshot | null };
type Context = { press: Array<{ title: string; url: string; seen_at: string; domain: string | null }>; events: Array<{ id: string; title: string; published_at: string | null; category: string }> };

const REFRESH_DAYS = 7;
const BATCH = 30;

/** Presse (30 jours) et textes du Radar (90 jours), lus une seule fois par passage pour toutes les entreprises. */
async function loadContext(db: SupabaseClient): Promise<Context> {
  const d = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  const [{ data: press }, { data: events }] = await Promise.all([
    db.from("press_articles").select("title, url, seen_at, domain").gte("seen_at", d(30)).limit(3000),
    db.from("external_events").select("id, title, published_at, category").gte("published_at", d(90).slice(0, 10)).limit(10000),
  ]);
  return { press: press ?? [], events: events ?? [] };
}

/** Articles et textes officiels dont le titre cite l'entreprise (fonction pure). */
export function citations(name: string, ctx: Context): CompanySignal[] {
  const out: CompanySignal[] = [];
  const seen = new Set<string>();
  for (const a of ctx.press) {
    if (seen.has(a.url) || !titleCites(a.title, name)) continue;
    seen.add(a.url);
    out.push({ source: "presse", source_ref: a.url, kind: "presse", severity: "info", title: a.title, detail: `Presse non vérifiée${a.domain ? ` — ${a.domain}` : ""}.`, event_date: a.seen_at.slice(0, 10), url: a.url });
  }
  for (const e of ctx.events) {
    if (!titleCites(e.title, name)) continue;
    out.push({ source: "radar", source_ref: e.id, kind: e.category, severity: e.category === "commercial" || e.category === "geopolitical" ? "important" : "info", title: e.title, detail: "Texte officiel qui cite l'entreprise.", event_date: e.published_at, url: `/radar/${e.id}` });
  }
  return out;
}

async function checkOne(db: SupabaseClient, row: Row, ctx: Context) {
  const api = await fetchCompany(row.siren);
  const bodacc = await fetchBodacc(row.siren, 100);
  const auto = await fetchAutoProfile(row.siren, row.name);
  const snapshot: WatchSnapshot = {
    company: toSnapshot(api, lastAccountsFiling(bodacc)),
    icpe_sites: auto.icpe_sites,
    egapro: auto.egapro,
    bilan_ges: auto.bilan_ges,
  };
  const since = row.snapshot ? null : new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  // Marchés publics : 12 mois au premier passage (y compris pour les entreprises suivies avant leur ajout), puis 30 jours ;
  // les doublons sont ignorés à l'enregistrement.
  snapshot.boamp = true;
  const boampSince = new Date(Date.now() - (row.snapshot?.boamp ? 30 : 365) * 86_400_000).toISOString().slice(0, 10);
  const awards = boampSignals(await fetchBoampAwards(row.name, boampSince), row.siren, row.name);
  const signals = [...bodaccSignals(bodacc, since), ...watchDiff(row.snapshot, snapshot), ...citations(row.name, ctx), ...awards];
  if (signals.length) {
    const { error } = await db.from("company_signals").upsert(
      signals.map((s) => ({ ...s, organization_id: row.organization_id, company_id: row.id })),
      { onConflict: "company_id,source,source_ref", ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
  }
  await db.from("watched_companies").update({ snapshot, last_checked_at: new Date().toISOString(), last_error: null }).eq("id", row.id);
  return signals.length;
}

/**
 * Vérification des entreprises suivies : jamais vérifiées ou vérifiées il y a plus de 7 jours, 30 par passage
 * (tâche « fournisseurs », chaque jour). `ids` : vérification immédiate après un ajout.
 */
export async function checkWatchedCompanies(db: SupabaseClient, ids?: string[]) {
  let q = db.from("watched_companies").select("id, organization_id, siren, name, snapshot");
  if (ids?.length) q = q.in("id", ids);
  else q = q.or(`last_checked_at.is.null,last_checked_at.lt.${new Date(Date.now() - REFRESH_DAYS * 86_400_000).toISOString()}`).order("last_checked_at", { ascending: true, nullsFirst: true }).limit(BATCH);
  const { data: rows, error } = await q;
  if (error) throw new Error(error.message);
  if (!rows?.length) return { checked: 0, signals: 0, errors: 0 };
  const ctx = await loadContext(db);
  let signals = 0;
  let errors = 0;
  for (const row of rows as Row[]) {
    try {
      signals += await checkOne(db, row, ctx);
    } catch (e) {
      errors += 1;
      await db.from("watched_companies").update({ last_error: (e as Error).message.slice(0, 300), last_checked_at: new Date().toISOString() }).eq("id", row.id);
    }
  }
  return { checked: rows.length, signals, errors };
}
