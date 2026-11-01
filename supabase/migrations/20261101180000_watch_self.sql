-- L'entreprise elle-même est suivie automatiquement (rôle « entreprise ») : ses mentions dans la presse, ses annonces
-- BODACC, ses installations. Rattrapage pour les espaces déjà créés à partir de leur SIREN.
alter table public.watched_companies drop constraint if exists watched_companies_role_check;
alter table public.watched_companies add constraint watched_companies_role_check
  check (role in ('entreprise', 'concurrent', 'client', 'fournisseur', 'partenaire'));

insert into public.watched_companies (organization_id, siren, name, role)
select o.id, o.siren, o.name, 'entreprise' from public.organizations o where o.siren is not null
on conflict (organization_id, siren) do nothing;
