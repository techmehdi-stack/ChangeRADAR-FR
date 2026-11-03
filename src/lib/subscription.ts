/** Essai gratuit et abonnement (sans paiement en ligne : l'activation se fait sur demande). */
export const TRIAL_DAYS = 14;
export type SubscriptionStatus = "essai" | "actif" | "expire";
export type SubscriptionState = { status: SubscriptionStatus; active: boolean; daysLeft: number | null; endsAt: string | null };

/**
 * État effectif de l'abonnement. Un essai dont la date est dépassée est traité comme expiré même si la
 * tâche nocturne n'est pas encore passée (aucun accès gagné entre minuit et la maintenance).
 */
export function subscriptionState(status: string | null | undefined, trialEndsAt: string | null | undefined, now = new Date()): SubscriptionState {
  if (status === "actif") return { status: "actif", active: true, daysLeft: null, endsAt: null };
  if (status === "expire") return { status: "expire", active: false, daysLeft: 0, endsAt: trialEndsAt ?? null };
  if (!trialEndsAt) return { status: "essai", active: true, daysLeft: null, endsAt: null };
  const ms = new Date(trialEndsAt).getTime() - now.getTime();
  if (ms <= 0) return { status: "expire", active: false, daysLeft: 0, endsAt: trialEndsAt };
  return { status: "essai", active: true, daysLeft: Math.ceil(ms / 86_400_000), endsAt: trialEndsAt };
}

/** Jours restants auxquels un rappel est envoyé aux administrateurs. */
export const REMINDER_DAYS = [7, 1] as const;
/** Jour de l'essai (depuis la création de l'espace) où part l'e-mail d'accompagnement. */
export const CHECKIN_DAY = 3;
