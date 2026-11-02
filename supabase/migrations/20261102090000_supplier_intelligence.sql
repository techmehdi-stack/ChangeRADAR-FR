-- Supplier Intelligence (phase 1) : veille d'actualité sur le référentiel fournisseurs.
-- Articles communs à tous les clients (titre, lien, source, date : jamais le contenu) ; rapprochements, analyses et
-- scores propres à chaque organisation (cloisonnés par RLS).

-- 1. Référentiel : noms à rechercher, groupe, site web, surveillance de l'actualité, risque calculé.
alter table public.suppliers
  add column if not exists aliases text[] not null default '{}',
  add column if not exists keywords text[] not null default '{}',
  add column if not exists group_name text check (group_name is null or char_length(group_name) <= 200),
  add column if not exists website text check (website is null or char_length(website) <= 200),
  add column if not exists news_monitored boolean not null default false,
  add column if not exists risk_score integer check (risk_score is null or risk_score between 0 and 100),
  add column if not exists risk_level text check (risk_level is null or risk_level in ('faible', 'modere', 'eleve', 'critique')),
  add column if not exists risk_updated_at timestamptz;
alter table public.suppliers add constraint suppliers_aliases_max check (cardinality(aliases) <= 20 and cardinality(keywords) <= 20);
create index if not exists suppliers_news_idx on public.suppliers(organization_id) where news_monitored;
grant update (aliases, keywords, group_name, website, news_monitored) on public.suppliers to authenticated;

-- 2. Flux RSS de médias : un flux n'est activé qu'après vérification de ses conditions de réutilisation.
create table public.news_feeds (
  id text primary key check (id ~ '^[a-z0-9_-]{2,40}$'),
  name text not null,
  url text not null check (url ~ '^https://'),
  domain text not null,
  language text,
  reliability integer not null default 70 check (reliability between 0 and 100),
  licence_note text not null,
  active boolean not null default false,
  last_fetched_at timestamptz,
  last_status text check (last_status is null or last_status in ('ok', 'error')),
  last_error text,
  created_at timestamptz not null default now()
);

-- 3. Articles (communs) : dédoublonnés par lien et par titre normalisé.
create table public.news_articles (
  id uuid primary key default gen_random_uuid(),
  url text not null unique check (url ~ '^https?://'),
  title text not null check (char_length(title) <= 400),
  title_key text not null,
  source_kind text not null check (source_kind in ('rss', 'presse', 'officiel')),
  source_name text not null,
  domain text,
  language text,
  published_at timestamptz not null,
  fetched_at timestamptz not null default now()
);
create index news_articles_published_idx on public.news_articles(published_at desc);
create index news_articles_title_key_idx on public.news_articles(title_key);

-- 4. Rapprochements article ↔ fournisseur, avec l'analyse et le score (propres à l'organisation).
create table public.supplier_news (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  article_id uuid not null references public.news_articles(id) on delete cascade,
  matched_name text not null,
  match_confidence integer not null check (match_confidence between 0 and 100),
  match_status text not null check (match_status in ('confirme', 'a_verifier')),
  event_type text not null,
  risk_category text not null check (risk_category in ('financier', 'industriel', 'logistique', 'geopolitique', 'reglementaire', 'environnemental', 'social', 'dependance', 'information')),
  score integer not null check (score between 0 and 100),
  level text not null check (level in ('faible', 'modere', 'eleve', 'critique')),
  score_detail jsonb not null default '{}',
  facts jsonb not null default '[]',
  hypotheses jsonb not null default '[]',
  impacts jsonb not null default '{}',
  recommendation text,
  analysis_method text not null default 'regles' check (analysis_method in ('regles', 'ia')),
  user_status text not null default 'nouveau' check (user_status in ('nouveau', 'vu', 'confirme', 'ecarte')),
  created_at timestamptz not null default now(),
  unique (supplier_id, article_id)
);
create index supplier_news_org_idx on public.supplier_news(organization_id, created_at desc);
create index supplier_news_supplier_idx on public.supplier_news(supplier_id, created_at desc);

alter table public.news_feeds enable row level security;
alter table public.news_articles enable row level security;
alter table public.supplier_news enable row level security;

-- Titres et liens publics : lisibles par tout utilisateur connecté ; écrits par le serveur seulement.
create policy news_articles_read on public.news_articles for select to authenticated using (true);
revoke insert, update, delete on public.news_articles from authenticated;
revoke all on public.news_feeds from anon, authenticated;
revoke all on public.news_articles from anon;

create policy supplier_news_read on public.supplier_news for select to authenticated
  using (organization_id = public.current_org_id());
create policy supplier_news_update on public.supplier_news for update to authenticated
  using (organization_id = public.current_org_id())
  with check (organization_id = public.current_org_id());
revoke insert, delete, update on public.supplier_news from authenticated;
grant update (user_status) on public.supplier_news to authenticated;
revoke all on public.supplier_news from anon;

-- Flux étudiés le 02/11/2026 (conditions lues) : aucun n'est activé sans accord de l'éditeur.
insert into public.news_feeds (id, name, url, domain, language, reliability, licence_note, active) values
  ('decision-achats', 'Décision Achats', 'https://www.decision-achats.fr/feed', 'decision-achats.fr', 'French', 75,
   'CGU : utilisation pour besoins personnels ou professionnels, « non destinés à faire concurrence » à l''éditeur (EDITIALIS). Accord écrit à obtenir avant activation.', false);
