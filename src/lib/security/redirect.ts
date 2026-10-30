const FALLBACK = "/tableau-de-bord";

/**
 * N'accepte qu'un chemin interne (« /alertes/123 »). Refuse les URL absolues, « //site »,
 * « /\site » (interprété comme « //site » par les navigateurs) et les caractères de contrôle :
 * empêche les redirections ouvertes vers un site d'hameçonnage.
 */
export function safeRedirectPath(value: unknown, fallback = FALLBACK): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  try {
    const url = new URL(value, "http://interne.invalid");
    if (url.origin !== "http://interne.invalid") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
