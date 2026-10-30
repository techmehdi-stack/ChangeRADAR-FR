-- Sécurité : limitation de débit (anti force brute / abus) et journal d'audit des actions sensibles.

-- ---------------------------------------------------------------------------
-- Limitation de débit à fenêtre fixe, partagée entre toutes les instances du serveur.
-- ---------------------------------------------------------------------------
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

-- Renvoie true si l'appel est autorisé, false si la limite est dépassée. Atomique (un seul upsert).
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_hits integer;
begin
  insert into public.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- Nettoyage des compteurs expirés (appelé par le cron).
create or replace function public.purge_rate_limits()
returns void language sql security definer set search_path = public as $$
  delete from public.rate_limits where window_start < now() - interval '1 day'
$$;

alter table public.rate_limits enable row level security;
-- Aucune politique : table inaccessible aux clients ; seul le serveur (service role) l'utilise.
revoke all on public.rate_limits from anon, authenticated;
revoke all on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.purge_rate_limits() from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.purge_rate_limits() to service_role;

-- ---------------------------------------------------------------------------
-- Journal d'audit : qui a fait quoi, quand, depuis où. Écrit uniquement par le serveur,
-- lisible par les administrateurs de l'organisation, jamais modifiable ni supprimable par un client.
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  actor_email text,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index audit_log_org_idx on public.audit_log(organization_id, created_at desc);

alter table public.audit_log enable row level security;
create policy audit_read on public.audit_log for select to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin());
revoke insert, update, delete on public.audit_log from authenticated;
revoke all on public.audit_log from anon;

-- Également : les fonctions d'aide RLS ne doivent pas être appelables sans être connecté.
revoke all on function public.current_org_id() from public, anon;
revoke all on function public.is_org_admin() from public, anon;
grant execute on function public.current_org_id() to authenticated, service_role;
grant execute on function public.is_org_admin() to authenticated, service_role;
