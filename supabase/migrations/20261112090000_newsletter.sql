-- Lettre de veille mensuelle (gratuite, sur inscription) : abonnés et numéros envoyés.
-- Double confirmation : une adresse n'est inscrite qu'après un clic dans l'e-mail de confirmation.
-- Désinscription : la ligne est supprimée (aucune liste noire conservée). Lecture et écriture par le serveur seul.

create table if not exists public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (char_length(email) between 3 and 254),
  status text not null default 'en_attente' check (status in ('en_attente', 'confirme')),
  -- Page d'inscription (« accueil », « guide:ppwr »…) : sert à savoir quels contenus intéressent.
  source text check (source is null or char_length(source) <= 80),
  -- Texte d'information affiché au moment de l'inscription (preuve du consentement).
  consent_text text not null check (char_length(consent_text) <= 600),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  -- Dernier numéro reçu (« 2026-11 ») : un envoi interrompu reprend sans doublon.
  last_issue text check (last_issue is null or last_issue ~ '^\d{4}-\d{2}$')
);
alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from anon, authenticated;

create table if not exists public.newsletter_issues (
  month text primary key check (month ~ '^\d{4}-\d{2}$'),
  subject text not null check (char_length(subject) <= 200),
  content jsonb not null,
  status text not null default 'apercu' check (status in ('apercu', 'envoi', 'envoyee')),
  recipients integer not null default 0,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.newsletter_issues enable row level security;
revoke all on public.newsletter_issues from anon, authenticated;
