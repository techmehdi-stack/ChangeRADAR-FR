import { subscriptionState } from "@/lib/subscription";

/**
 * Pilotage de la plateforme (page réservée à l'éditeur) : qui a accès, et indicateurs de suivi commercial (fonctions
 * pures, testées). Les mots de passe ne sont jamais lisibles : Supabase n'en garde qu'une empreinte.
 */
const DEFAULT_ADMINS = ["tech.mehdi@gmail.com", "contact@shiftscope.fr", "contact@changeradar.fr"];

/** Adresses autorisées : PLATFORM_ADMIN_EMAILS (séparées par des virgules), sinon l'éditeur. */
export function platformAdmins(env: Record<string, string | undefined> = process.env): string[] {
  const list = (env.PLATFORM_ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return list.length ? list : DEFAULT_ADMINS;
}
export const isPlatformAdmin = (email: string | null | undefined, env?: Record<string, string | undefined>) => !!email && platformAdmins(env).includes(email.trim().toLowerCase());

export type OrgActivity = { suppliers: number; watched: number; actions: number; imports: number };

/** Statut commercial lisible d'une organisation. */
export function orgStatus(status: string | null, trialEndsAt: string | null, now = new Date()): { label: string; color: "blue" | "green" | "red" | "amber" | "gray" } {
  const s = subscriptionState(status, trialEndsAt, now);
  if (s.status === "actif") return { label: "Abonné", color: "green" };
  if (s.status === "expire") return { label: "Essai terminé", color: "red" };
  if (s.daysLeft == null) return { label: "Essai", color: "blue" };
  return { label: `Essai · ${s.daysLeft} j restant${s.daysLeft > 1 ? "s" : ""}`, color: s.daysLeft <= 3 ? "amber" : "blue" };
}

/**
 * À relancer : essai en cours, et soit aucune connexion depuis 3 jours, soit rien de configuré (ni fournisseur suivi,
 * ni concurrent, ni import) après 2 jours. Ce sont les comptes qui risquent de ne jamais voir la valeur de l'outil.
 */
export function needsFollowUp(p: { status: string | null; trialEndsAt: string | null; createdAt: string; lastSignIn: string | null; activity: OrgActivity }, now = new Date()): string | null {
  if (subscriptionState(p.status, p.trialEndsAt, now).status !== "essai") return null;
  const day = 86_400_000;
  const age = (now.getTime() - new Date(p.createdAt).getTime()) / day;
  if (!p.lastSignIn || (now.getTime() - new Date(p.lastSignIn).getTime()) / day > 3) return "pas de connexion depuis 3 jours";
  if (age >= 2 && !p.activity.suppliers && !p.activity.watched && !p.activity.imports) return "rien de configuré";
  return null;
}

/** Comptage par organisation d'une liste de lignes `{ organization_id }`. */
export function countByOrg(rows: Array<{ organization_id: string }>): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r.organization_id, (m.get(r.organization_id) ?? 0) + 1);
  return m;
}
