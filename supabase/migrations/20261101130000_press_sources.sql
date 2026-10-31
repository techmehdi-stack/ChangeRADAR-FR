-- Onglet « Presse » : sources dont la réutilisation est AUTORISÉE (vérifié le 01/11/2026).
-- Retrait de Recyclage Récupération : ses mentions légales interdisent toute reproduction sans autorisation écrite.
-- Ajouts : communiqués de la Commission européenne (CC BY 4.0) et « Today in Energy » de l'agence américaine de
-- l'énergie (EIA, domaine public). material_id = '_general' : élément affiché dans l'onglet sans matière précise.
delete from public.press_articles where source = 'recyclage_recuperation';
alter table public.press_articles drop constraint if exists press_articles_source_check;
alter table public.press_articles add constraint press_articles_source_check check (source in ('gdelt', 'commission_ue', 'eia'));
