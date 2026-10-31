-- Prix hebdomadaires des céréales publiés par la Commission européenne (portail des données agroalimentaires,
-- licence CC BY 4.0) : blé meunier, orge fourragère, blé dur, maïs sur les places françaises ; orge de brasserie
-- (moyenne de l'Union). Identifiant stocké : « ec:<pays>:<produit>:<place> ».
alter table public.price_series drop constraint if exists price_series_idbank_check;
alter table public.price_series add constraint price_series_idbank_check
  check (idbank ~ '^(\d{9}|destatis:GP19-\d{9,10}|ec:[A-Z]{2}:[a-z0-9-]+:[a-z0-9-]+)$');
