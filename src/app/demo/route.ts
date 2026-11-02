import { NextResponse, after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { analyzeRecentForOrg } from "@/lib/scoring/store";
import { createClient } from "@/lib/supabase/server";
import { allowByIp } from "@/lib/security/rate-limit";
import { demoConfigured } from "@/lib/public-demo";

export const dynamic = "force-dynamic";

const to = (request: Request, path: string) => NextResponse.redirect(new URL(path, request.url), 303);

/**
 * Démonstration publique en un clic : `POST /demo` ouvre une session sur le compte de démonstration partagé
 * (DEMO_PUBLIC_EMAIL, DEMO_PUBLIC_PASSWORD), en lecture seule sur une organisation fictive. `POST /demo` avec
 * `action=quitter` ferme la session et mène à l'inscription. Par sécurité, un compte qui ne serait pas marqué
 * en lecture seule et fictif est refusé (jamais d'accès à un vrai espace client par ce bouton).
 */
export async function POST(request: Request) {
  // Formulaire du site seulement (pas de connexion forcée depuis un autre site).
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return to(request, "/");
  const form = await request.formData().catch(() => null);
  const supabase = await createClient();
  if (form?.get("action") === "quitter") {
    await supabase.auth.signOut({ scope: "local" });
    return to(request, "/inscription");
  }
  if (!demoConfigured()) return to(request, "/demande-demo");
  if (!(await allowByIp("publicDemo"))) return to(request, "/demande-demo?erreur=" + encodeURIComponent("Trop de tentatives : réessayez dans une heure ou demandez une démonstration."));
  const { data, error } = await supabase.auth.signInWithPassword({ email: process.env.DEMO_PUBLIC_EMAIL!, password: process.env.DEMO_PUBLIC_PASSWORD! });
  if (error || !data.user) {
    console.error("[démo publique] connexion impossible :", error?.message);
    return to(request, "/demande-demo");
  }
  const { data: profile } = await supabase.from("profiles").select("read_only, organization_id, organizations(is_demo)").eq("id", data.user.id).maybeSingle();
  const org = profile?.organizations as unknown as { is_demo: boolean } | null;
  if (!profile?.read_only || !org?.is_demo) {
    await supabase.auth.signOut({ scope: "local" });
    console.error("[démo publique] compte refusé : il doit être en lecture seule et rattaché à une organisation fictive.");
    return to(request, "/demande-demo");
  }
  // Démo remise à zéro (script de démonstration) : analyse des textes récents lancée après la réponse, comme pour un
  // nouvel espace ; le tableau de bord affiche « analyse en cours » et se met à jour seul.
  const db = createAdminClient();
  const { count } = await db.from("impact_analyses").select("id", { count: "exact", head: true }).eq("organization_id", profile.organization_id);
  if (!count) after(() => analyzeRecentForOrg(db, profile.organization_id).then(() => undefined, (e) => console.error("[démo publique] analyse :", (e as Error).message)));
  return to(request, "/tableau-de-bord");
}

export const GET = (request: Request) => to(request, "/");
