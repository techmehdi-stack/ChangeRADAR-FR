import { randomUUID } from "node:crypto";
import type { NewAlert, NotificationStatus, PipelineStore, Recipient, RunStatus, SourceRow } from "@/lib/pipeline/store";

type Version = { id: string; source_id: string; content: string; content_hash: string; at: number };

/** Implémentation en mémoire du PipelineStore, fidèle aux contraintes d'unicité de la base. */
export function memoryStore(sources: SourceRow[], recipients: Recipient[] = []) {
  const locks = new Set<string>();
  const versions: Version[] = [];
  const alerts: Array<NewAlert & { id: string }> = [];
  const runs: Array<{ id: string; source_id: string; status: RunStatus | "running"; error: string | null }> = [];
  const notifications = new Map<string, { recipient: string; status: NotificationStatus; error?: string | null }>();
  const sourceState = new Map<string, { last_result?: RunStatus; last_error?: string | null }>();
  let clock = 0;

  const store: PipelineStore = {
    async claimSource(id) {
      const s = sources.find((x) => x.id === id);
      if (!s || locks.has(id)) return null;
      locks.add(id);
      return s;
    },
    async releaseSource(id, r) {
      locks.delete(id);
      sourceState.set(id, { last_result: r.status, last_error: r.error });
    },
    async startRun(source) {
      const id = randomUUID();
      runs.push({ id, source_id: source.id, status: "running", error: null });
      return id;
    },
    async finishRun(id, status, error) {
      const r = runs.find((x) => x.id === id)!;
      r.status = status;
      r.error = error;
    },
    async lastValidVersion(sourceId) {
      const list = versions.filter((v) => v.source_id === sourceId).sort((a, b) => b.at - a.at);
      return list[0] ? { id: list[0].id, content: list[0].content, content_hash: list[0].content_hash } : null;
    },
    async countVersions(sourceId) {
      return versions.filter((v) => v.source_id === sourceId).length;
    },
    async insertVersion(source, content, hash) {
      const id = randomUUID();
      versions.push({ id, source_id: source.id, content, content_hash: hash, at: ++clock });
      return id;
    },
    async insertAlert(alert) {
      if (alerts.some((a) => a.new_version_id === alert.new_version_id)) return null;
      const id = randomUUID();
      alerts.push({ ...alert, id });
      return id;
    },
    async recipients() {
      return recipients;
    },
    async reserveNotification(e) {
      const key = `${e.alert_id}:${e.user_id}`;
      if (notifications.has(key)) return false;
      notifications.set(key, { recipient: e.recipient, status: "skipped" });
      return true;
    },
    async updateNotification(alertId, userId, status, error) {
      const n = notifications.get(`${alertId}:${userId}`)!;
      n.status = status;
      n.error = error;
    },
  };

  return { store, versions, alerts, runs, notifications, locks, sourceState };
}
