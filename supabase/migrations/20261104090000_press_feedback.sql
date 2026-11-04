-- « Pertinent / Pas pertinent » sur l'actualité du secteur (onglet Presse) : les articles sont communs à tous les clients,
-- l'avis est propre à chaque organisation. Un article « non pertinent » n'est plus affiché pour cette organisation.
create table if not exists public.press_feedback (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  url text not null check (char_length(url) <= 2000),
  verdict text not null check (verdict in ('pertinent', 'non_pertinent')),
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (organization_id, url)
);
alter table public.press_feedback enable row level security;
revoke all on public.press_feedback from anon;
drop policy if exists press_feedback_read on public.press_feedback;
drop policy if exists press_feedback_write on public.press_feedback;
drop policy if exists press_feedback_update on public.press_feedback;
create policy press_feedback_read on public.press_feedback for select to authenticated using (organization_id = public.current_org_id());
create policy press_feedback_write on public.press_feedback for insert to authenticated with check (organization_id = public.current_org_id());
create policy press_feedback_update on public.press_feedback for update to authenticated using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
-- Démonstration publique : lecture seule, comme les autres tables.
drop policy if exists read_only_insert on public.press_feedback;
drop policy if exists read_only_update on public.press_feedback;
create policy read_only_insert on public.press_feedback as restrictive for insert to authenticated with check (not public.is_read_only());
create policy read_only_update on public.press_feedback as restrictive for update to authenticated using (not public.is_read_only());
