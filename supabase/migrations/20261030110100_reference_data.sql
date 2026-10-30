-- Données de référence indispensables (formules, catalogue de sources) : appliquées par `supabase db push`.
-- Idempotent : sans effet si elles existent déjà (ex. créées par seed.sql en local).

insert into public.plans (code, name, price_eur_month, max_sources, max_users) values
  ('essentiel', 'Essentiel', 29, 10, 2),
  ('equipe', 'Équipe', 49, 30, 10)
on conflict (code) do nothing;

insert into public.source_templates (id, name, connector, url, category, description, available) values
  ('demo', 'Document de démonstration ChangeRadar', 'demo', 'demo://reglement-qhse',
   'Démonstration', 'Source contrôlée à deux versions pour tester le parcours complet (aucun texte officiel).', true),
  ('legifrance', 'Légifrance', 'legifrance', 'https://www.legifrance.gouv.fr',
   'Réglementation FR', 'Textes législatifs et réglementaires français. Connecteur à activer après validation de l''accès API PISTE et des conditions d''utilisation.', false),
  ('eurlex', 'EUR-Lex', 'eurlex', 'https://eur-lex.europa.eu',
   'Droit UE', 'Droit de l''Union européenne. Connecteur à activer après vérification des services, formats et conditions de réutilisation.', false),
  ('rappelconso', 'RappelConso', 'rappelconso', 'https://rappel.conso.gouv.fr',
   'Sécurité produits', 'Rappels de produits et alertes de sécurité. Connecteur à activer après vérification de la licence des données.', false),
  ('boamp', 'BOAMP', 'boamp', 'https://www.boamp.fr',
   'Marchés publics', 'Avis de marchés publics. Source complémentaire, connecteur à activer après vérification des conditions.', false)
on conflict (id) do nothing;
