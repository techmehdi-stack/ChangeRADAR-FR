"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";

/**
 * Mesure d'audience Vercel Web Analytics : sans cookie ni identifiant persistant (pas de bandeau de consentement).
 * Avant envoi, l'adresse est réduite au chemin, sans paramètres (une recherche « ?q=Vallourec » n'est jamais
 * transmise), et les identifiants internes sont remplacés par « [id] » : aucune donnée d'un client ne part.
 */
export function cleanUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]");
    return `${u.origin}${path}`;
  } catch {
    return url;
  }
}

export function SiteAnalytics() {
  return <Analytics beforeSend={(e: BeforeSendEvent) => ({ ...e, url: cleanUrl(e.url) })} />;
}
