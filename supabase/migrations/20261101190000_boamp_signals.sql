-- Marchés publics remportés par les entreprises suivies (avis d'attribution du BOAMP, Licence Ouverte).
alter table public.company_signals drop constraint if exists company_signals_source_check;
alter table public.company_signals add constraint company_signals_source_check
  check (source in ('bodacc', 'sirene', 'georisques', 'presse', 'radar', 'boamp'));
