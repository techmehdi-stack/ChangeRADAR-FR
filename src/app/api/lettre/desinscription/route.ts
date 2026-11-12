import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkNewsletterToken } from "@/lib/newsletter";

export const dynamic = "force-dynamic";

/**
 * Désinscription « en un clic » depuis la messagerie (en-têtes List-Unsubscribe et List-Unsubscribe-Post, RFC 8058) :
 * POST sans confirmation. Un GET (lien ouvert dans un navigateur) mène à la page avec bouton.
 */
export async function POST(request: Request) {
  const u = new URL(request.url);
  const id = u.searchParams.get("id");
  if (!checkNewsletterToken("desinscrire", id, u.searchParams.get("t"))) return NextResponse.json({ error: "Lien invalide" }, { status: 400 });
  const { error } = await createAdminClient().from("newsletter_subscribers").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "Indisponible" }, { status: 503 });
  return NextResponse.json({ ok: true });
}

export async function GET(request: Request) {
  const u = new URL(request.url);
  u.pathname = "/lettre/desinscription";
  return NextResponse.redirect(u, 303);
}
