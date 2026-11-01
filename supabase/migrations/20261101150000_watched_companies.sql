-- Onglet « Concurrents et clients » : entreprises suivies par une organisation et signaux publics les concernant
-- (BODACC, Sirene, Géorisques, presse, textes du Radar). Données publiques uniquement.
-- Lecture par les membres de l'organisation ; ajout et retrait par les administrateurs ; signaux écrits par le serveur.

create table public.watched_companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  siren text not null check (siren ~ '^\d{9}$'),
  name text not null check (char_length(name) between 1 and 200),
  role text not null check (role in ('concurrent', 'client', 'fournisseur', 'partenaire')),
  -- Dernier état connu : annuaire (CompanySnapshot), installations classées, publications (Egapro, bilan GES).
  snapshot jsonb,
  last_checked_at timestamptz,
  last_error text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, siren)
);
create index watched_companies_due_idx on public.watched_companies(last_checked_at nulls first);

create table public.company_signals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.watched_companies(id) on delete cascade,
  source text not null check (source in ('bodacc', 'sirene', 'georisques', 'presse', 'radar')),
  source_ref text not null,
  kind text not null,
  severity text not null check (severity in ('info', 'important', 'critique')),
  title text not null,
  detail text,
  event_date date,
  url text,
  created_at timestamptz not null default now(),
  unique (company_id, source, source_ref)
);
create index company_signals_org_idx on public.company_signals(organization_id, event_date desc nulls last);

alter table public.watched_companies enable row level security;
alter table public.company_signals enable row level security;

create policy watched_read on public.watched_companies for select to authenticated using (organization_id = public.current_org_id());
create policy watched_insert on public.watched_companies for insert to authenticated
  with check (organization_id = public.current_org_id() and public.is_org_admin());
create policy watched_delete on public.watched_companies for delete to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin());
create policy company_signals_read on public.company_signals for select to authenticated using (organization_id = public.current_org_id());

-- Rôle modifiable par un administrateur ; l'état et les signaux sont calculés par le serveur.
revoke update on public.watched_companies from authenticated;
grant update (role) on public.watched_companies to authenticated;
create policy watched_update on public.watched_companies for update to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin())
  with check (organization_id = public.current_org_id());
revoke insert, update, delete on public.company_signals from authenticated;
revoke all on public.watched_companies, public.company_signals from anon;
