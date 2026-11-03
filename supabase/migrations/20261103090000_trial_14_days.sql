-- Essai gratuit ramené à 14 jours pour les nouvelles organisations (pratique du marché : 7 à 14 jours ; deux résumés
-- du lundi suffisent à juger). Les essais déjà commencés gardent leur échéance.
alter table public.organizations alter column trial_ends_at set default (now() + interval '14 days');
