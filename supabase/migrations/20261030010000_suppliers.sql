-- Module « Suivi fournisseurs » : surveillance de la situation légale et financière
-- des fournisseurs à partir de données publiques (Recherche d'entreprises / Sirene, BODACC).

alter table public.plans add column if not exists max_suppliers integer not null default 20;
update public.plans set max_suppliers = 20 where code = 'essentiel';
update public.plans set max_suppliers = 100 where code = 'equipe';

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  siren text not null check (siren ~ '^[0-9]{9}$'),
  name text not null,
  category text not null default 'Fournisseur direct',
  criticality text not null default 'moyenne' check (criticality in ('faible', 'moyenne', 'haute')),
  status text not null default 'active' check (status in ('active', 'inactive', 'error')),
  -- Dernier état connu (identité, état administratif, finances publiées, dernier dépôt des comptes).
  snapshot jsonb,
  vigilance text not null default 'aucun' check (vigilance in ('aucun', 'surveiller', 'alerte')),
  last_checked_at timestamptz,
  last_result text,
  last_error text,
  checking_since timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id, siren)
);
create index suppliers_org_idx on public.suppliers(organization_id);

create table public.supplier_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  source text not null check (source in ('bodacc', 'sirene')),
  -- Identifiant stable de l'événement dans sa source : garantit l'absence de doublons.
  source_ref text not null,
  kind text not null,
  severity text not null default 'info' check (severity in ('info', 'important', 'critique')),
  title text not null,
  detail text,
  event_date date,
  url text,
  raw jsonb not null default '{}'::jsonb,
  -- true : événement antérieur au début du suivi (historique), jamais notifié.
  is_baseline boolean not null default false,
  status text not null default 'nouveau' check (status in ('nouveau', 'a_examiner', 'traite', 'ignore')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, source, source_ref)
);
create index supplier_events_supplier_idx on public.supplier_events(supplier_id, event_date desc);
create index supplier_events_org_idx on public.supplier_events(organization_id, created_at desc);

create table public.supplier_notification_log (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.supplier_events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  recipient text not null,
  status text not null check (status in ('sent', 'console', 'failed', 'skipped')),
  error text,
  created_at timestamptz not null default now(),
  unique (event_id, user_id)
);

alter table public.suppliers enable row level security;
alter table public.supplier_events enable row level security;
alter table public.supplier_notification_log enable row level security;

create policy suppliers_read on public.suppliers for select to authenticated
  using (organization_id = public.current_org_id());
create policy suppliers_insert on public.suppliers for insert to authenticated
  with check (organization_id = public.current_org_id() and public.is_org_admin());
create policy suppliers_update on public.suppliers for update to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin())
  with check (organization_id = public.current_org_id());
create policy suppliers_delete on public.suppliers for delete to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin());

create policy supplier_events_read on public.supplier_events for select to authenticated
  using (organization_id = public.current_org_id());
create policy supplier_events_update on public.supplier_events for update to authenticated
  using (organization_id = public.current_org_id())
  with check (organization_id = public.current_org_id());

create policy supplier_notif_read on public.supplier_notification_log for select to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin());

-- Le client ne modifie que les champs de paramétrage ; l'état et les événements viennent du serveur.
revoke update on public.suppliers from authenticated;
grant update (name, category, criticality, status) on public.suppliers to authenticated;
revoke update on public.supplier_events from authenticated;
grant update (status, updated_at) on public.supplier_events to authenticated;
revoke insert, delete on public.supplier_events from authenticated;
revoke insert, update, delete on public.supplier_notification_log from authenticated;
revoke all on public.suppliers, public.supplier_events, public.supplier_notification_log from anon;
