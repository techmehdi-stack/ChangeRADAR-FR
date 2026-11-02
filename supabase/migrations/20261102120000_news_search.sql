-- Supplier Intelligence, phase 2 : recherche d'actualité par nom de fournisseur, multi-fournisseurs d'actualité.
-- Recherches mutualisées entre clients : un nom suivi par plusieurs entreprises n'est cherché qu'une fois.
-- Le nom d'un fournisseur n'est transmis qu'aux fournisseurs d'actualité (sous-traitants déclarés), jamais d'autre donnée.

-- Dernière recherche de chaque nom (clé : nom normalisé).
create table public.news_search_state (
  name_key text primary key,
  last_searched_at timestamptz not null,
  last_provider text not null,
  last_status text not null check (last_status in ('ok', 'error')),
  last_results integer not null default 0,
  last_error text
);

-- Journal des recherches : suivi des quotas et des coûts, et preuve de la source de chaque article.
create table public.news_search_log (
  id bigint generated always as identity primary key,
  provider text not null,
  names integer not null,
  query text not null check (char_length(query) <= 600),
  articles integer not null default 0,
  units integer not null default 1,
  status text not null check (status in ('ok', 'error', 'quota')),
  error text,
  created_at timestamptz not null default now()
);
create index news_search_log_created_idx on public.news_search_log(created_at desc);

alter table public.news_search_state enable row level security;
alter table public.news_search_log enable row level security;
revoke all on public.news_search_state, public.news_search_log from anon, authenticated;
