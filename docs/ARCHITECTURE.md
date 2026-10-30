# Architecture

```
Sources externes (EUR-Lex, Légifrance*) ─► connecteurs ─┐
Sources suivies (pages web, document démo) ─► collecte ─┤        * si identifiants PISTE
Sirene / BODACC (fournisseurs) ───────────────────────┤
                                                        ▼
        Planificateur : Vercel Cron (/api/cron/check) ou n8n (/api/tasks/*)
                                                        ▼
   normalisation, déduplication, versions ─► classification (règles ; IA si clé) ─► PostgreSQL (Supabase)
                                                        ▼
      rapprochement avec les données internes ─► score déterministe ─► recommandations
                                                        ▼
   Next.js (App Router) : tableau de bord, Radar, intelligence interne, assistant, actions, reporting, paramètres
        client Supabase « utilisateur » (RLS) pour tout ce que voit l'utilisateur
        client « service » (serveur seul, server-only) pour la collecte, les calculs et l'écriture des résultats
```

## Principes

- **Multi-organisation** : chaque donnée métier porte `organization_id` ; RLS sur toutes les tables, privilèges par
  colonne. Les résultats calculés (analyses, scores, réponses de l'assistant, historiques) sont écrits par le serveur :
  un client ne peut pas les fabriquer.
- **Aucune invention** : un événement vient toujours d'une source réelle ; une donnée absente est signalée ; une
  correspondance incertaine n'est jamais présentée comme confirmée.
- **Connecteurs indépendants du moteur d'analyse** (`src/lib/radar/connectors`), tâches planifiées idempotentes
  (`src/lib/pipeline/tasks.ts`).

## Modules (`src/lib`)

| Dossier | Rôle |
|---|---|
| `radar/` | événements externes : connecteurs EUR-Lex (SPARQL CELLAR, sans clé) et Légifrance (PISTE OAuth), classification `classify.ts` (règles + IA validée par schéma), stockage et versions |
| `internal/` | imports Excel/CSV typés : schéma des champs, lecture, mapping, validation, application, export |
| `scoring/` | rapprochement et score (`engine.ts`, pur et testé), persistance (`store.ts`). Version du moteur : `ENGINE_VERSION` |
| `impact/` | cartographie des dépendances, fiche d'impact des alertes, libellés des actions |
| `actions/` | notifications des actions en retard |
| `assistant/` | outils de lecture contrôlés, registre des références, vérification de la réponse, boucle avec Claude |
| `reporting/` | périodes, calcul du rapport, exports PDF (pdfkit) et Excel (exceljs) |
| `suppliers/` | vigilance fournisseurs (Recherche d'entreprises, BODACC) |
| `pipeline/`, `connectors/`, `collect/`, `core/` | sources suivies : collecte sécurisée (anti-SSRF), normalisation, empreintes, différences, alertes |
| `security/` | CSP, cookies, limites de débit, journal d'audit, redirections sûres, mots de passe, authentification du planificateur |

## Score d'exposition (CDC §5)

`score = gravité × 0,25 + exposition × 0,30 + urgence × 0,20 + impact opérationnel × 0,15 + confiance × 0,10`,
puis plafonné selon la meilleure correspondance : 49 (« Modéré ») si elle n'est que **potentielle**, 24 (« Faible ») si
elle n'est **pas établie**. Le détail de chaque critère, les données utilisées, les incertitudes et le plafond éventuel
sont enregistrés avec l'analyse (`impact_analyses.calculation`). Sans aucune donnée interne, l'analyse est
« insuffisante » : aucun score n'est produit.

## Assistant IA (CDC 6.5)

Le modèle n'accède jamais directement à la base : il appelle 9 outils de lecture seule, exécutés avec la session de
l'utilisateur (RLS). Chaque objet lu reçoit une référence courte (E1, F2…). La réponse finale, au format JSON imposé,
est validée et ses références sont confrontées aux objets réellement lus. Les actions proposées ne sont créées que
sur validation humaine.

## Modèle de données

Une migration par lot dans `supabase/migrations/` :

| Migration | Contenu |
|---|---|
| `init` | formules, organisations, profils, invitations, sources, versions, exécutions, alertes |
| `suppliers` | fournisseurs et signaux |
| `security` | limites de débit, journal d'audit |
| `impact` | cartographie |
| `foundations_v1` | organisation enrichie, sites industriels, demandes de démonstration |
| `internal_data` | articles, stocks, achats, imports (et compartiment privé `imports`) |
| `radar` | événements externes et versions |
| `scoring` | analyses, entités rapprochées, recommandations |
| `action_center` | actions, commentaires, historique, notifications |
| `assistant` | conversations et messages |
| `finalisation` | indicateur de démonstration, durées de conservation, contrôle de sécurité |
| `reference_data` | formules et catalogue de sources |

## Limites connues

- PDF des sources suivies non pris en charge (texte HTML uniquement).
- Collecte séquentielle : adaptée à un pilote, pas à des milliers de sources.
- Si le serveur s'arrête entre l'écriture d'une version et la création de l'alerte, l'alerte est perdue (à traiter par
  une transaction SQL).
- Voir aussi [FONCTIONNALITES.md](FONCTIONNALITES.md) (éléments restant à connecter).
