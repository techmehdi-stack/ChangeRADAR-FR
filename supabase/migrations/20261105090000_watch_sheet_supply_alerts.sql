-- Fiche concurrent ou client : mêmes réglages que la fiche fournisseur (marques, groupe, mots-clés) et tri des signaux.
alter table public.watched_companies
  add column if not exists aliases text[] not null default '{}',
  add column if not exists keywords text[] not null default '{}',
  add column if not exists group_name text check (group_name is null or char_length(group_name) <= 200);
grant update (role, aliases, keywords, group_name) on public.watched_companies to authenticated;

alter table public.company_signals
  add column if not exists user_status text not null default 'nouveau' check (user_status in ('nouveau', 'confirme', 'ecarte'));
grant update (user_status) on public.company_signals to authenticated;
drop policy if exists company_signals_update on public.company_signals;
create policy company_signals_update on public.company_signals for update to authenticated
  using (organization_id = public.current_org_id())
  with check (organization_id = public.current_org_id());

-- Alertes achats : explication rédigée par l'IA, conservée tant que les faits de l'alerte ne changent pas.
-- Les alertes elles-mêmes sont calculées à la lecture ; lecture par l'organisation, écriture par le serveur seul.
create table if not exists public.supply_alert_briefs (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  alert_key text not null,
  input_hash text not null,
  brief jsonb not null,
  model text not null,
  created_at timestamptz not null default now(),
  primary key (organization_id, alert_key)
);
alter table public.supply_alert_briefs enable row level security;
create policy supply_alert_briefs_read on public.supply_alert_briefs for select to authenticated using (organization_id = public.current_org_id());
revoke insert, update, delete on public.supply_alert_briefs from authenticated;
revoke all on public.supply_alert_briefs from anon;
