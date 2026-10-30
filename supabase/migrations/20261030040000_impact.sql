-- Jumeau numérique des dépendances opérationnelles + fiches d'impact et plans d'actions.

-- ---------------------------------------------------------------------------
-- Cartographie : éléments (fournisseurs, familles d'achats, produits, processus, sites, flux)
-- ---------------------------------------------------------------------------
create table public.dependency_nodes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  type text not null check (type in ('fournisseur', 'famille', 'produit', 'processus', 'site', 'flux')),
  name text not null check (char_length(name) between 1 and 200),
  -- Clé de déduplication (minuscules, espaces normalisés) : un même élément n'est créé qu'une fois.
  name_key text not null,
  description text,
  keywords text[] not null default '{}',
  themes text[] not null default '{}',
  owner text,
  supplier_id uuid references public.suppliers(id) on delete set null,
  siren text check (siren is null or siren ~ '^[0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, type, name_key)
);
create index dependency_nodes_org_idx on public.dependency_nodes(organization_id, type);

create table public.dependency_links (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  from_node uuid not null references public.dependency_nodes(id) on delete cascade,
  to_node uuid not null references public.dependency_nodes(id) on delete cascade,
  relation text not null,
  created_at timestamptz not null default now(),
  unique (from_node, to_node, relation),
  check (from_node <> to_node)
);
create index dependency_links_org_idx on public.dependency_links(organization_id);

-- ---------------------------------------------------------------------------
-- Fiche d'impact opérationnel (une par alerte) et actions à vérifier
-- ---------------------------------------------------------------------------
create table public.impact_assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  alert_id uuid not null unique references public.alerts(id) on delete cascade,
  -- Résultat de l'analyse : thèmes détectés, éléments concernés et justification (preuves textuelles).
  analysis jsonb not null default '{}'::jsonb,
  why text,
  status text not null default 'a_qualifier' check (status in ('a_qualifier', 'en_cours', 'clos', 'sans_impact')),
  owner_user_id uuid references auth.users(id) on delete set null,
  due_date date,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.impact_actions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  assessment_id uuid not null references public.impact_assessments(id) on delete cascade,
  label text not null check (char_length(label) between 2 and 500),
  node_id uuid references public.dependency_nodes(id) on delete set null,
  owner_user_id uuid references auth.users(id) on delete set null,
  due_date date,
  status text not null default 'a_faire' check (status in ('a_faire', 'en_cours', 'fait', 'sans_objet')),
  suggested boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index impact_actions_org_idx on public.impact_actions(organization_id, status, due_date);

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.dependency_nodes enable row level security;
alter table public.dependency_links enable row level security;
alter table public.impact_assessments enable row level security;
alter table public.impact_actions enable row level security;

create policy nodes_read on public.dependency_nodes for select to authenticated using (organization_id = public.current_org_id());
create policy nodes_write on public.dependency_nodes for all to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin())
  with check (organization_id = public.current_org_id() and public.is_org_admin());

create policy links_read on public.dependency_links for select to authenticated using (organization_id = public.current_org_id());
create policy links_write on public.dependency_links for all to authenticated
  using (organization_id = public.current_org_id() and public.is_org_admin())
  with check (
    organization_id = public.current_org_id() and public.is_org_admin()
    and exists (select 1 from public.dependency_nodes n where n.id = from_node and n.organization_id = public.current_org_id())
    and exists (select 1 from public.dependency_nodes n where n.id = to_node and n.organization_id = public.current_org_id())
  );

-- Fiches : générées par le serveur ; tout membre peut les qualifier (statut, responsable, échéance, commentaire).
create policy assessments_read on public.impact_assessments for select to authenticated using (organization_id = public.current_org_id());
create policy assessments_update on public.impact_assessments for update to authenticated
  using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
revoke insert, delete on public.impact_assessments from authenticated;
revoke update on public.impact_assessments from authenticated;
grant update (why, status, owner_user_id, due_date, updated_at) on public.impact_assessments to authenticated;

-- Actions : tout membre de l'organisation peut les créer et les suivre.
create policy actions_read on public.impact_actions for select to authenticated using (organization_id = public.current_org_id());
create policy actions_write on public.impact_actions for all to authenticated
  using (organization_id = public.current_org_id())
  with check (
    organization_id = public.current_org_id()
    and exists (select 1 from public.impact_assessments a where a.id = assessment_id and a.organization_id = public.current_org_id())
  );

revoke all on public.dependency_nodes, public.dependency_links, public.impact_assessments, public.impact_actions from anon;

-- Un responsable désigné doit appartenir à l'organisation.
create or replace function public.check_owner_in_org()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owner_user_id is not null and not exists (
    select 1 from public.profiles p where p.id = new.owner_user_id and p.organization_id = new.organization_id
  ) then
    raise exception 'Le responsable doit être membre de l''organisation';
  end if;
  return new;
end $$;
create trigger impact_assessments_owner before insert or update on public.impact_assessments
  for each row execute function public.check_owner_in_org();
create trigger impact_actions_owner before insert or update on public.impact_actions
  for each row execute function public.check_owner_in_org();
