import { connectors, type Connector, type ConnectorId } from "@/lib/connectors";
import { detectChange } from "@/lib/core/detect";
import { computeDiff, diffAsText } from "@/lib/core/diff";
import { severityFromDiff, SEVERITY_LABELS, type Severity } from "@/lib/core/severity";
import { claudeSummarizer, type Summarizer } from "@/lib/ai/summarize";
import { alertEmail, defaultMailer, type Mailer } from "@/lib/email";
import type { PipelineStore, RunStatus } from "./store";

export type CheckDeps = {
  store: PipelineStore;
  summarize?: Summarizer;
  mailer?: Mailer;
  connectorFor?: (id: ConnectorId) => Connector;
  appUrl?: string;
};

export type CheckOutcome =
  | { status: "busy" }
  | { status: RunStatus; alertId?: string | null; error?: string };

const SEVERITY_RANK: Record<Severity, number> = { info: 0, important: 1, critique: 2 };

/**
 * Vérifie une source : collecte → normalisation → empreinte → comparaison → version
 * → alerte unique → résumé → notifications. Une erreur de collecte est journalisée
 * et ne supprime jamais la dernière version valide.
 */
export async function checkSource(sourceId: string, deps: CheckDeps): Promise<CheckOutcome> {
  const { store } = deps;
  const summarize = deps.summarize ?? claudeSummarizer;
  const mailer = deps.mailer ?? defaultMailer;
  const connectorFor = deps.connectorFor ?? ((id: ConnectorId) => connectors[id]);
  const appUrl = deps.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";

  const source = await store.claimSource(sourceId);
  if (!source) return { status: "busy" };

  const runId = await store.startRun(source);
  try {
    const previous = await store.lastValidVersion(source.id);
    const count = await store.countVersions(source.id);
    const doc = await connectorFor(source.connector).fetch(source, { previousVersionCount: count });
    const detection = detectChange(previous?.content_hash ?? null, doc.content);

    if (detection.kind === "unchanged") {
      await finish(store, source.id, runId, "unchanged", null, 1);
      return { status: "unchanged" };
    }

    const versionId = await store.insertVersion(source, doc.content, detection.hash, doc.metadata);

    // Première collecte : la version sert de référence, sans alerte.
    if (detection.kind === "new_document" || !previous) {
      await finish(store, source.id, runId, "new_document", null, 1);
      return { status: "new_document", alertId: null };
    }

    const diff = computeDiff(previous.content, doc.content);
    const diffText = diff.reliable ? diffAsText(diff) : "(comparaison détaillée impossible : document trop volumineux)";
    const summary = await summarize({ sourceName: source.name, diffText, newContent: doc.content });
    if (!diff.reliable) summary.warnings.push("Comparaison fiable impossible pour ce document : consultez la source.");
    const severity = severityFromDiff(diffText);

    const alertId = await store.insertAlert({
      organization_id: source.organization_id,
      source_id: source.id,
      old_version_id: previous.id,
      new_version_id: versionId,
      change_type: "modified",
      title: `${source.name} — document modifié`,
      summary,
      diff: diff.parts,
      severity_label: severity,
    });

    if (alertId) {
      const recipients = await store.recipients(source.organization_id);
      for (const r of recipients) {
        const wanted = r.email_alerts && SEVERITY_RANK[severity] >= SEVERITY_RANK[r.min_severity];
        if (!wanted) continue;
        const email = alertEmail({
          to: r.email,
          title: `${source.name} — document modifié`,
          detectedAt: new Date(),
          summary: summary.changes,
          severity: SEVERITY_LABELS[severity],
          sourceUrl: source.url?.startsWith("http") ? source.url : null,
          alertUrl: `${appUrl}/alertes/${alertId}`,
        });
        // Réservation dans le journal AVANT envoi : en cas de relance, pas de second e-mail.
        const reserved = await store.reserveNotification({
          organization_id: source.organization_id, alert_id: alertId, user_id: r.user_id, recipient: r.email,
        });
        if (!reserved) continue;
        try {
          await store.updateNotification(alertId, r.user_id, await mailer(email));
        } catch (e) {
          await store.updateNotification(alertId, r.user_id, "failed", (e as Error).message);
        }
      }
    }

    await finish(store, source.id, runId, "changed", null, 1);
    return { status: "changed", alertId };
  } catch (e) {
    const message = (e as Error).message || "Erreur inconnue";
    await finish(store, source.id, runId, "error", message, 0);
    return { status: "error", error: message };
  }
}

async function finish(store: PipelineStore, sourceId: string, runId: string, status: RunStatus, error: string | null, items: number) {
  await store.finishRun(runId, status, error, items);
  await store.releaseSource(sourceId, { status, error });
}
