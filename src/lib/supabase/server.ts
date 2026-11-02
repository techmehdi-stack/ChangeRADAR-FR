import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createServerClient } from "@supabase/ssr";
import { hardenCookie } from "@/lib/security/cookies";
import { subscriptionState } from "@/lib/subscription";

/** Client Supabase agissant au nom de l'utilisateur connecté (RLS appliquée). */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, hardenCookie(options)));
        } catch {
          // Appelé depuis un Server Component : le middleware rafraîchit la session.
        }
      },
    },
  });
}

export type Profile = {
  id: string;
  organization_id: string;
  email: string;
  full_name: string | null;
  job_function: string | null;
  role: "admin" | "member";
  /** Compte de démonstration publique : consultation seulement. */
  read_only?: boolean;
  notification_preferences: { email_alerts: boolean; weekly_digest?: boolean; immediate_alerts?: boolean; min_severity: "info" | "important" | "critique" };
};

/**
 * Utilisateur connecté, son profil et l'état de l'abonnement ; redirige vers la connexion ou l'onboarding
 * si besoin. Essai terminé : redirection vers /abonnement — toutes les pages et actions passent par ici,
 * le blocage est donc général — sauf pour les écrans autorisés (`allowInactive` : abonnement, export et
 * suppression des données).
 */
export async function requireProfile(options: { allowInactive?: boolean } = {}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/connexion");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  if (!profile) redirect("/onboarding");
  if (profile.read_only) await blockReadOnlyAction();
  const { data: org } = await supabase.from("organizations").select("subscription_status, trial_ends_at").eq("id", profile.organization_id).single();
  const subscription = subscriptionState(org?.subscription_status, org?.trial_ends_at);
  if (!subscription.active && !options.allowInactive) redirect("/abonnement");
  return { supabase, user, profile, subscription };
}

export async function requireAdmin(options: { allowInactive?: boolean } = {}) {
  const ctx = await requireProfile(options);
  if (ctx.profile.role !== "admin") redirect("/tableau-de-bord?erreur=admin");
  return ctx;
}

export const READ_ONLY_MESSAGE = "Démonstration en lecture seule : créez votre compte d'essai gratuit pour ajouter vos fournisseurs et vos données.";

/**
 * Démonstration publique : toute action (formulaire, bouton) est refusée avec un message clair et un retour sur la
 * page d'origine ; la consultation reste libre. Les requêtes d'action portent l'en-tête « next-action ».
 * La base refuse aussi toute écriture de ce compte (politiques restrictives), même hors de l'application.
 */
async function blockReadOnlyAction(): Promise<void> {
  const h = await headers();
  // Action envoyée par le navigateur (en-tête « next-action ») ou formulaire classique avant le chargement du JavaScript
  // (POST encodé, identifiant de l'action dans le corps) ; l'affichage d'une page ne porte jamais ni l'un ni l'autre.
  if (!h.get("next-action") && !/multipart\/form-data|x-www-form-urlencoded/.test(h.get("content-type") ?? "")) return;
  let path = "/tableau-de-bord";
  try {
    const ref = h.get("referer");
    if (ref) path = new URL(ref).pathname;
  } catch {}
  redirect(`${path}?erreur=${encodeURIComponent(READ_ONLY_MESSAGE)}`);
}

/** Pour les actions qui n'appellent pas requireProfile (mot de passe, déconnexion de tous les appareils, onboarding). */
export async function assertWritable() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { data } = await supabase.from("profiles").select("read_only").eq("id", user.id).maybeSingle();
  if (data?.read_only) await blockReadOnlyAction();
}
