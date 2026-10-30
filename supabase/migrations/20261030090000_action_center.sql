-- Cahier des charges V1.0 — lot 5 : centre de pilotage des actions.
-- Une seule table d'actions pour toute l'application (analyses du Radar, alertes de vos sources,
-- actions manuelles), avec commentaires, historique automatique et notifications.

create table public.action_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  title text not null check (char_length(title) between 2 and 300),
  description text check (description is null or char_length(description) <= 4000),
  priority text not null default 'moyenne' check (priority in ('basse', 'moyenne', 'haute', 'critique')),
  status text not null default 'a_traiter' check (status in ('a_traiter', 'en_cours', 'en_attente', 'termine', 'abandonne')),
  owner_id uuid references auth.users(id) on delete set null,
  due_date date,
  source text not null default 'manuelle' check (source in ('analyse', 'alerte', 'manuelle')),
  suggested boolean not null default false,
  -- Objets associés (CDC : événement, fournisseur, article ou site).
  analysis_id uuid references public.impact_analyses(id) on delete set null,
  recommendation_id uuid references public.recommendations(id) on delete set null,
  event_id uuid references public.external_events(id) on delete set null,
  alert_id uuid references public.alerts(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  product_id uuid references public.products(id) on delete set null,
  site_id uuid references public.industrial_sites(id) on delete set null,
  node_id uuid references public.dependency_nodes(id) on delete set null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);
create index action_plans_org_idx on public.action_plans(organization_id, status, due_date);
create index action_plans_owner_idx on public.action_plans(owner_id, status);
create index action_plans_alert_idx on public.action_plans(alert_id);
create index action_plans_analysis_idx on public.action_plans(analysis_id);
-- Une recommandation ne donne qu'une action (pas de doublon par double clic).
create unique index action_plans_reco_uq on public.action_plans(recommendation_id) where recommendation_id is not null;

create table public.action_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  action_id uuid not null references public.action_plans(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index action_comments_action_idx on public.action_comments(action_id, created_at);

create table public.action_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  action_id uuid not null references public.action_plans(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  field text not null,
  old_value text,
  new_value text,
  comment text,
  created_at timestamptz not null default now()
);
create index action_history_action_idx on public.action_history(action_id, created_at);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('action_assigned', 'action_overdue', 'action_status', 'action_comment')),
  title text not null,
  message text,
  link text check (link is null or link ~ '^/[A-Za-z0-9/_?=&%#.-]*$'),
  -- Clé de déduplication : une même notification n'est créée qu'une fois.
  ref_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, type, ref_key)
);
create index notifications_user_idx on public.notifications(user_id, read_at, created_at desc);

-- ---------------------------------------------------------------------------
-- Cohérence : tout objet associé et tout responsable appartiennent à l'organisation de l'action.
-- ---------------------------------------------------------------------------
create or replace function public.check_action_links()
returns trigger language plpgsql security definer set search_path = public as $$
declare o uuid := new.organization_id;
begin
  if new.owner_id is not null and not exists (select 1 from profiles where id = new.owner_id and organization_id = o) then
    raise exception 'Le responsable doit être membre de l''organisation';
  end if;
  if new.supplier_id is not null and not exists (select 1 from suppliers where id = new.supplier_id and organization_id = o) then raise exception 'Fournisseur hors organisation'; end if;
  if new.product_id is not null and not exists (select 1 from products where id = new.product_id and organization_id = o) then raise exception 'Article hors organisation'; end if;
  if new.site_id is not null and not exists (select 1 from industrial_sites where id = new.site_id and organization_id = o) then raise exception 'Site hors organisation'; end if;
  if new.node_id is not null and not exists (select 1 from dependency_nodes where id = new.node_id and organization_id = o) then raise exception 'Élément hors organisation'; end if;
  if new.alert_id is not null and not exists (select 1 from alerts where id = new.alert_id and organization_id = o) then raise exception 'Alerte hors organisation'; end if;
  if new.analysis_id is not null and not exists (select 1 from impact_analyses where id = new.analysis_id and organization_id = o) then raise exception 'Analyse hors organisation'; end if;
  if new.recommendation_id is not null and not exists (select 1 from recommendations where id = new.recommendation_id and organization_id = o) then raise exception 'Recommandation hors organisation'; end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    if new.status in ('termine', 'abandonne') and old.status not in ('termine', 'abandonne') then new.completed_at := now(); end if;
    if new.status not in ('termine', 'abandonne') then new.completed_at := null; end if;
  end if;
  return new;
end $$;
create trigger action_plans_links before insert or update on public.action_plans
  for each row execute function public.check_action_links();

