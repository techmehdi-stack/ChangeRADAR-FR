import "server-only";
import { timingSafeEqual } from "node:crypto";

/**
 * Authentifie un appel du planificateur (Vercel Cron, n8n ou tout cron externe) :
 * en-tête `Authorization: Bearer $CRON_SECRET`, comparé en temps constant. Sans secret configuré
 * (ou secret trop court), tout appel est refusé.
 */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
