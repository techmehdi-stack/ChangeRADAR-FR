-- ChangeRadar — schéma initial, RLS et fonctions.
-- Principe multi-tenant : chaque ligne métier porte organization_id ; l'accès client passe
-- exclusivement par RLS. Les écritures sensibles (versions, alertes, journaux) sont faites
-- côté serveur avec la clé service, qui contourne RLS et n'est jamais exposée au navigateur.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Formules (hypothèses de prix, pas de paiement intégré au MVP)
-- ---------------------------------------------------------------------------
create table public.plans (
  code text primary key,
  name text not null,
  price_eur_month integer not null,
  max_sources integer not null,
  max_users integer not null
);

-- ---------------------------------------------------------------------------
-- Organisations et profils
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  sector text,
  functions text[] not null default '{}',
  plan text not null default 'essentiel' references public.plans(code),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'member' check (role in ('admin', 'member')),
  notification_preferences jsonb not null default '{"email_alerts": true, "min_severity": "info"}'::jsonb,
  created_at timestamptz not null default now()
);
create index profiles_org_idx on public.profiles(organization_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  invited_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, email)
);

-- ---------------------------------------------------------------------------
-- Catalogue global de sources (lecture seule pour les clients)
-- ---------------------------------------------------------------------------
create table public.source_templates (
  id text primary key,
  name text not null,
  connector text not null,
  url text,
  category text not null,
  description text not null,
  available boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Sources suivies par une organisation
-- ---------------------------------------------------------------------------
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  template_id text references public.source_templates(id),
  name text not null check (char_length(name) between 2 and 160),
  connector text not null default 'url'
    check (connector in ('url', 'demo', 'legifrance', 'eurlex', 'rappelconso', 'boamp')),
  url text,
  external_id text,
  category text not null default 'Réglementation',
  frequency text not null default 'daily' check (frequency in ('hourly', 'daily', 'weekly')),
  status text not null default 'inactive' check (status in ('active', 'inactive', 'error')),
  last_checked_at timestamptz,
  last_result text,
  last_error text,
  -- Verrou simple pour éviter deux collectes simultanées de la même source (=> doublons).
  checking_since timestamptz,
  created_at timestamptz not null default now()
);
create index sources_org_idx on public.sources(organization_id);

