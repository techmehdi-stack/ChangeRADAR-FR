-- Procédures collectives par secteur (onglet Presse → « Votre secteur ») : chaque jour, les jugements publiés au BODACC
-- (Licence Ouverte, DILA) sont rattachés au secteur de l'entreprise d'après son code NAF (annuaire Sirene).
alter table public.press_articles drop constraint if exists press_articles_source_check;
alter table public.press_articles add constraint press_articles_source_check check (source in ('gdelt', 'commission_ue', 'eia', 'newsapi_ai', 'newsdata', 'bodacc'));

-- Code NAF des entreprises déjà consultées (données publiques Sirene) : chaque SIREN n'est cherché qu'une fois.
create table if not exists public.company_naf (
  siren text primary key check (siren ~ '^\d{9}$'),
  naf text,
  name text,
  fetched_at timestamptz not null default now()
);
alter table public.company_naf enable row level security;
revoke all on public.company_naf from anon, authenticated;
