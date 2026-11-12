import "server-only";
import { runDueChecks, runDueExternalCollections, runDueSupplierChecks } from "@/lib/pipeline/run-due";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyOverdueActions } from "@/lib/actions/overdue";
import { reanalyzeEvents } from "@/lib/scoring/store";
import { runTrialMaintenance } from "@/lib/trial";
import { purgeExpiredTrials } from "@/lib/organization-purge";
import { ENGINE_VERSION } from "@/lib/scoring/engine";
import { refreshPublicProfiles } from "@/lib/company/refresh";
import { runWeeklyDigest } from "@/lib/digest";
import { collectPrices } from "@/lib/prices/store";
import { collectPress } from "@/lib/press/store";
import { collectSectorProcedures } from "@/lib/press/procedures-run";
import { collectPatents } from "@/lib/patents/store";
import { checkWatchedCompanies } from "@/lib/watch/run";
import { runSupplierIntelligence } from "@/lib/supplier-intel/run";
import { runImmediateAlerts } from "@/lib/immediate-alerts";
import { runSupplyBriefs } from "@/lib/supply-alerts/ai";
import { precomputeTextChanges } from "@/lib/radar/changes-fetch";
import { runNewsletter } from "@/lib/newsletter";
import { siteBase } from "@/lib/structured-data";

/** Alertes immédiates après une collecte ; une erreur d'envoi n'échoue pas la collecte. */
async function alertsAfter<T extends object>(result: T): Promise<T & { alertes: unknown }> {
  try {
    return { ...result, alertes: await runImmediateAlerts(createAdminClient()) };
  } catch (e) {
    return { ...result, alertes: { error: (e as Error).message } };
  }
}

/**
 * Tâches planifiées, appelables séparément (workflows n8n) ou ensemble (`/api/cron/check`).
 * Chacune est idempotente : la relancer ne crée ni doublon d'alerte ni doublon d'e-mail.
 */
export const TASKS = {
  radar: {
    label: "Collecte des sources externes (EUR-Lex, Légifrance…), analyse d'impact et prix des matières (INSEE)",
    run: async () => {
      const collections = await runDueExternalCollections();
      // Prix des matières : une fois par jour au plus ; une erreur INSEE n'empêche pas la veille réglementaire.
      let prices: unknown;
      try {
        prices = await collectPrices(createAdminClient());
      } catch (e) {
        prices = { error: (e as Error).message };
      }
      // Avant les alertes : un e-mail sur un texte important peut ainsi signaler son avant/après.
      const comparaisons = await precomputeTextChanges(createAdminClient(), 45_000).catch((e: Error) => ({ error: e.message }));
      return alertsAfter({ collections, prices, comparaisons });
    },
  },
  sources: { label: "Vérification des sources suivies (détection de changements, alertes)", run: async () => { const r = await runDueChecks(); return { checked: r.length, results: r }; } },
  fournisseurs: {
    label: "Santé financière des fournisseurs, concurrents et clients suivis (Sirene, BODACC, Géorisques)",
    run: async () => {
      const r = await runDueSupplierChecks();
      // Concurrents et clients : une erreur n'empêche pas la vigilance fournisseurs.
      let watched: unknown;
      try {
        watched = await checkWatchedCompanies(createAdminClient());
      } catch (e) {
        watched = { error: (e as Error).message };
      }
      return alertsAfter({ checked: r.length, results: r, watched });
    },
  },
  retards: {
    label: "Notifications des actions en retard, puis comparaison avant/après des textes restants",
    run: async () => {
      const overdue = await notifyOverdueActions(createAdminClient());
      const comparaisons = await precomputeTextChanges(createAdminClient(), 200_000).catch((e: Error) => ({ error: e.message }));
      return { overdue, comparaisons };
    },
  },
  maintenance: {
    label: "Purge des données expirées, fin des essais et rappels J-7 / J-1, recalcul après évolution du moteur",
    run: async () => {
      const db = createAdminClient();
      const { error: e1 } = await db.rpc("purge_rate_limits");
      if (e1) throw new Error(e1.message);
      const { data, error } = await db.rpc("purge_expired_data");
      if (error) throw new Error(error.message);
      const trial = await runTrialMaintenance(db);
      const purgedAfterTrial = await purgeExpiredTrials(db);
      // Après une évolution du moteur de score : recalcul des analyses produites par une version antérieure.
      const { data: stale } = await db.from("impact_analyses").select("organization_id, event_id").lt("engine_version", ENGINE_VERSION).limit(5000);
      const byOrg = new Map<string, string[]>();
      (stale ?? []).forEach((r) => byOrg.set(r.organization_id, [...(byOrg.get(r.organization_id) ?? []), r.event_id]));
      for (const [org, eventIds] of byOrg) await reanalyzeEvents(db, org, eventIds);
      // Profils créés depuis les registres publics : mise à jour mensuelle (effectif, convention, installations classées).
      const profiles = await refreshPublicProfiles(db);
      return { purged: data, trial, purgedAfterTrial, reanalysed: stale?.length ?? 0, profiles };
    },
  },
  resume: { label: "Résumé hebdomadaire par e-mail (à lancer le lundi matin)", run: () => runWeeklyDigest(createAdminClient()) },
  // Hors de /api/cron/check : jusqu'à 3 minutes et demie (débit GDELT limité), à planifier à part une fois par jour.
  presse: { label: "Presse et communiqués (GDELT, Commission européenne, EIA)", run: () => collectPress(createAdminClient()) },
  // Après la presse : procédures collectives du BODACC rattachées au secteur par le code NAF (onglet « Votre secteur »).
  procedures: { label: "Procédures collectives par secteur (BODACC, code NAF)", run: () => collectSectorProcedures(createAdminClient()) },
  // Une fois par semaine (Office européen des brevets : compte gratuit, quota de 4 Go par semaine).
  // Après la presse : rapprochement des nouveaux articles avec les fournisseurs surveillés (aucun appel externe par fournisseur).
  veille: { label: "Veille fournisseurs : actualités rapprochées du référentiel, analyse et score de risque", run: async () => {
      const intelligence = await runSupplierIntelligence(createAdminClient());
      // Explication des alertes achats : sans clé, rien n'est fait ; une erreur n'empêche pas les alertes.
      const briefs = await runSupplyBriefs(createAdminClient()).catch((e: Error) => ({ error: e.message }));
      return alertsAfter({ ...intelligence, briefs });
    } },
  // Chaque jour : la tâche ne fait rien hors calendrier (aperçu la veille du premier mardi, envoi à partir du premier mardi).
  lettre: { label: "Lettre de veille mensuelle : aperçu à l'éditeur, puis envoi aux abonnés le premier mardi", run: () => runNewsletter(createAdminClient(), { base: siteBase() }) },
  brevets: { label: "Brevets récents sur les matières (Office européen des brevets)", run: () => collectPatents(createAdminClient()) },
} as const;

export type TaskName = keyof typeof TASKS;
export const isTaskName = (v: unknown): v is TaskName => typeof v === "string" && Object.hasOwn(TASKS, v);
