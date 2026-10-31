-- Lot F : évolution du profil public (mise à jour mensuelle) ; lot G : résumé hebdomadaire.
-- Le résumé est journalisé comme notification (clé de déduplication = semaine) : jamais deux envois la même semaine.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('action_assigned', 'action_overdue', 'action_status', 'action_comment', 'trial_reminder', 'profile_update', 'weekly_digest'));
