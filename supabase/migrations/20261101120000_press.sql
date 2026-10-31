-- Actualité des matières (presse, non vérifiée) : titre, média, date et lien uniquement — jamais le contenu des
-- articles (droit d'auteur). Sources : GDELT Project (réutilisation libre avec citation) et flux RSS autorisés.
-- Données communes à toutes les organisations : lecture par tout utilisateur connecté, écriture par le serveur.

create table public.press_articles (
  id uuid primary key default gen_random_uuid(),
  material_id text not null,
  url text not null check (url ~ '^https?://'),
  title text not null check (char_length(title) <= 400),
  domain text,
  language text,
  source text not null check (source in ('gdelt', 'recyclage_recuperation')),
  seen_at timestamptz not null,
  fetched_at timestamptz not null default now(),
  unique (material_id, url)
);
create index press_articles_material_idx on public.press_articles(material_id, seen_at desc);

-- Dernière collecte par groupe de matières (« plastiques », « metaux »…) : GDELT limite fortement les requêtes,
-- les groupes les plus anciens passent d'abord. (Colonne nommée material_id : identifiant du groupe.)
create table public.press_fetch (
  material_id text primary key,
  fetched_at timestamptz not null default now(),
  status text not null check (status in ('ok', 'error')),
  error text
);

alter table public.press_articles enable row level security;
alter table public.press_fetch enable row level security;
create policy press_articles_read on public.press_articles for select to authenticated using (true);
revoke insert, update, delete on public.press_articles from authenticated;
revoke all on public.press_fetch from authenticated;
revoke all on public.press_articles, public.press_fetch from anon;
