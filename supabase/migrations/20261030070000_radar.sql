-- Cahier des charges V1.0 — lot 3 : Radar d'intelligence externe.
-- Les sources et événements externes sont des informations PUBLIQUES, communes à toutes les
-- organisations : lecture par tout utilisateur connecté, écriture par le serveur uniquement.
-- L'analyse propre à chaque entreprise (exposition, actions) reste cloisonnée par organisation.

create table public.external_sources (
  id text primary key,
  name text not null,
  source_type text not null check (source_type in ('official_api', 'open_data', 'rss')),
  base_url text not null,
  collection_method text not null,
  licence text,
  requires_credentials boolean not null default false,
  active boolean not null default true,
  frequency_hours integer not null default 24 check (frequency_hours between 1 and 168),
  last_checked_at timestamptz,
  last_status text check (last_status in ('ok', 'error', 'not_configured')),
  last_error text,
  created_at timestamptz not null default now()
);

create table public.external_collection_runs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.external_sources(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'error', 'not_configured')),
  items_seen integer not null default 0,
  items_new integer not null default 0,
  items_updated integer not null default 0,
  error_message text
);
create index external_runs_source_idx on public.external_collection_runs(source_id, started_at desc);

create table public.external_events (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.external_sources(id) on delete cascade,
  external_reference text not null,
  title text not null,
  description text,
  summary text,
  category text not null check (category in ('regulatory', 'geopolitical', 'economic', 'sectoral', 'commercial', 'public_alert')),
  published_at date,
  effective_at date,
  source_url text not null,
  content_hash text not null,
  severity integer not null check (severity between 0 and 100),
  confidence integer not null check (confidence between 0 and 100),
  sectors text[] not null default '{}',
  countries text[] not null default '{}',
  evidence jsonb not null default '[]'::jsonb,
  uncertainties jsonb not null default '[]'::jsonb,
  classification_method text not null default 'regles' check (classification_method in ('ia', 'regles')),
  validation_status text not null default 'automatique' check (validation_status in ('automatique', 'valide', 'rejete')),
  version integer not null default 1,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (source_id, external_reference)
);
create index external_events_published_idx on public.external_events(published_at desc);
create index external_events_sectors_idx on public.external_events using gin(sectors);
create index external_events_category_idx on public.external_events(category, published_at desc);

create table public.event_versions (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.external_events(id) on delete cascade,
  version_number integer not null,
  content jsonb not null,
  content_hash text not null,
  detected_at timestamptz not null default now(),
  unique (event_id, version_number)
);

alter table public.external_sources enable row level security;
alter table public.external_collection_runs enable row level security;
alter table public.external_events enable row level security;
alter table public.event_versions enable row level security;

create policy ext_sources_read on public.external_sources for select to authenticated using (true);
create policy ext_runs_read on public.external_collection_runs for select to authenticated using (true);
create policy ext_events_read on public.external_events for select to authenticated using (true);
create policy ext_versions_read on public.event_versions for select to authenticated using (true);
revoke insert, update, delete on public.external_sources, public.external_collection_runs, public.external_events, public.event_versions from authenticated;
revoke all on public.external_sources, public.external_collection_runs, public.external_events, public.event_versions from anon;

insert into public.external_sources (id, name, source_type, base_url, collection_method, licence, requires_credentials, frequency_hours) values
  ('eurlex', 'EUR-Lex — Journal officiel de l''UE', 'open_data', 'https://publications.europa.eu/webapi/rdf/sparql',
   'Requête SPARQL sur la base CELLAR de l''Office des publications (actes publiés : règlements, directives, décisions et leurs rectificatifs).',
   'Réutilisation autorisée (décision 2011/833/UE de la Commission), source à citer.', false, 12),
  ('legifrance', 'Légifrance — Journal officiel de la République française', 'official_api', 'https://api.piste.gouv.fr/dila/legifrance/lf-engine-app',
   'API Légifrance via la plateforme PISTE (OAuth2, identifiants client).',
   'Licence Ouverte (Etalab 2.0), conditions d''utilisation de l''API PISTE.', true, 12)
on conflict (id) do nothing;
