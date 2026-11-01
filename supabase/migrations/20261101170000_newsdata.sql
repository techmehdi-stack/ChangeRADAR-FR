-- Actualité : NewsData.io, autre fournisseur possible (offre gratuite réservée aux tests et projets personnels ;
-- offre payante pour un usage commercial). Titres et liens uniquement ; mention « NewsData.io » obligatoire.
alter table public.press_articles drop constraint if exists press_articles_source_check;
alter table public.press_articles add constraint press_articles_source_check check (source in ('gdelt', 'commission_ue', 'eia', 'newsapi_ai', 'newsdata'));
