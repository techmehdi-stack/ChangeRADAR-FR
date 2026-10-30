-- Cahier des charges V1.0 — lot 2 : intelligence interne (fournisseurs, articles, stocks, achats,
-- sites) et historique des imports. Chaque ligne porte organization_id ; RLS sur toutes les tables.

-- ---------------------------------------------------------------------------
-- Fournisseurs : la table existante devient le référentiel fournisseurs de l'entreprise.
-- La surveillance publique (Sirene / BODACC) devient une option par fournisseur (monitored).
-- ---------------------------------------------------------------------------
alter table public.suppliers alter column siren drop not null;
alter table public.suppliers add column if not exists monitored boolean not null default false;
update public.suppliers set monitored = true where siren is not null;
alter table public.suppliers add column if not exists external_reference text;
alter table public.suppliers add column if not exists country text not null default 'FR' check (country ~ '^[A-Z]{2}$');
alter table public.suppliers add column if not exists sector text;
alter table public.suppliers add column if not exists purchase_category text;
alter table public.suppliers add column if not exists annual_purchase_amount numeric(16, 2) check (annual_purchase_amount is null or annual_purchase_amount >= 0);
alter table public.suppliers add column if not exists lead_time_days integer check (lead_time_days is null or lead_time_days between 0 and 3650);
alter table public.suppliers add column if not exists strategic_status text not null default 'standard' check (strategic_status in ('strategique', 'important', 'standard'));
alter table public.suppliers add column if not exists name_key text;
alter table public.suppliers add column if not exists updated_at timestamptz not null default now();
update public.suppliers set name_key = lower(regexp_replace(name, '\s+', ' ', 'g')) where name_key is null;
alter table public.suppliers alter column name_key set not null;
alter table public.suppliers add constraint suppliers_monitored_requires_siren check (not monitored or siren is not null);
create unique index if not exists suppliers_ref_uq on public.suppliers(organization_id, external_reference) where external_reference is not null;
create index if not exists suppliers_name_key_idx on public.suppliers(organization_id, name_key);

grant update (external_reference, country, sector, purchase_category, annual_purchase_amount, lead_time_days, strategic_status, siren, updated_at)
  on public.suppliers to authenticated;
-- « monitored » est piloté côté serveur (limites de la formule, première vérification).

-- ---------------------------------------------------------------------------
-- Articles / matières
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  reference text not null check (char_length(reference) between 1 and 120),
  name text not null check (char_length(name) between 1 and 200),
  category text,
  primary_supplier_id uuid references public.suppliers(id) on delete set null,
  secondary_supplier_id uuid references public.suppliers(id) on delete set null,
  country_of_origin text check (country_of_origin is null or country_of_origin ~ '^[A-Z]{2}$'),
  purchase_price numeric(16, 4) check (purchase_price is null or purchase_price >= 0),
  unit text,
  criticality text not null default 'moyenne' check (criticality in ('faible', 'moyenne', 'haute')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, reference)
);

create table public.supplier_products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  relationship_type text not null default 'principal' check (relationship_type in ('principal', 'secondaire')),
  unique (supplier_id, product_id, relationship_type)
);

-- ---------------------------------------------------------------------------
-- Stocks (instantanés) et achats
-- ---------------------------------------------------------------------------
create table public.stock_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  site_id uuid references public.industrial_sites(id) on delete set null,
  available_quantity numeric(16, 3) not null,
  safety_stock numeric(16, 3) check (safety_stock is null or safety_stock >= 0),
  -- Consommation moyenne mensuelle, dans l'unité de l'article.
  average_consumption numeric(16, 3) check (average_consumption is null or average_consumption >= 0),
  lead_time_days integer check (lead_time_days is null or lead_time_days between 0 and 3650),
  snapshot_date date not null default current_date,
  created_at timestamptz not null default now()
);
create unique index stock_records_uq on public.stock_records(organization_id, product_id, coalesce(site_id, '00000000-0000-0000-0000-000000000000'::uuid), snapshot_date);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  site_id uuid references public.industrial_sites(id) on delete set null,
  quantity numeric(16, 3),
  amount numeric(16, 2) not null check (amount >= 0),
  purchase_date date not null,
  category text,
  import_id uuid,
  created_at timestamptz not null default now()
);
create index purchases_org_idx on public.purchases(organization_id, purchase_date desc);

-- ---------------------------------------------------------------------------
-- Imports : historique, mapping, prévisualisation, bilan. Le fichier d'origine est conservé
-- dans un espace de stockage privé (bucket « imports »), accessible au seul serveur.
-- ---------------------------------------------------------------------------
create table public.imports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  file_name text not null,
  data_type text not null check (data_type in ('fournisseurs', 'articles', 'stocks', 'achats', 'sites')),
  status text not null default 'mapping' check (status in ('mapping', 'preview', 'done', 'failed', 'cancelled')),
  mode text not null default 'create_only' check (mode in ('create_only', 'create_update')),
  headers text[] not null default '{}',
  staged_rows jsonb not null default '[]'::jsonb,
  mapping jsonb not null default '{}'::jsonb,
  preview jsonb,
  rows_processed integer not null default 0,
  rows_created integer not null default 0,
  rows_updated integer not null default 0,
  rows_rejected integer not null default 0,
  errors jsonb not null default '[]'::jsonb,
  storage_path text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  validated_at timestamptz
);
create index imports_org_idx on public.imports(organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS : lecture par les membres, écriture par les administrateurs. Les imports sont
-- écrits par le serveur (clé service) après contrôle des droits.
-- ---------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.supplier_products enable row level security;
alter table public.stock_records enable row level security;
alter table public.purchases enable row level security;
alter table public.imports enable row level security;

do $$
declare t text;
begin
  foreach t in array array['products', 'supplier_products', 'stock_records', 'purchases'] loop
    execute format('create policy %1$s_read on public.%1$s for select to authenticated using (organization_id = public.current_org_id())', t);
    execute format('create policy %1$s_write on public.%1$s for all to authenticated using (organization_id = public.current_org_id() and public.is_org_admin()) with check (organization_id = public.current_org_id() and public.is_org_admin())', t);
    execute format('revoke all on public.%1$s from anon', t);
  end loop;
end $$;

create policy imports_read on public.imports for select to authenticated using (organization_id = public.current_org_id());
revoke insert, update, delete on public.imports from authenticated;
revoke all on public.imports from anon;

-- Espace de stockage privé des fichiers importés (aucune politique : accès serveur uniquement).
insert into storage.buckets (id, name, public, file_size_limit)
  values ('imports', 'imports', false, 5242880)
  on conflict (id) do nothing;
