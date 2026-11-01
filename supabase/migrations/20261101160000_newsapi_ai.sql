-- Actualité sous licence commerciale : NewsAPI.ai (Event Registry). Titres et liens uniquement.
-- material_id spéciaux : '_general' (communiqués officiels), '_geo' (géopolitique et commerce), '_company'
-- (articles citant une entreprise suivie, rapprochés par l'onglet « Concurrents et clients »).
alter table public.press_articles drop constraint if exists press_articles_source_check;
alter table public.press_articles add constraint press_articles_source_check check (source in ('gdelt', 'commission_ue', 'eia', 'newsapi_ai'));
