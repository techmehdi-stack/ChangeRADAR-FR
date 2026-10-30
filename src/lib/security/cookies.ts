import type { CookieOptions } from "@supabase/ssr";

/**
 * Durcit les cookies de session Supabase : inaccessibles au JavaScript du navigateur (httpOnly,
 * contre le vol de session par XSS), envoyés uniquement en HTTPS en production, et non transmis
 * lors de requêtes intersites (SameSite=Lax, contre le CSRF). L'application n'utilise pas de
 * client Supabase côté navigateur : rien n'a besoin de lire ces cookies en JavaScript.
 */
export function hardenCookie(options: CookieOptions = {}): CookieOptions {
  return {
    ...options,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: options.path ?? "/",
  };
}
