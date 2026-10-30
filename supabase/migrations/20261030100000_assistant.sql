-- Lot 6 (CDC V1.0, module 4) : assistant IA décisionnel.
-- Les conversations sont personnelles. Les réponses de l'assistant (références vérifiées, indicateurs,
-- données manquantes) sont écrites par le serveur uniquement : un utilisateur ne peut pas fabriquer
-- une réponse « vérifiée » en base.

create table public.assistant_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index assistant_conversations_user_idx on public.assistant_conversations (user_id, updated_at desc);

create table public.assistant_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.assistant_conversations(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 20000),
  -- Réponse structurée : affirmations typées (fait / hypothèse / estimation), références vérifiées,
  -- indicateurs, données manquantes, actions proposées, outils consultés.
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'ok' check (status in ('ok', 'erreur', 'refus')),
  model text,
  created_at timestamptz not null default now()
);
create index assistant_messages_conv_idx on public.assistant_messages (conversation_id, created_at);

alter table public.assistant_conversations enable row level security;
alter table public.assistant_messages enable row level security;

-- Lecture et suppression : la personne qui a ouvert la conversation, dans son organisation.
create policy "assistant_conv_select_own" on public.assistant_conversations for select to authenticated
  using (user_id = auth.uid() and organization_id = public.current_org_id());
create policy "assistant_conv_delete_own" on public.assistant_conversations for delete to authenticated
  using (user_id = auth.uid() and organization_id = public.current_org_id());
create policy "assistant_msg_select_own" on public.assistant_messages for select to authenticated
  using (exists (
    select 1 from public.assistant_conversations c
    where c.id = conversation_id and c.user_id = auth.uid() and c.organization_id = public.current_org_id()
  ));
-- Aucune politique d'insertion ni de modification : écriture par le serveur (service role) seulement.
revoke insert, update on public.assistant_conversations from authenticated, anon;
revoke insert, update on public.assistant_messages from authenticated, anon;
