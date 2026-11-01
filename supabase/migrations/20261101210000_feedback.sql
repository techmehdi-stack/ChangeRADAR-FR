-- Avis des utilisateurs (bouton « Donner mon avis ») : enregistrés côté serveur, lus par l'équipe ChangeRadar dans
-- Supabase et signalés par e-mail. Jamais lisibles par un client ; supprimés avec l'organisation.
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('probleme', 'idee', 'question', 'autre')),
  page text check (page is null or char_length(page) <= 200),
  message text not null check (char_length(message) between 3 and 2000),
  status text not null default 'nouveau' check (status in ('nouveau', 'lu', 'traite')),
  created_at timestamptz not null default now()
);
create index feedback_created_idx on public.feedback(created_at desc);

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
