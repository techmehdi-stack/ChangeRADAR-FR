import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { buildCsp, newNonce } from "@/lib/security/csp";
import { hardenCookie } from "@/lib/security/cookies";

const PUBLIC_PATHS = ["/", "/connexion", "/inscription", "/mot-de-passe-oublie", "/auth", "/demande-demo", "/mentions-legales", "/confidentialite", "/cgv"];

/** Rafraîchit la session Supabase, protège les pages de l'application et pose la CSP. */
export async function middleware(request: NextRequest) {
  const pending: Array<{ name: string; value: string; options: CookieOptions }> = [];
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          pending.push({ name, value, options });
        });
      },
    },
  });

  const { data: { user } } = await supabase.auth.getUser();
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => (p === "/" ? path === "/" : path === p || path.startsWith(p + "/")));

  const nonce = newNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");

  let response: NextResponse;
  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = `?suite=${encodeURIComponent(path + request.nextUrl.search)}`;
    response = NextResponse.redirect(url);
  } else {
    // Next.js lit la CSP de la requête pour apposer le nonce sur ses propres scripts.
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", csp);
    response = NextResponse.next({ request: { headers } });
  }

  pending.forEach(({ name, value, options }) => response.cookies.set(name, value, hardenCookie(options)));
  response.headers.set("Content-Security-Policy", csp);
  // Les pages authentifiées ne doivent jamais être mises en cache par un intermédiaire.
  if (!isPublic) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Les routes API (cron) gèrent leur propre authentification.
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico|api/).*)", missing: [{ type: "header", key: "next-router-prefetch" }] }],
};
