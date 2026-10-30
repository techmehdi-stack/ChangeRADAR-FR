import { sha256 } from "@/lib/core/hash";
import { ConnectorNotConfigured, type Classification, type RadarConnector, type RawEvent } from "./types";

export type StoredEvent = { id: string; content_hash: string; version: number };

/** Accès aux données du radar : Supabase (clé service) en production, mémoire dans les tests. */
export interface RadarStore {
  source(id: string): Promise<{ id: string; active: boolean; last_checked_at: string | null } | null>;
  startRun(sourceId: string): Promise<string>;
  finishRun(runId: string, sourceId: string, r: { status: "ok" | "error" | "not_configured"; seen: number; created: number; updated: number; error: string | null }): Promise<void>;
  existing(sourceId: string, refs: string[]): Promise<Map<string, StoredEvent>>;
  insert(sourceId: string, e: RawEvent, c: Classification, hash: string): Promise<string>;
  /** Nouvelle version d'un événement déjà connu (publication modifiée). */
  update(eventId: string, version: number, e: RawEvent, c: Classification, hash: string): Promise<void>;
}

export type CollectDeps = { store: RadarStore; connector: RadarConnector; classify: (e: RawEvent, sourceId: string) => Promise<Classification>; now?: () => Date };
export type CollectOutcome = { status: "ok" | "error" | "not_configured" | "inactive"; seen: number; created: number; updated: number; error?: string; changedIds?: string[] };

const FIRST_WINDOW_DAYS = 30;
const OVERLAP_DAYS = 3;

/** Empreinte du contenu publié : une modification du titre, du texte ou des dates crée une nouvelle version. */
export function eventHash(e: RawEvent): string {
  return sha256(JSON.stringify([e.title.trim(), e.description.trim(), e.published_at, e.effective_at]));
}

/**
 * Collecte d'une source externe : publications nouvelles → classées et enregistrées ;
 * publications connues dont le contenu a changé → nouvelle version ; inchangées → ignorées.
 * Jamais d'événement inventé : une source non configurée est journalisée comme telle.
 */
export async function collectSource(sourceId: string, deps: CollectDeps): Promise<CollectOutcome> {
  const { store, connector } = deps;
  const now = deps.now?.() ?? new Date();
  const src = await store.source(sourceId);
  if (!src || !src.active) return { status: "inactive", seen: 0, created: 0, updated: 0 };

  const runId = await store.startRun(sourceId);
  if (!connector.configured()) {
    const error = "Source non connectée : identifiants manquants.";
    await store.finishRun(runId, sourceId, { status: "not_configured", seen: 0, created: 0, updated: 0, error });
    return { status: "not_configured", seen: 0, created: 0, updated: 0, error };
  }

  const since = src.last_checked_at
    ? new Date(new Date(src.last_checked_at).getTime() - OVERLAP_DAYS * 86_400_000)
    : new Date(now.getTime() - FIRST_WINDOW_DAYS * 86_400_000);

  try {
    const items = await connector.fetchSince(since, now);
    // Une même référence ne doit être traitée qu'une fois par collecte.
    const unique = [...new Map(items.map((i) => [i.external_reference, i])).values()];
    const known = await store.existing(sourceId, unique.map((i) => i.external_reference));
    let created = 0;
    let updated = 0;
    const changedIds: string[] = [];
    for (const item of unique) {
      const hash = eventHash(item);
      const prev = known.get(item.external_reference);
      if (prev && prev.content_hash === hash) continue;
      const c = await deps.classify(item, sourceId);
      if (prev) {
        await store.update(prev.id, prev.version + 1, item, c, hash);
        changedIds.push(prev.id);
        updated += 1;
      } else {
        changedIds.push(await store.insert(sourceId, item, c, hash));
        created += 1;
      }
    }
    await store.finishRun(runId, sourceId, { status: "ok", seen: unique.length, created, updated, error: null });
    return { status: "ok", seen: unique.length, created, updated, changedIds };
  } catch (e) {
    const notConf = e instanceof ConnectorNotConfigured;
    const raw = (e as Error).message || "Erreur inconnue";
    const error = /aborted due to timeout|timed? ?out/i.test(raw) ? "Délai de réponse de la source dépassé : nouvel essai à la prochaine collecte." : raw;
    await store.finishRun(runId, sourceId, { status: notConf ? "not_configured" : "error", seen: 0, created: 0, updated: 0, error });
    return { status: notConf ? "not_configured" : "error", seen: 0, created: 0, updated: 0, error };
  }
}