-- Historique automatique (qui, quand, quoi) : statut, responsable, échéance, priorité.
create or replace function public.log_action_history()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into action_history (organization_id, action_id, user_id, field, new_value) values (new.organization_id, new.id, auth.uid(), 'creation', new.status);
    return new;
  end if;
  if new.status is distinct from old.status then
    insert into action_history (organization_id, action_id, user_id, field, old_value, new_value) values (new.organization_id, new.id, auth.uid(), 'status', old.status, new.status);
  end if;
  if new.owner_id is distinct from old.owner_id then
    insert into action_history (organization_id, action_id, user_id, field, old_value, new_value) values (new.organization_id, new.id, auth.uid(), 'owner', old.owner_id::text, new.owner_id::text);
  end if;
  if new.due_date is distinct from old.due_date then
    insert into action_history (organization_id, action_id, user_id, field, old_value, new_value) values (new.organization_id, new.id, auth.uid(), 'due_date', old.due_date::text, new.due_date::text);
  end if;
  if new.priority is distinct from old.priority then
    insert into action_history (organization_id, action_id, user_id, field, old_value, new_value) values (new.organization_id, new.id, auth.uid(), 'priority', old.priority, new.priority);
  end if;
  return new;
end $$;
create trigger action_plans_history after insert or update on public.action_plans
  for each row execute function public.log_action_history();

-- Notification d'attribution : le nouveau responsable est prévenu (sauf s'il s'attribue lui-même l'action).
create or replace function public.notify_action_assignment()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owner_id is not null and (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id) and new.owner_id is distinct from auth.uid() then
    insert into notifications (organization_id, user_id, type, title, message, link, ref_key)
      values (new.organization_id, new.owner_id, 'action_assigned', 'Une action vous a été attribuée', new.title, '/actions/' || new.id, new.id::text || ':' || coalesce(auth.uid()::text, 'systeme') || ':' || extract(epoch from now())::bigint)
      on conflict do nothing;
  end if;
  return new;
end $$;
create trigger action_plans_assignment after insert or update of owner_id on public.action_plans
  for each row execute function public.notify_action_assignment();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.action_plans enable row level security;
alter table public.action_comments enable row level security;
alter table public.action_history enable row level security;
alter table public.notifications enable row level security;

create policy actions_read on public.action_plans for select to authenticated using (organization_id = public.current_org_id());
create policy actions_insert on public.action_plans for insert to authenticated with check (organization_id = public.current_org_id() and created_by = auth.uid());
create policy actions_update on public.action_plans for update to authenticated using (organization_id = public.current_org_id()) with check (organization_id = public.current_org_id());
-- Suppression : administrateur ou auteur de l'action.
create policy actions_delete on public.action_plans for delete to authenticated using (organization_id = public.current_org_id() and (public.is_org_admin() or created_by = auth.uid()));

create policy action_comments_read on public.action_comments for select to authenticated using (organization_id = public.current_org_id());
create policy action_comments_insert on public.action_comments for insert to authenticated
  with check (organization_id = public.current_org_id() and user_id = auth.uid() and exists (select 1 from public.action_plans a where a.id = action_id and a.organization_id = public.current_org_id()));

create policy action_history_read on public.action_history for select to authenticated using (organization_id = public.current_org_id());

create policy notifications_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Colonnes modifiables par un client (les liens et la source sont fixés à la création).
revoke update on public.action_plans from authenticated;
grant update (title, description, priority, status, owner_id, due_date) on public.action_plans to authenticated;
revoke update, delete on public.action_comments from authenticated;
revoke insert, update, delete on public.action_history from authenticated;
revoke insert, delete on public.notifications from authenticated;
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
revoke all on public.action_plans, public.action_comments, public.action_history, public.notifications from anon;

-- ---------------------------------------------------------------------------
-- Reprise du plan d'actions existant (fiches d'impact des alertes), puis retrait de l'ancienne table.
-- ---------------------------------------------------------------------------
insert into public.action_plans (organization_id, title, priority, status, owner_id, due_date, source, suggested, alert_id, node_id, created_at, updated_at)
select ia.organization_id, left(ia.label, 300), 'moyenne',
       case ia.status when 'a_faire' then 'a_traiter' when 'en_cours' then 'en_cours' when 'fait' then 'termine' else 'abandonne' end,
       ia.owner_user_id, ia.due_date, 'alerte', ia.suggested, ass.alert_id, ia.node_id, ia.created_at, ia.updated_at
from public.impact_actions ia join public.impact_assessments ass on ass.id = ia.assessment_id;

drop table public.impact_actions;
