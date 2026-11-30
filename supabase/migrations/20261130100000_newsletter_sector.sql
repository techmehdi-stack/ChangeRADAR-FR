-- Lettre de veille par secteur (30/11/2026) : activité choisie par l'abonné (facultative), pour recevoir l'édition de
-- son métier. Identifiants des métiers des guides (src/lib/guide-sectors.ts) ; vide = édition générale.
alter table public.newsletter_subscribers
  add column if not exists sector text check (sector is null or sector ~ '^[a-z-]{2,40}$');
