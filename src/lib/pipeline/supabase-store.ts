import type { SupabaseClient } from "@supabase/supabase-js";
import type { NewAlert, PipelineStore, Recipient, SourceRow, VersionRow } from "./store";

const LOCK_TIMEOUT_MS = 10 * 60 * 1000;
const UNIQUE_VIOLATION = "23505";

/** Implémentation Supabase du pipeline, avec le client service role (côté serveur uniquement). */
export function supabaseStore(db: SupabaseClient): PipelineStore {
  return {
    async claimSource(sourceId) {
      const staleBefore = new Date(Date.now() - LOCK_TIMEOUT_MS).toISOString();
      const { data, error } = await db
        .from("sources")
        .update({ checking_since: new Date().toISOString() })
        .eq("id", sourceId)
        .or(`checking_since.is.null,checking_since.lt.${staleBefore}`)
        .select("id, organization_id, name, connector, url, external_id")
        .maybeSingle<SourceRow>();
      if (error) throw error;
      return data;
    },

    async releaseSource(sourceId, { status, error }) {
      const patch: Record<string, unknown> = {
        checking_since: null,
        last_checked_at: new Date().toISOString(),
        last_result: status,
        last_error: error,
      };
      if (status === "error") patch.status = "error";
      const { error: e } = await db.from("sources").update(patch).eq("id", sourceId);
      if (e) throw e;
      // Une source en erreur redevient active dès qu'une collecte réussit.
      if (status !== "error") await db.from("sources").update({ status: "active" }).eq("id", sourceId).eq("status", "error");
    },

    async startRun(source) {
      const { data, error } = await db
        .from("check_runs")
        .insert({ source_id: source.id, organization_id: source.organization_id })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },

    async finishRun(runId, status, errorMessage, items) {
      const { error } = await db
        .from("check_runs")
        .update({ status, error_message: errorMessage, items_processed: items, finished_at: new Date().toISOString() })
        .eq("id", runId);
      if (error) throw error;
    },

    async lastValidVersion(sourceId) {
      const { data, error } = await db
        .from("document_versions")
        .select("id, content, content_hash")
        .eq("source_id", sourceId)
        .eq("fetch_status", "ok")
        .order("fetched_at", { ascending: false })
        .limit(1)
        .maybeSingle<VersionRow>();
      if (error) throw error;
      return data;
    },

    async countVersions(sourceId) {
      const { count, error } = await db
        .from("document_versions")
        .select("id", { count: "exact", head: true })
        .eq("source_id", sourceId);
      if (error) throw error;
      return count ?? 0;
    },

    async insertVersion(source, content, hash, metadata) {
      const { data, error } = await db
        .from("document_versions")
        .insert({ source_id: source.id, organization_id: source.organization_id, content, content_hash: hash, metadata })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },

    async insertAlert(alert: NewAlert) {
      const { data, error } = await db.from("alerts").insert(alert).select("id").single();
      if (error?.code === UNIQUE_VIOLATION) return null;
      if (error) throw error;
      return data.id as string;
    },

    async recipients(organizationId) {
      const { data, error } = await db
        .from("profiles")
        .select("id, email, notification_preferences")
        .eq("organization_id", organizationId);
      if (error) throw error;
      return (data ?? []).map(
        (p): Recipient => ({
          user_id: p.id,
          email: p.email,
          email_alerts: p.notification_preferences?.email_alerts ?? true,
          min_severity: p.notification_preferences?.min_severity ?? "info",
        }),
      );
    },

    async reserveNotification(entry) {
      const { error } = await db.from("notification_log").insert({ ...entry, status: "skipped" });
      if (error?.code === UNIQUE_VIOLATION) return false;
      if (error) throw error;
      return true;
    },

    async updateNotification(alertId, userId, status, errorMessage = null) {
      const { error } = await db
        .from("notification_log")
        .update({ status, error: errorMessage })
        .eq("alert_id", alertId)
        .eq("user_id", userId);
      if (error) throw error;
    },
  };
}
