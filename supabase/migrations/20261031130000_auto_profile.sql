-- Lot F : profil automatique à partir du nom de l'entreprise (données publiques Sirene et Géorisques).
-- Le SIREN et la provenance de chaque valeur sont écrits par le serveur uniquement (clé service) :
-- un client ne peut pas modifier la source affichée d'une information.

alter table public.organizations
  add column if not exists siren text check (siren is null or siren ~ '^\d{9}$'),
  -- { naf, egapro, bilan_ges, icpe_sites, establishments_checked, sources: { champ: { source, certainty } }, fetched_at }
  add column if not exists public_profile jsonb not null default '{}'::jsonb,
  add column if not exists profile_refreshed_at timestamptz;

create index if not exists organizations_siren_idx on public.organizations(siren) where siren is not null;
