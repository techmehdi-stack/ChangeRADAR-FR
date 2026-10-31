-- Lot D (généralisation) : nouvelles sources du Radar, licences et accès vérifiés le 31/10/2026.
-- Conventions collectives : fond KALI de l'API Légifrance (mêmes identifiants PISTE que le Journal officiel).
-- Doctrine fiscale : actualités BOFiP-Impôts, jeu de données ouvert de la DGFiP (sans identifiants).

insert into public.external_sources (id, name, source_type, base_url, collection_method, licence, requires_credentials, frequency_hours) values
  ('kali', 'Légifrance — Conventions collectives (accords et avenants de branche)', 'official_api', 'https://api.piste.gouv.fr/dila/legifrance/lf-engine-app',
   'API Légifrance (fond KALI) via la plateforme PISTE : textes publiés au Bulletin officiel des conventions collectives, rattachés à leur convention (IDCC).',
   'Licence Ouverte (Etalab 2.0), conditions d''utilisation de l''API PISTE.', true, 24),
  ('bofip', 'BOFiP-Impôts — Actualités de la doctrine fiscale', 'open_data', 'https://data.economie.gouv.fr/explore/dataset/bofip-vigueur/',
   'Jeu de données ouvert « BOFiP Impôts - publications en vigueur » (DGFiP, data.economie.gouv.fr) : actualités des séries utiles aux entreprises (IS, BIC, TVA, taxes, contrôle…).',
   'Licence Ouverte (Etalab 2.0), source à citer : DGFiP, BOFiP-Impôts.', false, 24)
on conflict (id) do nothing;
