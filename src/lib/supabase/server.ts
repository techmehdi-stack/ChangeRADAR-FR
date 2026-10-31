import "server-only";
import { cookies } from "next/headers";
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
  notification_preferences: { email_alerts: boolean; weekly_digest?: boolean; min_severity: "info" | "important" | "critique" };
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
