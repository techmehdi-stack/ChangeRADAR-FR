import type { SupabaseClient } from "@supabase/supabase-js";
import type { Recipient } from "@/lib/pipeline/store";
import type { SupplierRow, SupplierStore } from "./check-supplier";

const LOCK_TIMEOUT_MS = 10 * 60 * 1000;
const UNIQUE_VIOLATION = "23505";

/** Implémentation Supabase (client service role, serveur uniquement). */
export function supabaseSupplierStore(db: SupabaseClient): SupplierStore {
  return {
    async claim(id) {
      const staleBefore = new Date(Date.now() - LOCK_TIMEOUT_MS).toISOString();
      const { data, error } = await db
        .from("suppliers")
        .update({ checking_since: new Date().toISOString() })
        .eq("id", id)
        .eq("monitored", true)
        .or(`checking_since.is.null,checking_since.lt.${staleBefore}`)
        .select("id, organization_id, siren, name, snapshot")
        .maybeSingle<SupplierRow>();
      if (error) throw error;
      return data;
    },

    async release(id, { status, error, changes }) {
      const patch: Record<string, unknown> = {
        checking_since: null,
        last_checked_at: new Date().toISOString(),
        last_result: status === "error" ? "error" : changes > 0 ? "changed" : "unchanged",
        last_error: error,
      };
      if (status === "error") patch.status = "error";
      const { error: e } = await db.from("suppliers").update(patch).eq("id", id);
      if (e) throw e;
      if (status !== "error") await db.from("suppliers").update({ status: "active" }).eq("id", id).eq("status", "error");
    },

    async insertEvents(supplier, events) {
      if (!events.length) return [];
      const rows = events.map((e) => ({ ...e, organization_id: supplier.organization_id, supplier_id: supplier.id }));
      // ignoreDuplicates : la contrainte (supplier_id, source, source_ref) écarte les événements déjà connus.
      const { data, error } = await db
        .from("supplier_events")
        .upsert(rows, { onConflict: "supplier_id,source,source_ref", ignoreDuplicates: true })
        .select("id, source, source_ref, kind, severity, title, detail, event_date, url, raw");
      if (error) throw error;
      return data ?? [];
    },

    async events(supplierId) {
      const { data, error } = await db
        .from("supplier_events")
        .select("severity, status, event_date, title")
        .eq("supplier_id", supplierId);
      if (error) throw error;
      return data ?? [];
    },

    async saveSnapshot(id, snapshot, vigilance) {
      const { error } = await db.from("suppliers").update({ snapshot, vigilance: vigilance.level, name: snapshot.name }).eq("id", id);
      if (error) throw error;
    },

    async recipients(organizationId) {
      const { data, error } = await db.from("profiles").select("id, email, notification_preferences").eq("organization_id", organizationId);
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

    async reserveNotification(e) {
      const { error } = await db.from("supplier_notification_log").insert({ ...e, status: "skipped" });
      if (error?.code === UNIQUE_VIOLATION) return false;
      if (error) throw error;
      return true;
    },

    async updateNotification(eventId, userId, status, errorMessage = null) {
      const { error } = await db.from("supplier_notification_log").update({ status, error: errorMessage }).eq("event_id", eventId).eq("user_id", userId);
      if (error) throw error;
    },
  };
}
