-- Catalogue de sources élargi. Chaque page « disponible » a été vérifiée le 30/10/2026 avec
-- `npm run verify:sources` : robots.txt autorisé, page accessible à notre robot, contenu texte
-- substantiel et stable entre deux collectes. Les sites qui bloquent la collecte automatique sont
-- listés comme indisponibles, avec la raison : ChangeRadar ne contourne aucune protection.

alter table public.source_templates add column if not exists verified_at date;
alter table public.source_templates add column if not exists sort_order integer not null default 100;

insert into public.source_templates (id, name, connector, url, category, description, available, verified_at, sort_order) values
  ('aida-ineris', 'AIDA (INERIS) — derniers textes', 'url', 'https://aida.ineris.fr/',
   'Environnement', 'Réglementation ICPE, risques et environnement : textes récemment mis en ligne.', true, '2026-10-30', 10),
  ('ecologie-actualites', 'Ministère de la Transition écologique — actualités', 'url', 'https://www.ecologie.gouv.fr/actualites',
   'Environnement', 'Actualités du ministère : déchets, énergie, transports, aides aux entreprises.', true, '2026-10-30', 11),
  ('inrs-actualites', 'INRS — actualités santé et sécurité au travail', 'url', 'https://www.inrs.fr/actualites.html',
   'Santé & sécurité au travail', 'Prévention des risques professionnels, valeurs limites, nouvelles publications.', true, '2026-10-30', 20),
  ('anses-actualites', 'ANSES — actualités', 'url', 'https://www.anses.fr/fr/content/actualites',
   'Santé & sécurité au travail', 'Avis et expertises sanitaires : alimentation, environnement, travail, substances.', true, '2026-10-30', 21),
  ('easa-news', 'EASA — actualités (en anglais)', 'url', 'https://www.easa.europa.eu/en/newsroom-and-events/news',
   'Aéronautique', 'Agence européenne de la sécurité aérienne : règles, Easy Access Rules, publications.', true, '2026-10-30', 30),
  ('cen-news', 'CEN-CENELEC — actualités (en anglais)', 'url', 'https://www.cencenelec.eu/news-events/news/',
   'Normes & référentiels', 'Normalisation européenne : nouvelles normes, travaux en cours. Les normes elles-mêmes restent payantes.', true, '2026-10-30', 40),
  ('bofip', 'BOFiP — dernières publications', 'url', 'https://bofip.impots.gouv.fr/',
   'Fiscal & douane', 'Doctrine fiscale officielle de la DGFiP : dernières publications.', true, '2026-10-30', 50),
  ('douane-actualites', 'Douane — actualités', 'url', 'https://www.douane.gouv.fr/actualites',
   'Fiscal & douane', 'Actualités de la DGDDI : MACF (taxe carbone aux frontières), procédures, contrôles.', true, '2026-10-30', 51),
  ('service-public-pro', 'Service-Public Entreprendre — actualités', 'url', 'https://entreprendre.service-public.fr/actualites',
   'Social & entreprise', 'Nouvelles obligations, aides et démarches pour les entreprises.', true, '2026-10-30', 60),
  ('cnil-actualites', 'CNIL — actualités', 'url', 'https://www.cnil.fr/fr/actualites',
   'Données personnelles', 'RGPD : recommandations, sanctions, nouvelles obligations.', true, '2026-10-30', 61),

  -- Sites refusant la collecte automatique (vérifié le 30/10/2026) : une autre voie d'accès est nécessaire.
  ('echa', 'ECHA — REACH (substances SVHC, restrictions)', 'url', 'https://echa.europa.eu/candidate-list-table',
   'Sécurité produits', 'Indisponible : le site de l''ECHA refuse les robots (HTTP 403). Piste : téléchargements de données ECHA ou EUR-Lex pour l''annexe XVII.', false, '2026-10-30', 90),
  ('safety-gate', 'Safety Gate (UE) — produits dangereux', 'url', 'https://ec.europa.eu/safety-gate-alerts/screen/webReport',
   'Sécurité produits', 'Indisponible : page générée en JavaScript, sans texte lisible. Piste : export de données officiel de la Commission.', false, '2026-10-30', 91),
  ('ademe-aides', 'ADEME — aides financières', 'url', 'https://agirpourlatransition.ademe.fr/entreprises/aides-financieres',
   'Environnement', 'Indisponible : le site refuse les robots (HTTP 403).', false, '2026-10-30', 92),
  ('urssaf', 'URSSAF — actualités', 'url', 'https://www.urssaf.fr/accueil/actualites.html',
   'Social & entreprise', 'Indisponible : le site coupe les connexions automatiques.', false, '2026-10-30', 93),
  ('easa-ad', 'EASA — consignes de navigabilité (AD)', 'url', 'https://ad.easa.europa.eu/',
   'Aéronautique', 'Indisponible : application de recherche, pas de page lisible. Piste : abonnement aux notifications officielles de l''EASA.', false, '2026-10-30', 94)
on conflict (id) do update set
  name = excluded.name, connector = excluded.connector, url = excluded.url, category = excluded.category,
  description = excluded.description, available = excluded.available, verified_at = excluded.verified_at, sort_order = excluded.sort_order;

-- Précision sur les sources officielles déjà listées, constatée lors de la vérification.
update public.source_templates set sort_order = 80,
  description = 'Textes législatifs et réglementaires français. Le site refuse les robots (HTTP 403) : intégration prévue via l''API officielle PISTE, après validation des conditions d''utilisation.'
  where id = 'legifrance';
update public.source_templates set sort_order = 81,
  description = 'Droit de l''Union européenne. Le site est protégé contre les robots : intégration prévue via le service web officiel d''EUR-Lex, après validation des conditions.'
  where id = 'eurlex';
update public.source_templates set sort_order = 82 where id = 'rappelconso';
update public.source_templates set sort_order = 83 where id = 'boamp';
update public.source_templates set sort_order = 0 where id = 'demo';
