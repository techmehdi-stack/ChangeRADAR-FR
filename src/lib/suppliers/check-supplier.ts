import { alertEmail, defaultMailer, type Mailer } from "@/lib/email";
import { SEVERITY_LABELS, type Severity } from "@/lib/core/severity";
import type { NotificationStatus, Recipient } from "@/lib/pipeline/store";
import { publicSources, type SupplierSources, toSnapshot } from "./sources";
import { bodaccToEvent, computeVigilance, lastAccountsFiling, snapshotEvents, type EventForVigilance } from "./signals";
import type { CompanySnapshot, SupplierEventInput, Vigilance } from "./types";

export type SupplierRow = { id: string; organization_id: string; siren: string; name: string; snapshot: CompanySnapshot | null };

export interface SupplierStore {
  claim(id: string): Promise<SupplierRow | null>;
  release(id: string, result: { status: "ok" | "error"; error: string | null; changes: number }): Promise<void>;
  /** Insère les événements ; ignore ceux déjà connus. Renvoie uniquement les nouveaux, avec leur id. */
  insertEvents(supplier: SupplierRow, events: Array<SupplierEventInput & { is_baseline: boolean; status: string }>): Promise<Array<SupplierEventInput & { id: string }>>;
  events(supplierId: string): Promise<EventForVigilance[]>;
  saveSnapshot(id: string, snapshot: CompanySnapshot, vigilance: Vigilance): Promise<void>;
  recipients(organizationId: string): Promise<Recipient[]>;
  reserveNotification(e: { organization_id: string; event_id: string; user_id: string; recipient: string }): Promise<boolean>;
  updateNotification(eventId: string, userId: string, status: NotificationStatus, error?: string | null): Promise<void>;
}

export type SupplierCheckDeps = { store: SupplierStore; sources?: SupplierSources; mailer?: Mailer; appUrl?: string; now?: () => Date };

export type SupplierCheckOutcome =
  | { status: "busy" }
  | { status: "baseline" | "ok"; newEvents: number; vigilance: Vigilance }
  | { status: "error"; error: string };

const RANK: Record<Severity, number> = { info: 0, important: 1, critique: 2 };
/** Les e-mails fournisseurs ne partent qu'à partir du niveau « important » (pas de bruit pour un simple dépôt de comptes). */
const MIN_EMAIL_SEVERITY: Severity = "important";

/**
 * Vérifie un fournisseur : état Sirene + annonces BODACC → nouveaux événements (sans doublon)
 * → niveau de vigilance → e-mails. La première vérification importe l'historique sans notifier.
 */
export async function checkSupplier(id: string, deps: SupplierCheckDeps): Promise<SupplierCheckOutcome> {
  const { store } = deps;
  const sources = deps.sources ?? publicSources;
  const mailer = deps.mailer ?? defaultMailer;
  const appUrl = deps.appUrl ?? process.env.APP_URL ?? "http://localhost:3000";
  const now = deps.now?.() ?? new Date();

  const supplier = await store.claim(id);
  if (!supplier) return { status: "busy" };

  try {
    const [company, annonces] = await Promise.all([sources.company(supplier.siren), sources.bodacc(supplier.siren)]);
    const snapshot = toSnapshot(company, lastAccountsFiling(annonces));
    const baseline = supplier.snapshot === null;

    const candidates: SupplierEventInput[] = [
      ...annonces.map(bodaccToEvent),
      ...(supplier.snapshot ? snapshotEvents(supplier.snapshot, snapshot) : []),
    ];
    const recentCutoff = now.getTime() - 24 * 30.44 * 86_400_000;
    const inserted = await store.insertEvents(
      supplier,
      candidates.map((e) => ({
        ...e,
        is_baseline: baseline,
        // Historique : les faits récents et significatifs restent à examiner, le reste est classé.
        status: !baseline
          ? "nouveau"
          : RANK[e.severity] >= RANK.important && e.event_date && new Date(e.event_date).getTime() >= recentCutoff
            ? "a_examiner"
            : "traite",
      })),
    );

    const vigilance = computeVigilance(snapshot, await store.events(supplier.id), now);
    await store.saveSnapshot(supplier.id, snapshot, vigilance);

    if (!baseline && inserted.length) {
      const recipients = await store.recipients(supplier.organization_id);
      for (const ev of inserted) {
        for (const r of recipients) {
          const min = RANK[r.min_severity] > RANK[MIN_EMAIL_SEVERITY] ? r.min_severity : MIN_EMAIL_SEVERITY;
          if (!r.email_alerts || RANK[ev.severity] < RANK[min]) continue;
          const reserved = await store.reserveNotification({ organization_id: supplier.organization_id, event_id: ev.id, user_id: r.user_id, recipient: r.email });
          if (!reserved) continue;
          const email = alertEmail({
            to: r.email,
            title: `Fournisseur ${snapshot.name} — ${ev.title}`,
            detectedAt: now,
            summary: [ev.detail ?? ev.title, "Source publique officielle ; information à vérifier avant toute décision."],
            severity: SEVERITY_LABELS[ev.severity],
            sourceUrl: ev.url,
            alertUrl: `${appUrl}/fournisseurs/${supplier.id}`,
          });
          try {
            await store.updateNotification(ev.id, r.user_id, await mailer(email));
          } catch (e) {
            await store.updateNotification(ev.id, r.user_id, "failed", (e as Error).message);
          }
        }
      }
    }

    await store.release(supplier.id, { status: "ok", error: null, changes: inserted.length });
    return { status: baseline ? "baseline" : "ok", newEvents: inserted.length, vigilance };
  } catch (e) {
    const message = (e as Error).message || "Erreur inconnue";
    await store.release(supplier.id, { status: "error", error: message, changes: 0 });
    return { status: "error", error: message };
  }
}
