# Déploiement de ChangeRadar

Cible recommandée par le cahier des charges : **Vercel** (application), **Supabase** (base, authentification, fichiers),
**n8n** (facultatif, planification). Chaque service est potentiellement payant : vérifiez les offres avant de créer les
comptes. Aucune de ces étapes n'a été exécutée à votre place.

## 1. Pré-requis

- Un nom de domaine (ex. `app.votre-domaine.fr`) et l'accès à sa zone DNS.
- Les comptes : Supabase, Vercel, Resend (e-mails) ; facultatifs : Anthropic (IA), PISTE (Légifrance), n8n.
- Node.js 20 LTS ou plus récent et la CLI Supabase (`npx supabase`) sur le poste qui déploie.
- La double authentification activée sur chacun de ces comptes.

## 2. Base de données (Supabase)

1. Créez un projet **dans une région UE** (Francfort ou Paris), avec un mot de passe de base long et aléatoire.
2. Liez et appliquez le schéma : l'ordre des migrations est garanti.
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-du-projet>
   npx supabase db push
   ```
   Les migrations créent les tables, les politiques RLS, les fonctions, le compartiment privé `imports` et les données
   de référence indispensables (formules, catalogue de sources). Aucune donnée de démonstration n'est créée.
3. **Authentication → URL Configuration** : *Site URL* = `https://app.votre-domaine.fr` ; *Redirect URLs* =
   `https://app.votre-domaine.fr/auth/callback` (rien d'autre).
4. **Authentication → Providers → Email** : activez *Confirm email*. **Policies** : longueur minimale 12, minuscule,
   majuscule et chiffre (identique à l'application) ; activez la protection contre les mots de passe divulgués si
   votre offre le permet.
5. **Authentication → SMTP** : branchez Resend (ou un autre SMTP) pour les e-mails d'inscription et de réinitialisation.
6. **Database → Backups** : vérifiez les sauvegardes quotidiennes ; activez la restauration à un instant donné (PITR)
   pour un usage client. Testez une restauration au moins une fois (voir §7).
7. **Project Settings → Data API → Max rows : 20000** (1 000 par défaut). Sans ce réglage, le reporting, le tableau de
   bord et les recalculs sont tronqués sans erreur dès qu'une organisation dépasse 1 000 analyses (≈ 1 mois avec Légifrance).
8. Contrôle de sécurité, à faire dans *SQL Editor* : `select public.security_report();` doit renvoyer trois listes vides.

## 3. Application (Vercel)

1. Importez le dépôt Git dans Vercel (framework détecté : Next.js). Commande de build : `npm run build`.
2. Renseignez les variables d'environnement (**Production** et **Preview** séparées, jamais les clés locales) :

| Variable | Obligatoire | Valeur |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | oui | URL du projet Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | oui | clé `anon` (publique, protégée par la RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | oui | clé `service_role` : **serveur uniquement**, ne jamais la préfixer par `NEXT_PUBLIC_` |
| `APP_URL` | oui | `https://app.votre-domaine.fr` (liens des e-mails) |
| `CRON_SECRET` | oui | 32 octets aléatoires ou plus, par exemple `openssl rand -base64 48` (24 caractères minimum, sinon tout appel est refusé) |
| `RESEND_API_KEY`, `EMAIL_FROM` | recommandé | sans clé, les e-mails ne partent pas (écrits dans les journaux) |
| `DEMO_NOTIFY_EMAIL` | non | reçoit les demandes de démonstration du site public |
| `ANTHROPIC_API_KEY` | non | active la classification IA et l'assistant ; sans clé, l'assistant est affiché « non connecté » |
| `ANTHROPIC_MODEL`, `ANTHROPIC_ASSISTANT_MODEL` | non | modèles (défauts : `claude-sonnet-5-5` pour la classification, `claude-opus-5-5` pour l'assistant) |
| `PISTE_CLIENT_ID`, `PISTE_CLIENT_SECRET`, `PISTE_OAUTH_URL`, `PISTE_API_URL` | non | connecteur Légifrance ; sans ces valeurs, la source est affichée « non connectée » |
| `NEWSAPI_AI_KEY` | non | actualité sous licence commerciale (NewsAPI.ai, abonnement payant en production) : matières, géopolitique, entreprises suivies ; sans elle, presse GDELT (gratuite, très limitée) |
| `NEWSDATA_API_KEY` | non | autre fournisseur d'actualité (NewsData.io), utilisé si `NEWSAPI_AI_KEY` est vide ; offre payante obligatoire pour un usage commercial |
| `EPO_OPS_KEY`, `EPO_OPS_SECRET` | non | brevets récents sur les matières (Office européen des brevets, compte gratuit jusqu'à 4 Go par semaine) ; tâche `brevets` une fois par semaine ; sans eux, pas de bloc « Innovation » |
| `DESTATIS_TOKEN` | non | jeton d'API GENESIS-Online (compte gratuit Destatis) pour les prix des polymères (PE, PP, PS/ABS, PET, PC, PA…) ; sans lui, seules les séries INSEE sont collectées |

3. Domaine : ajoutez `app.votre-domaine.fr` dans Vercel, HTTPS uniquement. L'en-tête HSTS est envoyé automatiquement en
   production (`next.config.ts`).
4. Activez le pare-feu (Vercel Firewall ou Cloudflare) avec une protection anti-robots sur `/connexion`, `/inscription`
   et `/demande-demo`.
5. Expéditeur des e-mails : vérifiez le domaine dans Resend (enregistrements SPF, DKIM et DMARC).

## 4. Planification des tâches

Chaque tâche est appelée séparément (`POST /api/tasks/{tâche}`) : constaté le 01/11/2026, la collecte « radar » seule
prend environ 3 minutes, et l'appel groupé `/api/cron/check` dépasse la durée maximale d'une fonction Vercel. La
planification Vercel (`vercel.json`) est donc vide. Deux options (toutes les tâches sont idempotentes) :

- **GitHub Actions** (par défaut, gratuit) : [`.github/workflows/taches.yml`](../.github/workflows/taches.yml). Créez
  les secrets `CHANGERADAR_URL` (adresse du site, sans barre finale) et `CRON_SECRET` (même valeur que dans Vercel) dans
  *Settings → Secrets and variables → Actions* du dépôt. Lancement manuel possible (*Actions → Tâches planifiées → Run
  workflow*). Un échec est signalé par e-mail par GitHub.
- **n8n** : importez les workflows du dossier [`n8n/`](../n8n/README.md) et désactivez alors le workflow GitHub.

Vérification manuelle :
```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://app.votre-domaine.fr/api/tasks/maintenance
```

## 5. Premier démarrage

1. Créez le premier compte (il devient administrateur de son organisation), complétez l'onboarding.
2. **Radar → État des sources** : lancez une collecte EUR-Lex et vérifiez qu'elle se termine « à jour ».
3. **Intelligence interne → Importer** : fournisseurs, articles, stocks, achats, sites.
4. **Radar → Recalculer mes analyses** ; contrôlez le tableau de bord et le reporting.
5. Préproduction uniquement, jamais en production : jeu de démonstration avec
   `DEMO_ALLOW_REMOTE=1 DEMO_PASSWORD=<12 caractères ou plus> npm run seed:demo`. L'organisation de démonstration est
   signalée par un bandeau sur toutes les pages.

## 6. Essai gratuit et activation des abonnements

- Toute nouvelle organisation démarre un **essai gratuit de 30 jours**, toutes fonctions ouvertes, sans carte bancaire.
  Un bandeau affiche les jours restants ; les administrateurs reçoivent un rappel (notification et e-mail) à J-7 et J-1.
- À l'échéance, la maintenance nocturne passe l'organisation en `expire` : les écrans redirigent vers **Abonnement**,
  la collecte et les e-mails s'arrêtent, les données sont conservées (export et suppression restent possibles).
- Une demande d'activation est enregistrée dans `subscription_requests` et envoyée par e-mail à `DEMO_NOTIFY_EMAIL`.
- **Activation** (pas encore d'écran d'administration ni de paiement en ligne), dans *SQL Editor* :
  ```sql
  update organizations set subscription_status = 'actif', trial_ends_at = null, plan = 'equipe' where id = '<id>';
  update subscription_requests set status = 'traitee' where organization_id = '<id>';
  ```
  Prolonger un essai : `update organizations set subscription_status = 'essai', trial_ends_at = now() + interval '15 days' where id = '<id>';`

## 7. Mises à jour

```bash
npm ci && npm test && npm run typecheck   # en local ou en intégration continue
npx supabase db push                      # nouvelles migrations, avant le déploiement du code
git push                                  # Vercel déploie
```
Après une évolution du moteur de score (`ENGINE_VERSION`), la tâche de maintenance nocturne recalcule automatiquement
les analyses produites par l'ancienne version.

## 8. Sauvegarde, restauration, réversibilité

- **Sauvegardes** : celles de Supabase (quotidiennes, PITR selon l'offre). Pour une copie indépendante :
  `pg_dump "$DATABASE_URL" --format=custom --file=changeradar-$(date +%F).dump`, à conserver chiffrée hors de Supabase.
- **Restauration (test)** : `pg_restore --clean --no-owner --dbname "$DATABASE_URL_TEST" changeradar-AAAA-MM-JJ.dump`
  sur un projet de test, puis `select public.security_report();`.
- **Export par le client** : *Paramètres → Données de l'organisation → Télécharger l'export (JSON)* (administrateurs).
- **Suppression par le client** : même écran ; nom de l'organisation à saisir, suppression définitive des données,
  des fichiers et des comptes des membres.
- **Durées de conservation** (purge nocturne, `purge_expired_data`) : notifications lues 90 jours (non lues 12 mois),
  conversations de l'assistant 12 mois sans activité, journal d'audit et journaux d'envoi 12 mois, exécutions de collecte
  6 mois, demandes de démonstration 3 ans. Les données métier sont conservées tant que l'organisation existe.

## 9. Liste de contrôle avant ouverture à des clients

- [ ] `npm test` et `npm run typecheck` au vert ; `npm audit --omit=dev` sans vulnérabilité.
- [ ] `select public.security_report();` renvoie trois listes vides.
- [ ] Confirmation d'e-mail active, URL de redirection limitée au domaine, politique de mot de passe reportée.
- [ ] Clés de production distinctes des clés locales ; `CRON_SECRET` de 32 octets ou plus.
- [ ] Sauvegardes vérifiées et restauration testée.
- [ ] Domaine d'envoi d'e-mails vérifié (SPF, DKIM, DMARC).
- [ ] Pare-feu applicatif actif ; outil de suivi des erreurs branché (Sentry ou équivalent).
- [ ] **Informations légales complétées** dans `src/lib/legal.ts` (raison sociale, SIREN, siège, directeur de la publication, contacts, adresses des hébergeurs, tribunal) : plus aucune mention « à compléter » sur /mentions-legales, /confidentialite et /cgv.
- [ ] **Relecture par un juriste** des mentions légales, de la politique de confidentialité et des CGV (modèles rédigés le 31/10/2026).
- [ ] Registre des traitements (RGPD) et contrat de sous-traitance avec
      Supabase, Vercel, Resend et Anthropic (le texte des questions posées à l'assistant est transmis à Anthropic).
- [ ] Test d'intrusion réalisé par un prestataire.
- [ ] Aucune organisation de démonstration (`select name from organizations where is_demo;`) en production.
