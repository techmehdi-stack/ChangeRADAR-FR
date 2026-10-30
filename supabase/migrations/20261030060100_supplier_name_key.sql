-- Clé de déduplication du nom fournisseur, toujours calculée par la base (minuscules, espaces normalisés).
create or replace function public.set_supplier_name_key()
returns trigger language plpgsql as $$
begin
  new.name_key := lower(regexp_replace(trim(new.name), '\s+', ' ', 'g'));
  return new;
end $$;

create trigger suppliers_name_key before insert or update of name on public.suppliers
  for each row execute function public.set_supplier_name_key();

alter table public.suppliers alter column name_key set default '';
