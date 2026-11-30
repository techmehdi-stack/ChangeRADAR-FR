import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { buildCsp, newNonce } from "@/lib/security/csp";
import { hardenCookie } from "@/lib/security/cookies";

const PUBLIC_PATHS = ["/", "/connexion", "/inscription", "/mot-de-passe-oublie", "/auth", "/demande-demo", "/demo", "/prix", "/veille-reglementaire", "/guides", "/logiciel-veille-reglementaire", "/sitemap.xml", "/robots.txt", "/llms.txt", "/llms-full.txt", "/a-propos", "/8ba37faf137db2e64582cd36970391a1.txt", "/mentions-legales", "/confidentialite", "/cgv", "/sources-donnees", "/opengraph-image", "/lettre", "/api/lettre"];

/**
 * Pages de l'application : sans session, renvoi vers la connexion. Toute autre adresse inconnue reçoit une vraie
 * page 404 (audit SEO du 12/11/2026 : les adresses inexistantes partaient vers /connexion, vues comme « soft 404 »).
 * Un test vérifie que chaque dossier de src/app/(app) figure ici.
 */
const PROTECTED_PATHS = ["/abonnement", "/actions", "/alertes", "/alertes-achats", "/appels-offres", "/assistant", "/avis", "/calendrier", "/cartographie", "/concurrents", "/donnees", "/fournisseurs", "/journal", "/matieres", "/notifications", "/obligations", "/parametres", "/pilotage", "/presse", "/radar", "/recherche", "/reporting", "/sources", "/tableau-de-bord", "/onboarding", "/nouveau-mot-de-passe"];

/** Rafraîchit la session Supabase, protège les pages de l'application et pose la CSP. */
export async function middleware(request: NextRequest) {
  // Déploiement incomplet : message explicite (noms des variables seulement, jamais leurs valeurs) plutôt qu'un
  // plantage muet « MIDDLEWARE_INVOCATION_FAILED ». Ces variables sont lues à la construction : redéployer après ajout.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    const missing = [!url && "NEXT_PUBLIC_SUPABASE_URL", !anonKey && "NEXT_PUBLIC_SUPABASE_ANON_KEY"].filter(Boolean).join(", ");
    return new NextResponse(`ShiftScope : configuration incomplète. Variable(s) d'environnement absente(s) : ${missing}. Ajoutez-la(les) dans l'hébergeur, puis redéployez.`, {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  const pending: Array<{ name: string; value: string; options: CookieOptions }> = [];
  const supabase = createServerClient(url, anonKey, {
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

  // Supabase injoignable : traité comme « non connecté » (les pages protégées renvoient vers la connexion).
  const user = await supabase.auth.getUser().then((r) => r.data.user, () => null);
  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => (p === "/" ? path === "/" : path === p || path.startsWith(p + "/")));
  const isProtected = PROTECTED_PATHS.some((p) => path === p || path.startsWith(p + "/"));

  const nonce = newNonce();
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");

  let response: NextResponse;
  if (!user && isProtected) {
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
  // Fichiers publics (public/video : vidéo de la page d'accueil) servis sans session ni redirection vers la connexion.
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|api/|video/|email/).*)", missing: [{ type: "header", key: "next-router-prefetch" }] }],
};