-- ---------------------------------------------------------------------------
-- Versions de documents (historique ; jamais supprimées en cas d'erreur de collecte)
-- ---------------------------------------------------------------------------
create table public.document_versions (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  fetched_at timestamptz not null default now(),
  content text not null,
  content_hash text not null,
  metadata jsonb not null default '{}'::jsonb,
  fetch_status text not null default 'ok'
);
create index document_versions_source_idx on public.document_versions(source_id, fetched_at desc);

-- ---------------------------------------------------------------------------
-- Exécutions de collecte
-- ---------------------------------------------------------------------------
create table public.check_runs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.sources(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running'
    check (status in ('running', 'unchanged', 'changed', 'new_document', 'error')),
  error_message text,
  items_processed integer not null default 0
);
create index check_runs_source_idx on public.check_runs(source_id, started_at desc);
create index check_runs_org_idx on public.check_runs(organization_id, started_at desc);

-- ---------------------------------------------------------------------------
-- Alertes
-- ---------------------------------------------------------------------------
create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  source_id uuid not null references public.sources(id) on delete cascade,
  old_version_id uuid references public.document_versions(id) on delete set null,
  new_version_id uuid not null references public.document_versions(id) on delete cascade,
  change_type text not null check (change_type in ('new_document', 'modified')),
  title text not null,
  summary jsonb not null default '{}'::jsonb,
  diff jsonb not null default '[]'::jsonb,
  severity_label text not null default 'info' check (severity_label in ('info', 'important', 'critique')),
  status text not null default 'nouveau' check (status in ('nouveau', 'a_examiner', 'traite', 'ignore')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Une seule alerte par nouvelle version : garantit l'absence de doublons même en cas de relance.
  unique (new_version_id)
);
create index alerts_org_idx on public.alerts(organization_id, created_at desc);

create table public.alert_comments (
  id uuid primary key default gen_random_uuid(),
  alert_id uuid not null references public.alerts(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Journal des notifications (unicité => pas de double envoi)
-- ---------------------------------------------------------------------------
create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  alert_id uuid not null references public.alerts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null default 'email',
  recipient text not null,
  status text not null check (status in ('sent', 'console', 'failed', 'skipped')),
  error text,
  created_at timestamptz not null default now(),
  unique (alert_id, user_id, channel)
);

-- ---------------------------------------------------------------------------
-- Fonctions d'aide RLS (security definer : lisent profiles sans récursion RLS)
-- ---------------------------------------------------------------------------
create or replace function public.current_org_id()
returns uuid language sql stable security definer set search_path = public as $$
  select organization_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_org_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

-- Création de l'organisation lors de l'onboarding : l'utilisateur en devient administrateur.
create or replace function public.create_organization(p_name text, p_sector text, p_functions text[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then
    raise exception 'Utilisateur déjà rattaché à une organisation';
  end if;
  select email into v_email from auth.users where id = auth.uid();
  insert into public.organizations (name, sector, functions)
    values (trim(p_name), nullif(trim(p_sector), ''), coalesce(p_functions, '{}'))
    returning id into v_org;
  insert into public.profiles (id, organization_id, email, role) values (auth.uid(), v_org, v_email, 'admin');
  return v_org;
end $$;

-- Acceptation d'une invitation : uniquement pour une adresse e-mail confirmée.
create or replace function public.accept_invitation()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invitations%rowtype;
  v_email text;
  v_confirmed timestamptz;
begin
  if auth.uid() is null then raise exception 'Non authentifié'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then return null; end if;
  select email, email_confirmed_at into v_email, v_confirmed from auth.users where id = auth.uid();
  if v_confirmed is null then return null; end if;
  select * into v_inv from public.invitations
    where lower(email) = lower(v_email) and accepted_at is null
    order by created_at desc limit 1;
  if not found then return null; end if;
  insert into public.profiles (id, organization_id, email, role)
    values (auth.uid(), v_inv.organization_id, v_email, v_inv.role);
  update public.invitations set accepted_at = now() where id = v_inv.id;
  return v_inv.organization_id;
end $$;

-- Changement de rôle par un administrateur de la même organisation.
create or replace function public.set_member_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_org_admin() then raise exception 'Réservé aux administrateurs'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Rôle invalide'; end if;
  if p_user = auth.uid() and p_role = 'member'
     and (select count(*) from public.profiles where organization_id = public.current_org_id() and role = 'admin') <= 1 then
    raise exception 'L''organisation doit conserver au moins un administrateur';
  end if;
  update public.profiles set role = p_role
    where id = p_user and organization_id = public.current_org_id();
end $$;

revoke all on function public.create_organization(text, text, text[]) from public, anon;
revoke all on function public.accept_invitation() from public, anon;
revoke all on function public.set_member_role(uuid, text) from public, anon;
grant execute on function public.create_organization(text, text, text[]) to authenticated;
grant execute on function public.accept_invitation() to authenticated;
grant execute on function public.set_member_role(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.source_templates enable row level security;
alter table public.sources enable row level security;
alter table public.document_versions enable row level security;
alter table public.check_runs enable row level security;
alter table public.alerts enable row level security;
alter table public.alert_comments enable row level security;
alter table public.notification_log enable row level security;

create policy plans_read on public.plans for select to authenticated using (true);
create policy templates_read on public.source_templates for select to authenticated using (true);

create policy org_read on public.organizations for select to authenticated
  using (id = public.current_org_id());
create policy org_update on public.organizations for update to authenticated
  using (id = public.current_org_id() and public.is_org_admin())
  with check (id = public.current_org_id());

create policy profiles_read on public.profiles for select to authenticated
  using (organization_id = public.current_org_id());
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy invitations_admin on public.invitations for all to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin())
  with check (organization_id = public.current_org_id() and public.is_org_admin());

create policy sources_read on public.sources for select to authenticated
  using (organization_id = public.current_org_id());
create policy sources_insert on public.sources for insert to authenticated
  with check (organization_id = public.current_org_id() and public.is_org_admin());
create policy sources_update on public.sources for update to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin())
  with check (organization_id = public.current_org_id());
create policy sources_delete on public.sources for delete to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin());

create policy versions_read on public.document_versions for select to authenticated
  using (organization_id = public.current_org_id());
create policy runs_read on public.check_runs for select to authenticated
  using (organization_id = public.current_org_id());

create policy alerts_read on public.alerts for select to authenticated
  using (organization_id = public.current_org_id());
create policy alerts_update on public.alerts for update to authenticated
  using (organization_id = public.current_org_id())
  with check (organization_id = public.current_org_id());

create policy comments_read on public.alert_comments for select to authenticated
  using (organization_id = public.current_org_id());
create policy comments_insert on public.alert_comments for insert to authenticated
  with check (
    organization_id = public.current_org_id() and user_id = auth.uid()
    and exists (select 1 from public.alerts a where a.id = alert_id and a.organization_id = public.current_org_id())
  );

create policy notif_read on public.notification_log for select to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin());

-- Privilèges par colonne : un membre ne peut modifier ni son rôle ni son organisation,
-- et ne peut changer que le statut d'une alerte.
revoke update on public.organizations from authenticated;
grant update (name, sector, functions) on public.organizations to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, notification_preferences) on public.profiles to authenticated;
revoke update on public.alerts from authenticated;
grant update (status, updated_at) on public.alerts to authenticated;
revoke update on public.sources from authenticated;
grant update (name, url, external_id, category, frequency, status) on public.sources to authenticated;
revoke insert, update, delete on public.document_versions, public.check_runs, public.notification_log from authenticated;
revoke all on all tables in schema public from anon;
