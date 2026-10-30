-- Cahier des charges V1.0 — lot 1 (fondations) : organisation enrichie, sites industriels,
-- fonction de l'utilisateur, vue des membres et demandes de démonstration.

-- ---------------------------------------------------------------------------
-- Organisation : secteur (industry), pays, effectif
-- ---------------------------------------------------------------------------
alter table public.organizations rename column sector to industry;
alter table public.organizations add column if not exists country text not null default 'FR' check (country ~ '^[A-Z]{2}$');
alter table public.organizations add column if not exists employee_count text
  check (employee_count is null or employee_count in ('1-9', '10-49', '50-249', '250-999', '1000-4999', '5000+'));
grant update (country, employee_count) on public.organizations to authenticated;

-- ---------------------------------------------------------------------------
-- Fonction de l'utilisateur (achats, supply chain, QHSE…)
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists job_function text check (job_function is null or char_length(job_function) <= 80);
grant update (job_function) on public.profiles to authenticated;

-- Vue « organization_members » du modèle de données du CDC. En V1.0, un utilisateur appartient à
-- une seule organisation (table profiles) ; la vue expose la forme attendue pour évoluer sans rupture.
create or replace view public.organization_members with (security_invoker = true) as
  select p.id, p.organization_id, p.id as user_id, p.role, p.created_at from public.profiles p;
grant select on public.organization_members to authenticated;

-- ---------------------------------------------------------------------------
-- Sites industriels
-- ---------------------------------------------------------------------------
create table public.industrial_sites (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  external_reference text,
  name text not null check (char_length(name) between 1 and 160),
  country text not null default 'FR' check (country ~ '^[A-Z]{2}$'),
  city text,
  activity text,
  capacity text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index industrial_sites_name_uq on public.industrial_sites(organization_id, lower(name));

alter table public.industrial_sites enable row level security;
create policy sites_read on public.industrial_sites for select to authenticated using (organization_id = public.current_org_id());
create policy sites_write on public.industrial_sites for all to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin())
  with check (organization_id = public.current_org_id() and public.is_org_admin());
revoke all on public.industrial_sites from anon;

-- ---------------------------------------------------------------------------
-- Création de l'organisation (remplace la version précédente)
-- ---------------------------------------------------------------------------
drop function if exists public.create_organization(text, text, text[]);
create or replace function public.create_organization(
  p_name text, p_industry text, p_functions text[], p_country text default 'FR',
  p_employee_count text default null, p_job_function text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Utilisateur déjà rattaché à une organisation';
  end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.organizations (name, industry, functions, country, employee_count)
    values (trim(p_name), nullif(trim(p_industry), ''), coalesce(p_functions, '{}'), coalesce(nullif(p_country, ''), 'FR'), nullif(p_employee_count, ''))
    returning id into v_org;
  insert into public.profiles (id, organization_id, email, role, job_function)
    values (auth.uid(), v_org, v_email, 'admin', nullif(trim(p_job_function), ''));
  return v_org;
end $$;
revoke all on function public.create_organization(text, text, text[], text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text[], text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Demandes de démonstration (formulaire public de la page d'accueil)
-- Écriture par le serveur uniquement (clé service) ; aucune lecture côté client.
-- ---------------------------------------------------------------------------
create table public.demo_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(full_name) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  company text not null check (char_length(company) between 2 and 160),
  job_function text,
  company_size text,
  industry text,
  message text check (message is null or char_length(message) <= 2000),
  consent boolean not null check (consent),
  status text not null default 'nouvelle' check (status in ('nouvelle', 'contactee', 'demo_faite', 'sans_suite')),
  created_at timestamptz not null default now()
);
alter table public.demo_requests enable row level security;
revoke all on public.demo_requests from anon, authenticated;
