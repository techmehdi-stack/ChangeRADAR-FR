import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchAutoProfile, type AutoProfile, type FieldSource } from "./auto-profile";
import { EMPLOYEE_RANGES } from "@/lib/labels";
import { parseIdcc } from "@/lib/scoring/profile";
import { analyzeRecentForOrg } from "@/lib/scoring/store";

const REFRESH_DAYS = 30;
const BATCH = 20;

type OrgRow = { id: string; siren: string; employee_count: string | null; idcc: string | null; icpe: boolean; public_profile: { sources?: Record<string, FieldSource> } | null };
export type ProfileChange = { field: "employee_count" | "idcc" | "icpe"; label: string; update: Record<string, unknown> };

const rangeLabel = (v: string | null) => EMPLOYEE_RANGES.find((r) => r.value === v)?.label ?? "non renseigné";

/**
 * Évolutions à appliquer (fonction pure, testée). Une valeur saisie par l'entreprise (« déclaré ») n'est jamais
 * écrasée ; une convention ou une installation classée apparue est ajoutée, jamais retirée automatiquement.
 */
export function profileChanges(org: OrgRow, fresh: AutoProfile): ProfileChange[] {
  const declared = (f: string) => org.public_profile?.sources?.[f]?.certainty === "declaree";
  const out: ProfileChange[] = [];
  if (fresh.employee_count && fresh.employee_count !== org.employee_count && !declared("employee_count")) {
    out.push({ field: "employee_count", label: `Effectif : ${rangeLabel(org.employee_count)} → ${rangeLabel(fresh.employee_count)}`, update: { employee_count: fresh.employee_count } });
  }
  const current = parseIdcc(org.idcc);
  const added = fresh.idcc.filter((n) => !current.includes(n));
  if (added.length && !declared("idcc")) {
    out.push({ field: "idcc", label: `Convention collective ajoutée : IDCC ${added.join(", ")}`, update: { idcc: [...current, ...added].join(", ") } });
  }
  if (fresh.icpe && !org.icpe) {
    out.push({ field: "icpe", label: `Installation classée trouvée : ${fresh.icpe_sites.map((s) => `${s.commune ?? s.siret} (${s.regime.toLowerCase()})`).join(", ")}`, update: { icpe: true } });
  }
  return out;
}

/**
 * Mise à jour mensuelle des profils créés depuis les registres publics (tâche « maintenance »), 20 par passage.
 * Les administrateurs sont prévenus de chaque évolution ; l'analyse est recalculée si le profil change.
 */
export async function refreshPublicProfiles(db: SupabaseClient, now = new Date()) {
  const limit = new Date(now.getTime() - REFRESH_DAYS * 86_400_000).toISOString();
  const { data: orgs, error } = await db.from("organizations")
    .select("id, siren, employee_count, idcc, icpe, public_profile")
    .not("siren", "is", null).neq("subscription_status", "expire")
    .or(`profile_refreshed_at.is.null,profile_refreshed_at.lt.${limit}`)
    .order("profile_refreshed_at", { ascending: true, nullsFirst: true }).limit(BATCH);
  if (error) throw new Error(error.message);
  let refreshed = 0;
  let changed = 0;
  let failed = 0;
  for (const org of (orgs ?? []) as OrgRow[]) {
    let fresh: AutoProfile;
    try {
      fresh = await fetchAutoProfile(org.siren);
    } catch {
      failed += 1;
      continue; // nouvel essai au prochain passage : la date de mise à jour n'avance pas
    }
    const changes = profileChanges(org, fresh);
    const sources = { ...(org.public_profile?.sources ?? {}) };
    for (const c of changes) if (fresh.sources[c.field]) sources[c.field] = fresh.sources[c.field];
    await db.from("organizations").update({
      ...Object.assign({}, ...changes.map((c) => c.update)),
      public_profile: { ...(org.public_profile ?? {}), naf: fresh.naf, egapro: fresh.egapro, bilan_ges: fresh.bilan_ges, icpe_sites: fresh.icpe_sites, establishments_checked: fresh.establishments_checked, sources, fetched_at: fresh.fetched_at },
      profile_refreshed_at: fresh.fetched_at,
    }).eq("id", org.id);
    refreshed += 1;
    if (!changes.length) continue;
    changed += 1;
    const { data: admins } = await db.from("profiles").select("id").eq("organization_id", org.id).eq("role", "admin");
    const day = now.toISOString().slice(0, 10);
    await db.from("notifications").upsert(
      (admins ?? []).map((a) => ({ organization_id: org.id, user_id: a.id, type: "profile_update", title: "Votre profil de veille a été mis à jour", message: `D'après les registres publics : ${changes.map((c) => c.label).join(" ; ")}. Vérifiez-le dans Paramètres.`, link: "/parametres#profil", ref_key: `${org.id}:${day}` })),
      { onConflict: "user_id,type,ref_key", ignoreDuplicates: true },
    );
    await analyzeRecentForOrg(db, org.id);
  }
  return { refreshed, changed, failed };
}
