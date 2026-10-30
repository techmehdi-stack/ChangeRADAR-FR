import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientInfo } from "./request";

export type AuditEntry = {
  organizationId: string | null;
  userId: string | null;
  email?: string | null;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
};

/**
 * Enregistre une action sensible dans le journal d'audit (écriture serveur uniquement).
 * Ne fait jamais échouer l'action métier : une erreur d'audit est seulement signalée dans les logs.
 */
export async function audit(entry: AuditEntry): Promise<void> {
  try {
    const { ip, userAgent } = await clientInfo();
    const { error } = await createAdminClient().from("audit_log").insert({
      organization_id: entry.organizationId,
      user_id: entry.userId,
      actor_email: entry.email ?? null,
      action: entry.action,
      target_type: entry.targetType ?? null,
      target_id: entry.targetId ?? null,
      details: entry.details ?? {},
      ip,
      user_agent: userAgent,
    });
    if (error) throw error;
  } catch (e) {
    console.error(`[audit] écriture impossible (${entry.action}) :`, (e as Error).message);
  }
}
