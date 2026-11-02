-- Intelligence économique à 360° : tout événement concernant une entreprise surveillée est conservé (positif, neutre,
-- négatif, incertain), qualifié par domaine, et noté sur deux axes indépendants : l'importance de l'événement et son
-- impact potentiel pour l'entreprise cliente. Analyse par IA en complément des règles, jamais à leur place.
alter table public.supplier_news
  add column if not exists event_domain text not null default 'autre' check (event_domain in (
    'economie_finance', 'strategie_gouvernance', 'commercial', 'clients_contrats', 'fournisseurs_partenaires', 'industrie_production',
    'investissements', 'rh_social', 'technologie_innovation', 'juridique_reglementaire', 'environnement_rse', 'geopolitique_commerce',
    'transport_logistique', 'cybersecurite', 'reputation', 'fusions_acquisitions', 'autre')),
  add column if not exists polarity text not null default 'neutre' check (polarity in ('positif', 'neutre', 'negatif', 'incertain')),
  add column if not exists signal text not null default 'neutre' check (signal in ('risque', 'opportunite', 'les_deux', 'neutre', 'incertain')),
  add column if not exists importance integer not null default 0 check (importance between 0 and 100),
  add column if not exists importance_level text not null default 'faible' check (importance_level in ('faible', 'modere', 'eleve', 'critique')),
  add column if not exists confidence integer not null default 50 check (confidence between 0 and 100),
  add column if not exists context text,
  add column if not exists ai_analysis jsonb,
  add column if not exists ai_model text,
  add column if not exists ai_attempted_at timestamptz;
create index if not exists supplier_news_ai_idx on public.supplier_news(ai_attempted_at) where ai_attempted_at is null;
