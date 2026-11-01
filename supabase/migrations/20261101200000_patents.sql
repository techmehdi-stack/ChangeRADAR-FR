-- Veille brevets sur les matières : publications de l'Office européen des brevets (Open Patent Services, compte
-- gratuit). Conditions OPS : intégration dans un service autorisée, pas de mise à disposition du public « en l'état » :
-- lecture réservée aux utilisateurs connectés ; titre, déposants, date et lien Espacenet seulement.
create table public.patent_publications (
  id uuid primary key default gen_random_uuid(),
  material_id text not null,
  pub_number text not null check (pub_number ~ '^[A-Z]{2}[0-9A-Z]+$'),
  title text not null check (char_length(title) <= 400),
  applicants text[] not null default '{}',
  pub_date date not null,
  url text not null check (url ~ '^https://worldwide\.espacenet\.com/'),
  fetched_at timestamptz not null default now(),
  unique (material_id, pub_number)
);
create index patent_publications_material_idx on public.patent_publications(material_id, pub_date desc);

alter table public.patent_publications enable row level security;
create policy patent_publications_read on public.patent_publications for select to authenticated using (true);
revoke insert, update, delete on public.patent_publications from authenticated;
revoke all on public.patent_publications from anon;
