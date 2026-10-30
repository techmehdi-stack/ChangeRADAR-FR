# API de ChangeRadar

L'interface utilise des **Server Actions** Next.js (formulaires) et quelques **routes HTTP**. Il n'y a pas d'API publique
destinée à des tiers : chaque point d'entrée vérifie l'identité, l'organisation et le rôle, et toutes les lectures
passent par la RLS de Supabase.

## Routes HTTP

| Méthode et chemin | Authentification | Rôle | Réponse |
|---|---|---|---|
| `GET /api/cron/check` | `Authorization: Bearer $CRON_SECRET` | planificateur (Vercel Cron) | JSON : résultat de chaque tâche, 500 si l'une échoue |
| `POST` ou `GET /api/tasks/{tâche}` | `Authorization: Bearer $CRON_SECRET` | n8n ou tout planificateur | JSON `{ task, ok, duration_ms, result }` ; 401, 404 (tâche inconnue), 500 (échec) |
| `GET /auth/callback?code=…&suite=/chemin` | lien reçu par e-mail | — | redirection interne uniquement (`safeRedirectPath`) |
| `GET /donnees/export?type=…&format=xlsx\|csv` | session | membre | tableau filtré (fournisseurs, articles, stocks, achats, sites, imports), formules neutralisées |
| `GET /donnees/export?type=…&modele=1` | session | membre | modèle d'import vierge (.xlsx) |
| `GET /reporting/export?periode=semaine\|mois&date=AAAA-MM-JJ&format=pdf\|xlsx` | session | membre | rapport périodique ; export journalisé |
| `GET /parametres/export-donnees` | session | administrateur | export JSON de toutes les données de l'organisation ; journalisé |

Tâches disponibles pour `/api/tasks/{tâche}` (toutes idempotentes) :

| Tâche | Effet |
|---|---|
| `radar` | collecte des sources externes arrivées à échéance (EUR-Lex ; Légifrance si connecté), classification, analyse d'impact pour chaque organisation |
| `sources` | vérification des sources suivies (versions, détection de changements, alertes, e-mails) |
| `fournisseurs` | santé financière des fournisseurs suivis (Sirene, BODACC), signaux et e-mails |
| `retards` | notifications et e-mail récapitulatif des actions en retard (une fois par action et par échéance) |
| `maintenance` | purge des compteurs anti-abus et des données expirées ; recalcul des analyses d'une ancienne version du moteur |

Limites de débit (par utilisateur ou par IP, partagées en base) : exports 120/h, collecte manuelle 30/h, assistant 30
questions/h, connexion 10 par quart d'heure et par IP, entre autres. Voir `src/lib/security/rate-limit.ts`.

## Server Actions

Toutes refusent un utilisateur non connecté, valident leurs entrées (zod), et les écritures sensibles sont journalisées
(`audit_log`). « Admin » : réservé aux administrateurs de l'organisation.

| Fichier | Actions |
|---|---|
| `auth.ts` | `signIn`, `signUp`, `signOut`, `signOutEverywhere`, `requestPasswordReset`, `updatePassword` |
| `onboarding.ts` | `completeOnboarding` |
| `settings.ts` | `updateProfile`, `updateOrganization`, `addSite`, `deleteSite`, `inviteMember`, `setRole` (toutes admin sauf `updateProfile`) |
| `organization-data.ts` | `deleteOrganization` (admin, confirmation par le nom exact) |
| `data.ts` | `uploadImport`, `checkImport`, `validateImport`, `cancelImport` (import Excel/CSV en 3 temps) |
| `map.ts` | `importMap`, `importExample`, `addNode`, `updateNode`, `deleteNode`, `addLink`, `deleteLink` |
| `radar.ts` | `collectNow` (admin), `recomputeAnalyses` (admin), `validateAnalysis` (validation humaine) |
| `action-center.ts` | `createAction`, `createFromRecommendation`, `updateActionPlan`, `quickUpdateAction`, `addActionComment`, `deleteActionPlan`, `markNotificationsRead` |
| `impact.ts` | `regenerateImpact`, `updateAssessment` |
| `alerts.ts` | `setAlertStatus`, `addComment` |
| `sources.ts` | `createSource`, `addFromTemplate`, `updateSource`, `setSourceActive`, `deleteSource`, `testSource`, `checkNow` |
| `suppliers.ts` | `addSupplier`, `startMonitoring`, `checkSupplierNow`, `updateSupplier`, `removeSupplier`, `setSupplierEventStatus` |
| `assistant.ts` | `askQuestion`, `deleteConversation` |
| `demo.ts` | `requestDemo` (public, limité par IP, consentement obligatoire) |

## Fonctions SQL appelables

| Fonction | Appelant | Rôle |
|---|---|---|
| `create_organization(...)` | utilisateur connecté sans organisation | crée l'organisation et le profil administrateur |
| `hit_rate_limit`, `purge_rate_limits` | serveur (clé service) | limites de débit |
| `purge_expired_data()` | serveur (clé service) | durées de conservation |
| `security_report()` | serveur (clé service), tests | tables sans RLS, écritures anonymes, fonctions exposées : doit être vide |

Le schéma complet et les politiques RLS sont dans `supabase/migrations/` (une migration par lot).
