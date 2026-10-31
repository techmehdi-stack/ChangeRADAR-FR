-- Essai gratuit de 30 jours, sans carte bancaire.
-- Statut d'abonnement : essai → actif (sur demande, validé par l'équipe) ou expiré (fin d'essai).
-- Les clients ne peuvent modifier ni le statut ni la date de fin (aucun privilège de colonne accordé).

alter table public.organizations
  add column if not exists subscription_status text not null default 'essai'
    check (subscription_status in ('essai', 'actif', 'expire')),
  add column if not exists trial_ends_at timestamptz default (now() + interval '30 days');

-- Organisations existantes (pilotes, comptes de test et de démonstration) : actives, sans fin d'essai.
update public.organizations set subscription_status = 'actif', trial_ends_at = null;

-- Demandes d'abonnement (fin d'essai ou passage à une formule) : écrites par le serveur.
create table public.subscription_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  plan_code text not null references public.plans(code),
  message text check (message is null or char_length(message) <= 2000),
  status text not null default 'nouvelle' check (status in ('nouvelle', 'traitee')),
  created_at timestamptz not null default now()
);
create index subscription_requests_org_idx on public.subscription_requests (organization_id, created_at desc);
alter table public.subscription_requests enable row level security;
create policy "subscription_requests_select_admin" on public.subscription_requests for select to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin());
revoke insert, update, delete, truncate on public.subscription_requests from anon, authenticated;

-- Fin des essais arrivés à échéance (tâche de maintenance, chaque nuit).
create or replace function public.expire_trials()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare n integer;
begin
  update organizations set subscription_status = 'expire'
  where subscription_status = 'essai' and trial_ends_at is not null and trial_ends_at < now();
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.expire_trials() from public, anon, authenticated;
grant execute on function public.expire_trials() to service_role;

-- Rappels de fin d'essai (J-7, J-1) dans les notifications de l'application.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('action_assigned', 'action_overdue', 'action_status', 'action_comment', 'trial_reminder'));