# ChangeRadar V1.0

SaaS B2B d'intelligence réglementaire et supply chain pour PME et ETI industrielles. L'outil détecte les changements
externes (textes officiels, mesures commerciales, signaux fournisseurs), les croise avec les données internes
(fournisseurs, articles, stocks, achats, sites) et produit des analyses explicables, des actions suivies et des rapports.

> Synthèses informatives, à vérifier dans les textes officiels. ChangeRadar ne constitue pas un conseil juridique.

**Documentation** :
- [Fonctions opérationnelles et éléments à connecter](docs/FONCTIONNALITES.md)
- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API.md)
- [Déploiement](docs/DEPLOIEMENT.md)
- [Sécurité](docs/SECURITE.md)
- [Workflows n8n](n8n/README.md)
- [Suivi du cahier des charges](docs/ECARTS_CDC_V1.md)

## Prérequis

- Node.js 20 LTS ou plus récent.
- Docker Desktop, pour Supabase en local.

## Démarrage en local

```bash
npm install
npx supabase start          # Postgres, Auth, Storage, Studio et boîte mail locale
npx supabase db reset       # applique toutes les migrations (schéma, RLS, données de référence)
cp .env.example .env.local  # puis collez les clés « anon » et « service_role » affichées par `supabase start`
npm run seed:demo           # optionnel : organisation de démonstration fictive (voir ci-dessous)
npm run dev
```

Ouvrez http://localhost:3000. Si ce port est occupé, utilisez `npx next dev -p 3100` avec `APP_URL=http://localhost:3100`.
Les e-mails d'authentification arrivent dans la boîte locale http://localhost:54324. Les autres e-mails s'affichent
dans la console tant que `RESEND_API_KEY` est vide.

## Démonstration commerciale

`npm run seed:demo` crée le compte `demo@changeradar.test` et l'organisation « Équipements Rhône Démo (fictive) ».
Fournisseurs, articles, stocks, 12 mois d'achats et actions y sont **fictifs** ; un bandeau le rappelle sur chaque page.
Les événements du Radar sont **réels** (EUR-Lex) : les catégories d'achat fictives croisent des mesures antidumping
publiées en octobre 2026 (silicium, PVC, éthers de cellulose, câbles en acier, PET filé-lié).

1. Radar → État des sources → collecte EUR-Lex (si la base est vide).
2. Radar → **Recalculer mes analyses** : 5 publications ressortent « critiques », avec une correspondance forte et une
   justification.
3. Ouvrez l'une d'elles : calcul du score, éléments concernés, recommandations → **Créer l'action**.
4. Centre d'actions, Reporting (PDF/Excel), Intelligence interne, Assistant IA (si une clé est configurée).

Relancer `npm run seed:demo` remet la démonstration dans son état initial.

## Tests

```bash
npm test          # unitaires + intégration RLS (si Supabase local tourne et que .env.local est rempli)
npm run typecheck
```

Principaux fichiers : `rls.test.ts` (isolation entre organisations, contrôle de sécurité en base),
`security*.test.ts` (SSRF, secrets, planificateur), `scoring.test.ts`, `radar.test.ts`, `internal.test.ts`,
`actions.test.ts`, `assistant.test.ts` et `reporting.test.ts`.

## Planification

- GitHub Actions (`.github/workflows/taches.yml`) : chaque tâche appelée séparément (`POST /api/tasks/{tâche}`) ; l'appel groupé `/api/cron/check` reste disponible mais dépasse la durée maximale de Vercel.
- n8n : tâches séparées `POST /api/tasks/{radar|sources|fournisseurs|retards|maintenance}`.

Dans les deux cas, l'en-tête `Authorization: Bearer $CRON_SECRET` est obligatoire. Voir [n8n/README.md](n8n/README.md).

## Variables d'environnement

Voir `.env.example` et le tableau de [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md). Seules `NEXT_PUBLIC_SUPABASE_URL`
et `NEXT_PUBLIC_SUPABASE_ANON_KEY` sont exposées au navigateur.
