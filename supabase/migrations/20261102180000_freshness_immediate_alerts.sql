-- Date de fraîcheur : dernière exécution de chaque tâche planifiée, affichée en haut des pages (« mis à jour il y a 3 h »).
-- Données communes à tous les clients et sans caractère sensible : lisibles par tout utilisateur connecté, écrites par
-- le serveur seulement (clé de service).
create table if not exists public.task_runs (
  task text primary key,
  finished_at timestamptz not null,
  ok boolean not null,
  duration_ms integer
);
alter table public.task_runs enable row level security;
drop policy if exists task_runs_read on public.task_runs;
create policy task_runs_read on public.task_runs for select to authenticated using (true);
revoke all on public.task_runs from anon;
revoke insert, update, delete, truncate on public.task_runs from authenticated;

-- Alertes immédiates : un événement d'importance critique (fournisseur, concurrent ou client, texte officiel) est
-- envoyé par e-mail le jour même, sans attendre le résumé du lundi. Une notification par événement (déduplication).
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('action_assigned', 'action_overdue', 'action_status', 'action_comment', 'trial_reminder', 'profile_update', 'weekly_digest', 'immediate_alert'));

-- Démonstration publique en lecture seule : un compte partagé par tous les visiteurs (bouton « Voir la démo »), qui
-- consulte une organisation fictive sans pouvoir rien modifier. L'application refuse ses actions avec un message ;
-- la base refuse en plus toute écriture de ce compte, même directe (politiques restrictives sur chaque table).
alter table public.profiles add column if not exists read_only boolean not null default false;
-- Un utilisateur ne peut pas lever lui-même sa lecture seule : ses droits de mise à jour sur profiles restent limités à
-- full_name et notification_preferences (migration initiale) ; la colonne n'est modifiable que par le serveur.

create or replace function public.is_read_only() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select read_only from public.profiles where id = auth.uid()), false)
$$;
revoke all on function public.is_read_only() from public, anon;
grant execute on function public.is_read_only() to authenticated;

do $$
declare t text;
begin
  for t in
    select distinct c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and tb.table_type = 'BASE TABLE'
      and (c.column_name = 'organization_id' or c.table_name in ('organizations', 'profiles'))
  loop
    execute format('drop policy if exists read_only_insert on public.%I', t);
    execute format('drop policy if exists read_only_update on public.%I', t);
    execute format('drop policy if exists read_only_delete on public.%I', t);
    execute format('create policy read_only_insert on public.%I as restrictive for insert to authenticated with check (not public.is_read_only())', t);
    execute format('create policy read_only_update on public.%I as restrictive for update to authenticated using (not public.is_read_only())', t);
    execute format('create policy read_only_delete on public.%I as restrictive for delete to authenticated using (not public.is_read_only())', t);
  end loop;
end $$;
