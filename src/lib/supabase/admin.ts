import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client « service role » : contourne RLS. Réservé au code serveur (collecte, cron,
 * invitations). Ne jamais l'importer dans un composant client.
 */
export function createAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Configuration Supabase serveur manquante (voir .env.example)");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
