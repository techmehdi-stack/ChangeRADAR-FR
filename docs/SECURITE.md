# Sécurité de ChangeRadar

Aucun site n'est invulnérable : l'objectif est de rendre les attaques courantes inopérantes, de limiter
les dégâts si l'une réussit, et de pouvoir le détecter. Ce document décrit ce qui est en place et ce qu'il
reste à faire **avant la mise en production**.

## Protections en place dans le code

| Menace | Protection | Où |
|---|---|---|
| Accès aux données d'une autre entreprise | RLS sur toutes les tables + privilèges par colonne, testés | `supabase/migrations`, `tests/rls.test.ts` |
| Vol de session par script injecté (XSS) | CSP avec nonce par requête (`strict-dynamic`, pas de `unsafe-inline` pour les scripts) ; cookies de session `httpOnly` | `src/middleware.ts`, `src/lib/security/csp.ts`, `cookies.ts` |
| Clickjacking | `frame-ancestors 'none'` + `X-Frame-Options: DENY` | `next.config.ts` |
| CSRF | Server Actions Next.js (vérification d'origine) + cookies `SameSite=Lax` + `form-action 'self'` | natif + `cookies.ts` |
| Force brute / bourrage d'identifiants | Limites par IP et par e-mail (connexion, inscription, réinitialisation) partagées en base ; limites Supabase Auth | `src/lib/security/rate-limit.ts`, `config.toml` |
| Mots de passe faibles | 12 caractères, minuscule + majuscule + chiffre, mots courants refusés (application **et** Supabase) | `src/lib/security/password.ts` |
| Énumération des comptes | Messages identiques que le compte existe ou non | `src/app/actions/auth.ts` |
| Redirection vers un site d'hameçonnage | Seuls les chemins internes sont acceptés (`//`, `/\`, URL absolues refusés) | `src/lib/security/redirect.ts` |
| Détournement des liens e-mail (en-tête Host falsifié) | Liens construits uniquement à partir de `APP_URL` | `auth.ts` |
| SSRF via la collecte | IP privées refusées à la connexion (anti DNS rebinding), redirections revalidées, ports 80/443, taille et durée limitées | `src/lib/collect/safe-fetch.ts` |
| Fuite de clés | Clé service, IA et e-mail uniquement côté serveur (`server-only`) ; `.env.local` exclu de Git | `src/lib/supabase/admin.ts` |
| Session volée ou appareil perdu | « Se déconnecter de tous les appareils » ; changement de mot de passe = fermeture des autres sessions ; rotation des jetons de rafraîchissement avec détection de réutilisation | `auth.ts`, `config.toml` |
| Actions malveillantes d'un compte compromis | Journal d'audit non modifiable (connexions, droits, suppressions, IP) visible des administrateurs | `audit_log`, page Journal |
| Dépendances vulnérables | `npm audit` : 0 vulnérabilité au 30/10/2026 (zod 4.6.7, vitest 5, postcss forcé en 8.5.32) | `package.json` |
| Abus des API publiques / coûts | Limites sur collectes, recherches et tests de sources | `rate-limit.ts` |
| Requêtes géantes | Formulaires limités à 6 Mo (imports de 5 Mo au plus) ; documents collectés limités à 2 Mo | `next.config.ts`, `safe-fetch.ts` |
| Cache d'intermédiaires | Pages authentifiées en `Cache-Control: private, no-store` | `middleware.ts` |
| Erreur de configuration de la base | `security_report()` : tables sans RLS, droits d'écriture anonymes, fonctions exposées ; doit être vide (vérifié par les tests) | migration `finalisation`, `tests/rls.test.ts` |
| Secret lu dans du code envoyé au navigateur | Analyse statique dans les tests : variables non publiques interdites dans les composants client, modules lisant une clé marqués `server-only` | `tests/security-final.test.ts` |
| Appel non autorisé des tâches planifiées | `CRON_SECRET` de 24 caractères minimum, comparaison en temps constant, tâches limitées à une liste fermée | `src/lib/security/cron-auth.ts`, `/api/tasks/[task]` |
| Injection de consignes dans l'assistant IA | Contenus externes traités comme données ; aucun outil d'écriture ; références vérifiées ; actions soumises à validation | `src/lib/assistant` |
| Conservation excessive de données | Purge nocturne selon des durées définies ; export et suppression de l'organisation par un administrateur | `purge_expired_data`, Paramètres |

## À faire avant la mise en production (par vous)

1. **Supabase (projet hébergé, région UE)**
   - Activer la **confirmation d'e-mail** (`enable_confirmations = true`).
   - Reporter la politique de mot de passe (12 caractères, minuscule/majuscule/chiffre) dans *Authentication → Policies*.
   - Activer la **protection contre les mots de passe divulgués** (HaveIBeenPwned, offre payante Supabase).
   - Restreindre les **URL de redirection** à votre domaine exact.
   - Activer les **sauvegardes** et, si possible, la restauration à un instant donné (PITR).
   - Activer la **double authentification (MFA)** sur votre propre compte Supabase et GitHub/Vercel.
2. **Hébergement (Vercel ou autre)**
   - Domaine en HTTPS uniquement (l'en-tête HSTS est envoyé automatiquement en production).
   - Activer le **pare-feu applicatif** (Vercel Firewall / Cloudflare) avec protection anti-bot sur `/connexion` et `/inscription`.
   - Vérifier que l'en-tête `x-forwarded-for` est bien fourni par la plateforme (utilisé pour les limites par IP).
3. **Secrets**
   - Générer de nouvelles clés en production (ne jamais réutiliser les clés locales) ; `CRON_SECRET` aléatoire de 32 octets ou plus.
   - Stocker les secrets uniquement dans les variables d'environnement de l'hébergeur ; les renouveler en cas de départ d'un collaborateur.
4. **Surveillance**
   - Brancher un outil d'erreurs (Sentry…) et une alerte en cas de pics d'échecs de connexion (`auth.login_failed` dans `audit_log`).
   - Activer Dependabot / `npm audit` en intégration continue.
5. **Organisation**
   - Mettre Git en place, protéger la branche principale, relire chaque modification.
   - Faire réaliser un **test d'intrusion** par un prestataire avant d'ouvrir à de vrais clients.
   - Préparer la conformité RGPD : registre des traitements, politique de confidentialité, procédure en cas de fuite (notification CNIL sous 72 h).

## Reste à développer (recommandé)

- **Double authentification (TOTP) dans l'application**, au moins obligatoire pour les administrateurs :
  Supabase est déjà configuré pour l'accepter (`[auth.mfa.totp]`), il manque les écrans d'enrôlement et de vérification.
- **Migration vers Next.js 16** : l'audit signalait une faille de postcss embarqué dans Next 15 ; elle est corrigée ici
  par un forçage de version (`overrides`), mais la mise à jour majeure reste la solution durable.
- Fait (lot 8) : export et suppression des données d'une organisation, durées de conservation des journaux.
  Reste à décider : conservation des versions de documents au-delà de la durée de vie de l'organisation (aujourd'hui
  conservées tant que l'organisation existe). Procédure de déploiement sécurisé : [DEPLOIEMENT.md](DEPLOIEMENT.md).
