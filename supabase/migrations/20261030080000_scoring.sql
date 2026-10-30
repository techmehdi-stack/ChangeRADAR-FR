-- Cahier des charges V1.0 — lot 4 : analyse d'impact par organisation et moteur de scoring.
-- Une analyse = un événement externe rapporté aux données d'une organisation. Calcul serveur,
-- déterministe ; l'équipe peut confirmer ou écarter l'analyse (validation humaine).

create table public.impact_analyses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  event_id uuid not null references public.external_events(id) on delete cascade,
  -- Scores sur 100 ; null quand l'analyse est insuffisante (aucun score fabriqué).
  score integer check (score between 0 and 100),
  level text check (level in ('faible', 'modere', 'eleve', 'critique')),
  severity_score integer check (severity_score between 0 and 100),
  exposure_score integer check (exposure_score between 0 and 100),
  urgency_score integer check (urgency_score between 0 and 100),
  operational_impact_score integer check (operational_impact_score between 0 and 100),
  confidence_score integer check (confidence_score between 0 and 100),
  match_level text not null default 'non_etablie' check (match_level in ('exacte', 'forte', 'potentielle', 'non_etablie')),
  -- Critères, données sources, pondérations, calculs et incertitudes (CDC §5) : tout ce qu'il faut pour rejouer le calcul.
  calculation jsonb not null default '{}'::jsonb,
  explanation text,
  uncertainties jsonb not null default '[]'::jsonb,
  status text not null default 'automatique' check (status in ('automatique', 'insuffisante', 'confirmee', 'ecartee')),
  validated_by uuid references auth.users(id) on delete set null,
  validated_at timestamptz,
  engine_version integer not null default 1,
  computed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, event_id)
);
create index impact_analyses_org_score_idx on public.impact_analyses(organization_id, score desc nulls last);
create index impact_analyses_event_idx on public.impact_analyses(event_id);

create table public.impact_entities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.impact_analyses(id) on delete cascade,
  entity_type text not null check (entity_type in ('supplier', 'product', 'site', 'stock', 'category', 'node')),
  entity_id text not null,
  entity_label text not null,
  match_method text not null,
  match_confidence text not null check (match_confidence in ('exacte', 'forte', 'potentielle', 'non_etablie')),
  justification text not null,
  impact_dimensions text[] not null default '{}'
);
create index impact_entities_analysis_idx on public.impact_entities(analysis_id);
create index impact_entities_entity_idx on public.impact_entities(organization_id, entity_type, entity_id);

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  analysis_id uuid not null references public.impact_analyses(id) on delete cascade,
  title text not null,
  description text,
  priority text not null check (priority in ('basse', 'moyenne', 'haute', 'critique')),
  rationale text not null,
  created_at timestamptz not null default now()
);
create index recommendations_analysis_idx on public.recommendations(analysis_id);

alter table public.impact_analyses enable row level security;
alter table public.impact_entities enable row level security;
alter table public.recommendations enable row level security;

create policy analyses_read on public.impact_analyses for select to authenticated using (organization_id = public.current_org_id());
create policy analyses_validate on public.impact_analyses for update to authenticated
  using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
create policy entities_read on public.impact_entities for select to authenticated using (organization_id = public.current_org_id());
create policy recos_read on public.recommendations for select to authenticated using (organization_id = public.current_org_id());

-- Les scores sont calculés par le serveur : un client ne peut modifier que la validation humaine.
revoke insert, update, delete on public.impact_analyses, public.impact_entities, public.recommendations from authenticated;
grant update (status, validated_by, validated_at) on public.impact_analyses to authenticated;
revoke all on public.impact_analyses, public.impact_entities, public.recommendations from anon;

-- Validation humaine limitée aux deux décisions possibles (le statut « insuffisante » reste calculé).
create or replace function public.check_analysis_validation()
returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated' and new.status not in ('confirmee', 'ecartee', 'automatique') then
    raise exception 'Statut de validation non autorisé';
  end if;
  if current_user = 'authenticated' and old.status = 'insuffisante' then
    raise exception 'Une analyse insuffisante ne peut pas être validée : complétez vos données internes';
  end if;
  return new;
end $$;
create trigger impact_analyses_validation before update on public.impact_analyses
  for each row execute function public.check_analysis_validation();
