import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkSource } from "./check-source";
import { supabaseStore } from "./supabase-store";
import { checkSupplier } from "@/lib/suppliers/check-supplier";
import { supabaseSupplierStore } from "@/lib/suppliers/supabase-store";
import { generateImpactSafely } from "@/lib/impact/store";
import { collectSource } from "@/lib/radar/collect";
import { classify } from "@/lib/radar/classify";
import { RADAR_CONNECTORS, supabaseRadarStore } from "@/lib/radar/supabase-store";
import { analyzeEventsForAllOrgs } from "@/lib/scoring/store";

const INTERVAL_MS = { hourly: 3600_000, daily: 86_400_000, weekly: 7 * 86_400_000 } as const;
/** Fournisseurs : une vérification par jour suffit (le BODACC paraît quotidiennement). */
const SUPPLIER_INTERVAL_MS = 86_400_000;

/** Vérifie toutes les sources actives (ou en erreur) dont l'échéance est atteinte. */
export async function runDueChecks(limit = 25) {
  const db = createAdminClient();
  const { data, error } = await db
    .from("sources")
    .select("id, frequency, last_checked_at, organization:organizations!inner(subscription_status)")
    .in("status", ["active", "error"])
    .neq("organization.subscription_status", "expire") // essai terminé : plus de collecte ni d'e-mail
    .order("last_checked_at", { ascending: true, nullsFirst: true })
    .limit(200);
  if (error) throw error;

  const now = Date.now();
  const due = (data ?? [])
    .filter((s) => !s.last_checked_at || now - new Date(s.last_checked_at).getTime() >= INTERVAL_MS[s.frequency as keyof typeof INTERVAL_MS] - 60_000)
    .slice(0, limit);

  const store = supabaseStore(db);
  const results = [];
  // Séquentiel : volume modéré, et charge minimale pour les sites sources.
  for (const s of due) {
    const r = await checkSource(s.id, { store });
    if (r.status === "changed" && r.alertId) await generateImpactSafely(db, r.alertId);
    results.push({ id: s.id, ...r });
  }
  return results;
}

/** Collecte les sources externes du Radar (EUR-Lex, Légifrance…) arrivées à échéance. */
export async function runDueExternalCollections(force = false) {
  const db = createAdminClient();
  const { data, error } = await db.from("external_sources").select("id, frequency_hours, last_checked_at").eq("active", true);
  if (error) throw error;
  const store = supabaseRadarStore(db);
  const results = [];
  for (const s of data ?? []) {
    const due = force || !s.last_checked_at || Date.now() - new Date(s.last_checked_at).getTime() >= s.frequency_hours * 3600_000 - 60_000;
    const connector = RADAR_CONNECTORS[s.id];
    if (!due || !connector) continue;
    const r = await collectSource(s.id, { store, connector, classify });
    // Chaque nouvelle publication est aussitôt rapportée aux données de chaque organisation.
    if (r.changedIds?.length) await analyzeEventsForAllOrgs(db, r.changedIds);
    results.push({ id: s.id, ...r, changedIds: undefined });
  }
  return results;
}

/** Vérifie les fournisseurs suivis dont la dernière vérification date de plus d'un jour. */
export async function runDueSupplierChecks(limit = 50) {
  const db = createAdminClient();
  const before = new Date(Date.now() - SUPPLIER_INTERVAL_MS + 60_000).toISOString();
  const { data, error } = await db
    .from("suppliers")
    .select("id, organization:organizations!inner(subscription_status)")
    .eq("monitored", true)
    .in("status", ["active", "error"])
    .neq("organization.subscription_status", "expire")
    .or(`last_checked_at.is.null,last_checked_at.lt.${before}`)
    .order("last_checked_at", { ascending: true, nullsFirst: true })
    .limit(limit);
  if (error) throw error;

  const store = supabaseSupplierStore(db);
  const results = [];
  for (const s of data ?? []) {
    results.push({ id: s.id, ...(await checkSupplier(s.id, { store })) });
    // Débit limité des API publiques : petite pause entre deux fournisseurs.
    await new Promise((r) => setTimeout(r, 400));
  }
  return results;
}
