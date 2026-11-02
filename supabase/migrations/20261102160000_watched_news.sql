-- Concurrents, clients et partenaires suivis : même moteur d'actualité que les fournisseurs (recherche par nom,
-- qualification à 360°). Les signaux de presse portent désormais leur domaine, leur sens et leur importance.
alter table public.company_signals
  add column if not exists event_domain text,
  add column if not exists polarity text check (polarity is null or polarity in ('positif', 'neutre', 'negatif', 'incertain')),
  add column if not exists importance integer check (importance is null or importance between 0 and 100),
  add column if not exists match_status text check (match_status is null or match_status in ('confirme', 'a_verifier'));
