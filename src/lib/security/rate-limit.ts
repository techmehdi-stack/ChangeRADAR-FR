import "server-only";
import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { clientInfo } from "./request";

/** Limites par action : nombre maximal d'appels par fenêtre (en secondes). */
export const LIMITS = {
  login: { max: 10, window: 15 * 60 },
  loginEmail: { max: 5, window: 15 * 60 },
  signup: { max: 5, window: 60 * 60 },
  passwordReset: { max: 5, window: 60 * 60 },
  invite: { max: 20, window: 60 * 60 },
  collect: { max: 30, window: 60 * 60 },
  companySearch: { max: 60, window: 60 * 60 },
  write: { max: 120, window: 60 * 60 },
  demo: { max: 5, window: 60 * 60 },
  publicDemo: { max: 20, window: 60 * 60 },
  assistant: { max: 30, window: 60 * 60 },
  newsletter: { max: 5, window: 60 * 60 },
  // Rapport gratuit par SIREN (pages publiques) : recherche d'entreprise et calcul du rapport.
  freeReport: { max: 30, window: 60 * 60 },
} as const;

export type LimitName = keyof typeof LIMITS;

// Les clés sont hachées : ni adresse IP ni e-mail en clair dans la table des compteurs.
const hashKey = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 40);

/**
 * Renvoie true si l'action est autorisée. En cas d'indisponibilité de la base, l'action est
 * autorisée (les limites propres à Supabase Auth restent actives) et l'incident est journalisé.
 */
export async function allow(name: LimitName, identity: string): Promise<boolean> {
  const { max, window } = LIMITS[name];
  try {
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
      p_key: `${name}:${hashKey(identity.toLowerCase())}`,
      p_max: max,
      p_window_seconds: window,
    });
    if (error) throw error;
    return data === true;
  } catch (e) {
    console.error(`[rate-limit] indisponible (${name}) :`, (e as Error).message);
    return true;
  }
}

/** Limite par adresse IP du client. */
export async function allowByIp(name: LimitName): Promise<boolean> {
  const { ip } = await clientInfo();
  return allow(name, `ip:${ip}`);
}

export const TOO_MANY = "Trop de tentatives. Réessayez dans quelques minutes.";
