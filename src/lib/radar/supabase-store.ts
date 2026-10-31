import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RadarStore } from "./collect";
import type { Classification, RawEvent } from "./types";
import { bofipConnector } from "./connectors/bofip";
import { eurlexConnector } from "./connectors/eurlex";
import { federalRegisterConnector } from "./connectors/federal-register";
import { kaliConnector } from "./connectors/kali";
import { legifranceConnector } from "./connectors/legifrance";
import type { RadarConnector } from "./types";

export const RADAR_CONNECTORS: Record<string, RadarConnector> = { eurlex: eurlexConnector, legifrance: legifranceConnector, kali: kaliConnector, bofip: bofipConnector, federal_register: federalRegisterConnector };

function row(e: RawEvent, c: Classification, hash: string) {
  return {
    title: e.title,
    description: e.description,
    summary: c.summary,
    category: c.category,
    published_at: e.published_at,
    effective_at: c.effective_date ?? e.effective_at,
    source_url: e.source_url,
    content_hash: hash,
    severity: c.severity,
    confidence: c.confidence,
    sectors: c.sectors,
    countries: c.countries,
    evidence: c.evidence,
    uncertainties: c.uncertainties,
    classification_method: c.method,
    themes: c.themes,
    metadata: e.metadata,
  };
}

/** Implémentation Supabase (client service role : les événements externes sont communs et en lecture seule pour les clients). */
export function supabaseRadarStore(db: SupabaseClient): RadarStore {
  return {
    async source(id) {
      const { data } = await db.from("external_sources").select("id, active, last_checked_at").eq("id", id).maybeSingle();
      return data;
    },
    async startRun(sourceId) {
      const { data, error } = await db.from("external_collection_runs").insert({ source_id: sourceId }).select("id").single();
      if (error) throw error;
      return data.id as string;
    },
    async finishRun(runId, sourceId, r) {
      const now = new Date().toISOString();
      await db.from("external_collection_runs").update({
        finished_at: now, status: r.status, items_seen: r.seen, items_new: r.created, items_updated: r.updated, error_message: r.error,
      }).eq("id", runId);
      // La fenêtre de collecte n'avance qu'après un succès : une erreur sera rattrapée au passage suivant.
      await db.from("external_sources").update({ last_status: r.status, last_error: r.error, ...(r.status === "ok" ? { last_checked_at: now } : {}) }).eq("id", sourceId);
    },
    async existing(sourceId, refs) {
      const map = new Map();
      for (let i = 0; i < refs.length; i += 200) {
        const { data, error } = await db.from("external_events").select("id, external_reference, content_hash, version").eq("source_id", sourceId).in("external_reference", refs.slice(i, i + 200));
        if (error) throw error;
        (data ?? []).forEach((d) => map.set(d.external_reference, { id: d.id, content_hash: d.content_hash, version: d.version }));
      }
      return map;
    },
    async insert(sourceId, e, c, hash) {
      const { data, error } = await db.from("external_events").insert({ source_id: sourceId, external_reference: e.external_reference, ...row(e, c, hash) }).select("id").single();
      if (error) throw error;
      await db.from("event_versions").insert({ event_id: data.id, version_number: 1, content: { title: e.title, description: e.description, published_at: e.published_at, effective_at: e.effective_at }, content_hash: hash });
      return data.id as string;
    },
    async update(eventId, version, e, c, hash) {
      const { error } = await db.from("external_events").update({ ...row(e, c, hash), version, updated_at: new Date().toISOString() }).eq("id", eventId);
      if (error) throw error;
      await db.from("event_versions").insert({ event_id: eventId, version_number: version, content: { title: e.title, description: e.description, published_at: e.published_at, effective_at: e.effective_at }, content_hash: hash });
    },
  };
}
