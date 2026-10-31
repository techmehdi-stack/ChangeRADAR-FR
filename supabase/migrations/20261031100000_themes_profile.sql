-- Lots B et C de la généralisation : thèmes de veille et profil de pertinence.

-- Thèmes d'une publication (classement déterministe, voir src/lib/radar/themes.ts).
alter table public.external_events add column if not exists themes text[] not null default '{}';
create index if not exists external_events_themes_idx on public.external_events using gin (themes);

-- Profil de l'organisation : ce qui rend un texte applicable à l'entreprise.
alter table public.organizations
  add column if not exists watched_themes text[] not null default '{supply_chain,environnement_qhse,travail_rh,fiscalite,transport,juridique}',
  -- Convention(s) collective(s) : numéros IDCC séparés par des virgules (ex. « 292, 3248 »).
  add column if not exists idcc text check (idcc is null or idcc ~ '^\s*\d{1,4}(\s*,\s*\d{1,4})*\s*$'),
  add column if not exists tax_regime text check (tax_regime is null or tax_regime in ('is', 'ir')),
  add column if not exists icpe boolean not null default false,
  add column if not exists hazardous_substances boolean not null default false,
  add column if not exists transport_activity text not null default 'aucune' check (transport_activity in ('aucune', 'compte_propre', 'compte_autrui'));

alter table public.organizations add constraint organizations_watched_themes_check
  check (watched_themes <@ array['supply_chain', 'environnement_qhse', 'travail_rh', 'fiscalite', 'transport', 'juridique']::text[]);

-- Modifiables par les administrateurs (la politique org_update limite déjà la ligne aux administrateurs).
grant update (watched_themes, idcc, tax_regime, icpe, hazardous_substances, transport_activity) on public.organizations to authenticated;

-- Élément rapproché « profil » (effectif, convention collective, ICPE, transport…).
alter table public.impact_entities drop constraint if exists impact_entities_entity_type_check;
alter table public.impact_entities add constraint impact_entities_entity_type_check
  check (entity_type in ('supplier', 'product', 'site', 'stock', 'category', 'node', 'profil'));
