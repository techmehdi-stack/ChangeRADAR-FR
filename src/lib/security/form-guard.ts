/**
 * Protections du formulaire public de démo et de devis (fonctions pures, testées). Elles visent les envois de spam
 * constatés le 10/11/2026 : adresse sur un domaine gratuit, message qui recopie le site et pousse un lien.
 */

/** Délai minimal entre l'affichage et l'envoi : en dessous, l'envoi vient presque toujours d'un robot. */
export const MIN_FILL_MS = 3_000;
/** Formulaire affiché depuis plus d'un jour : jeton périmé (page laissée ouverte ou rejouée). */
const MAX_FILL_MS = 86_400_000;

/**
 * Délai de remplissage : « ok », « too_fast » (envoi plus rapide qu'une personne, ou remplissage automatique du navigateur
 * très rapide), « expired » (page affichée depuis plus d'un jour), « invalid » (jeton absent ou illisible : envoi direct
 * par un robot, sans afficher la page).
 */
export function fillTiming(renderedAt: unknown, now = Date.now()): "ok" | "too_fast" | "expired" | "invalid" {
  const t = Number(renderedAt);
  if (renderedAt == null || renderedAt === "" || !Number.isFinite(t) || t <= 0) return "invalid";
  const elapsed = now - t;
  if (elapsed > MAX_FILL_MS) return "expired";
  return elapsed >= MIN_FILL_MS ? "ok" : "too_fast";
}

export const TOO_FAST_MESSAGE = "Merci de relire votre demande, puis de l'envoyer à nouveau.";
export const EXPIRED_MESSAGE = "La page était ouverte depuis longtemps : merci d'envoyer à nouveau votre demande.";

/** Lien ou adresse de site dans un texte libre (« https://… », « www.… », « exemple.online/… »). */
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.[a-z]{2,}\/)/i;
export const containsLink = (...values: Array<string | null | undefined>) => values.some((v) => !!v && LINK.test(v));

/**
 * Domaines gratuits très utilisés pour le spam : sous-domaines indonésiens ouverts à tous, anciennes extensions
 * gratuites. Une entreprise française n'y a presque jamais son adresse.
 */
const FREE_ZONES = [".my.id", ".biz.id", ".web.id", ".tk", ".ml", ".ga", ".cf", ".gq"];
export const freeDomainEmail = (email: string) => {
  const domain = (email.split("@")[1] ?? "").trim().toLowerCase();
  return FREE_ZONES.some((z) => domain.endsWith(z));
};

export const LINK_MESSAGE = "Merci de ne pas inclure de lien dans votre demande : décrivez simplement votre besoin.";
