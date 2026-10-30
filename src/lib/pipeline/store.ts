import type { ConnectorId } from "@/lib/connectors";
import type { Severity } from "@/lib/core/severity";
import type { Summary } from "@/lib/ai/summarize";
import type { DiffPart } from "@/lib/core/diff";

export type SourceRow = {
  id: string;
  organization_id: string;
  name: string;
  connector: ConnectorId;
  url: string | null;
  external_id: string | null;
};

export type VersionRow = { id: string; content: string; content_hash: string };

export type NewAlert = {
  organization_id: string;
  source_id: string;
  old_version_id: string | null;
  new_version_id: string;
  change_type: "new_document" | "modified";
  title: string;
  summary: Summary;
  diff: DiffPart[];
  severity_label: Severity;
};

export type Recipient = { user_id: string; email: string; email_alerts: boolean; min_severity: Severity };

export type RunStatus = "unchanged" | "changed" | "new_document" | "error";

/** Accès aux données du pipeline : implémenté par Supabase en production, en mémoire dans les tests. */
export interface PipelineStore {
  /** Pose le verrou de collecte ; renvoie null si une collecte est déjà en cours. */
  claimSource(sourceId: string): Promise<SourceRow | null>;
  releaseSource(sourceId: string, result: { status: RunStatus; error: string | null }): Promise<void>;
  startRun(source: SourceRow): Promise<string>;
  finishRun(runId: string, status: RunStatus, error: string | null, items: number): Promise<void>;
  lastValidVersion(sourceId: string): Promise<VersionRow | null>;
  countVersions(sourceId: string): Promise<number>;
  insertVersion(source: SourceRow, content: string, hash: string, metadata: Record<string, unknown>): Promise<string>;
  /** Renvoie null si une alerte existe déjà pour cette version (contrainte d'unicité). */
  insertAlert(alert: NewAlert): Promise<string | null>;
  recipients(organizationId: string): Promise<Recipient[]>;
  /** Réserve l'envoi dans le journal ; renvoie false s'il existe déjà (pas de double envoi). */
  reserveNotification(entry: { organization_id: string; alert_id: string; user_id: string; recipient: string }): Promise<boolean>;
  updateNotification(alertId: string, userId: string, status: NotificationStatus, error?: string | null): Promise<void>;
}

export type NotificationStatus = "sent" | "console" | "failed" | "skipped";
