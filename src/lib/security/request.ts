import "server-only";
import { headers } from "next/headers";

/**
 * Adresse IP du client. Derrière Vercel (ou tout proxy de confiance), la première valeur de
 * x-forwarded-for est fournie par la plateforme. Sans proxy (local), elle peut être absente.
 */
export async function clientInfo(): Promise<{ ip: string; userAgent: string }> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = (h.get("x-real-ip") ?? forwarded ?? "inconnue").slice(0, 64);
  return { ip, userAgent: (h.get("user-agent") ?? "").slice(0, 300) };
}
