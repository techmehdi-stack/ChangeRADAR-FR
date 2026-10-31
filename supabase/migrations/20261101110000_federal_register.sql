-- Événements mondiaux : Journal officiel américain (Federal Register), mesures commerciales et décrets présidentiels
-- sur les importations. Textes du gouvernement fédéral américain : domaine public.
insert into public.external_sources (id, name, source_type, base_url, collection_method, licence, requires_credentials, frequency_hours) values
  ('federal_register', 'Federal Register — Journal officiel des États-Unis (mesures commerciales)', 'official_api', 'https://www.federalregister.gov/api/v1',
   'Interface publique du Federal Register : avis de la direction du commerce international et du représentant au Commerce (antidumping, droits compensateurs, section 301), décrets présidentiels sur les importations et les sanctions.',
   'Domaine public (textes du gouvernement fédéral américain).', false, 24)
on conflict (id) do nothing;
