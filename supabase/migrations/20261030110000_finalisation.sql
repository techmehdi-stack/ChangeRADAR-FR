-- Lot 8 (CDC V1.0) : données de démonstration identifiées, conservation des données, contrôle de sécurité.

-- 1. Organisation de démonstration : posé par le script de démonstration (clé service) uniquement.
--    Les clients ne peuvent modifier que les colonnes déjà accordées (nom, secteur, pays, taille, fonctions).
alter table public.organizations add column if not exists is_demo boolean not null default false;

-- 2. Durées de conservation (CDC 4 : « règles de rétention »). Appelée chaque nuit par la tâche
--    « maintenance ». Les preuves (versions de documents, événements, analyses, imports, actions et leur
--    historique) sont conservées tant que l'organisation existe ; seuls les journaux techniques expirent.
create or replace function public.purge_expired_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  n_notif_read int; n_notif_unread int; n_check int; n_collect int; n_conv int;
  n_audit int; n_mail int; n_supmail int; n_demo int;
begin
  delete from notifications where read_at is not null and read_at < now() - interval '90 days';
  get diagnostics n_notif_read = row_count;
  delete from notifications where read_at is null and created_at < now() - interval '365 days';
  get diagnostics n_notif_unread = row_count;
  delete from check_runs where started_at < now() - interval '180 days';
  get diagnostics n_check = row_count;
  delete from external_collection_runs where started_at < now() - interval '180 days';
  get diagnostics n_collect = row_count;
  delete from assistant_conversations where updated_at < now() - interval '365 days';
  get diagnostics n_conv = row_count;
  delete from audit_log where created_at < now() - interval '365 days';
  get diagnostics n_audit = row_count;
  delete from notification_log where created_at < now() - interval '365 days';
  get diagnostics n_mail = row_count;
  delete from supplier_notification_log where created_at < now() - interval '365 days';
  get diagnostics n_supmail = row_count;
  -- Demandes de démonstration (prospects) : 3 ans après la demande.
  delete from demo_requests where created_at < now() - interval '3 years';
  get diagnostics n_demo = row_count;
  return jsonb_build_object(
    'notifications_lues', n_notif_read, 'notifications_non_lues', n_notif_unread, 'executions_sources', n_check,
    'executions_collecte', n_collect, 'conversations_assistant', n_conv, 'journal_audit', n_audit,
    'journal_emails', n_mail + n_supmail, 'demandes_demo', n_demo
  );
end;
$$;
revoke all on function public.purge_expired_data() from public, anon, authenticated;
grant execute on function public.purge_expired_data() to service_role;

-- 3. Contrôle de sécurité automatisé : tables publiques sans RLS, et tables accessibles en écriture
--    au rôle anonyme. Doit renvoyer un tableau vide (vérifié par la suite de tests).
create or replace function public.security_report()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'tables_sans_rls', coalesce((
      select jsonb_agg(c.relname order by c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity), '[]'::jsonb),
    'ecriture_anonyme', coalesce((
      select jsonb_agg(distinct table_name) from information_schema.table_privileges
      where table_schema = 'public' and grantee = 'anon' and privilege_type in ('INSERT', 'UPDATE', 'DELETE', 'TRUNCATE')), '[]'::jsonb),
    'fonctions_definer_executables_par_anon', coalesce((
      select jsonb_agg(p.proname order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')), '[]'::jsonb)
  );
$$;
revoke all on function public.security_report() from public, anon, authenticated;
grant execute on function public.security_report() to service_role;

-- 4. Corrections relevées par ce contrôle (défense en profondeur ; la RLS bloquait déjà ces accès par l'API).
revoke insert, update, delete, truncate on public.assistant_conversations, public.assistant_messages from anon;
revoke truncate on public.assistant_conversations, public.assistant_messages from authenticated;
revoke insert, update, delete, truncate on public.organization_members from anon, authenticated;
-- Fonctions de déclencheur : jamais appelées directement (le déclencheur s'exécute sans ce droit).
revoke execute on function public.check_action_links() from public, anon, authenticated;
revoke execute on function public.check_owner_in_org() from public, anon, authenticated;
revoke execute on function public.log_action_history() from public, anon, authenticated;
revoke execute on function public.notify_action_assignment() from public, anon, authenticated;
