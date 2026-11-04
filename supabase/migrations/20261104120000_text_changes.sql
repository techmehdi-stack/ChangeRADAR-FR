-- « Ce qui change » : comparaison avant/après des articles modifiés par un texte du Journal officiel, calculée à la
-- première consultation puis conservée. Donnée publique commune à tous les clients : lue et écrite par le serveur seul.
create table if not exists public.text_changes (
  event_id uuid primary key references public.external_events(id) on delete cascade,
  changes jsonb not null default '[]',
  computed_at timestamptz not null default now()
);
alter table public.text_changes enable row level security;
revoke all on public.text_changes from anon, authenticated;
