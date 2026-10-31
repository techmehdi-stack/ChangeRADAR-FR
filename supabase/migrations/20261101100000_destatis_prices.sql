-- Prix des matières : séries de l'office statistique allemand (Destatis, GENESIS-Online, cube 61241BM007 :
-- indice des prix de production, sélection de produits à 9 chiffres, mensuel, base 100 en 2021).
-- Licence : Datenlizenz Deutschland – Namensnennung 2.0 (« © Statistisches Bundesamt (Destatis) »).
-- Identifiant stocké : « destatis:GP19-<code produit> » à côté des identifiants INSEE (9 chiffres).
alter table public.price_series drop constraint if exists price_series_idbank_check;
alter table public.price_series add constraint price_series_idbank_check
  check (idbank ~ '^(\d{9}|destatis:GP19-\d{9,10})$');
