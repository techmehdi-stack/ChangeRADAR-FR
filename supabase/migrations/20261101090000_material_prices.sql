-- Lot K (volet prix) : indices de prix et cours des matières premières publiés par l'INSEE (Banque de données
-- macroéconomiques, accès libre ; Licence Ouverte). Données publiques communes à toutes les organisations :
-- lecture par tout utilisateur connecté, écriture par le serveur uniquement (clé service).

create table public.price_series (
  idbank text primary key check (idbank ~ '^\d{9}$'),
  title text not null,
  unit text,
  stopped boolean not null default false,
  last_period date,
  last_value numeric,
  insee_updated_at date,
  fetched_at timestamptz not null default now()
);

create table public.price_observations (
  idbank text not null references public.price_series(idbank) on delete cascade,
  period date not null,
  value numeric not null,
  primary key (idbank, period)
);

alter table public.price_series enable row level security;
alter table public.price_observations enable row level security;
create policy price_series_read on public.price_series for select to authenticated using (true);
create policy price_obs_read on public.price_observations for select to authenticated using (true);
revoke insert, update, delete on public.price_series, public.price_observations from authenticated;
revoke all on public.price_series, public.price_observations from anon;
