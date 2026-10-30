# ChangeRadar V1.0 — fonctions opérationnelles et éléments restant à connecter

Livrable demandé par le cahier des charges : ce qui fonctionne réellement, et ce qui ne fonctionne pas encore. Rien
n'est présenté comme connecté s'il ne l'est pas : l'application affiche « non connecté » le cas échéant.
État au 30/10/2026, sur un environnement local (Supabase + Next.js), 196 tests automatisés au vert.

## Fonctions opérationnelles (vérifiées dans l'application)

| Module (CDC) | Fonctionne | Vérifié avec |
|---|---|---|
| Comptes et organisations | inscription, connexion, mot de passe oublié, onboarding en 6 étapes, rôles administrateur/membre, invitations, sites industriels | parcours navigateur, tests RLS |
| 1. Radar externe | collecte **EUR-Lex** réelle (base CELLAR publique) et **Légifrance** réelle (API PISTE de production, Journal officiel : lois, ordonnances, décrets, arrêtés, avis ; mesures individuelles écartées), classification (règles ; IA si clé), déduplication, historique des versions, détection des modifications, filtres et recherche | 221 publications EUR-Lex et 1 094 textes du JO collectés (30 jours) le 30/10/2026 |
| 2. Intelligence interne | import Excel/CSV de fournisseurs, articles, stocks, achats, sites : détection et mapping des colonnes, contrôle des types, doublons, prévisualisation, validation, historique, rapport d'erreurs ; tables avec tri, filtres, pagination, export | comptes de test, tests unitaires |
| 3. Analyse d'impact | rapprochement explicable (exacte / forte / potentielle / non établie), score sur 100 selon la formule du CDC, **plafond** si le lien n'est pas établi, recommandations justifiées, validation humaine | données de démonstration croisées avec de vraies publications |
| Cartographie et fiche d'impact | jumeau numérique des dépendances, fiche d'impact des alertes de sources suivies | tests |
| Vigilance fournisseurs | santé légale et financière des fournisseurs français (API Recherche d'entreprises, BODACC) | LISI AUTOMOTIVE (compte de test) |
| 4. Assistant IA | chat, historique, questions suggérées, 9 lectures contrôlées, références vérifiées, actions proposées soumises à validation | tests avec modèle simulé ; **non essayé avec le vrai modèle** (pas de clé) |
| 5. Centre d'actions | statuts du CDC, priorité, responsable, échéance, commentaires, historique automatique, notifications d'attribution et de retard | parcours navigateur, tâche `retards` |
| 6. Reporting | synthèses hebdomadaires et mensuelles, évolution des risques, fournisseurs exposés, exports PDF et Excel | compte de test, fichiers générés |
| Tableau de bord | indicateurs calculés sur la base réelle, « Premiers pas » | parcours navigateur |
| Sécurité | RLS sur toutes les tables, contrôle automatique (`security_report`), CSP avec nonce, limites de débit, journal d'audit, SSRF, mots de passe robustes | `tests/rls.test.ts`, `tests/security*.test.ts` |
| Données (RGPD) | durées de conservation et purge nocturne, export JSON complet, suppression définitive de l'organisation | tests, tâche `maintenance` |
| Planification | `/api/cron/check` (Vercel), `/api/tasks/*` (n8n), 4 workflows n8n fournis | appels réels en local ; workflows validés par les tests |
| Démonstration | jeu fictif complet (8 fournisseurs, 8 articles, 96 achats, 3 actions), bandeau « démonstration » sur toutes les pages | `npm run seed:demo` |

## Éléments restant à connecter (actions de votre part)

| Élément | Ce qu'il faut | Effet tant que ce n'est pas fait |
|---|---|---|
| **Légifrance en production** | reporter `PISTE_CLIENT_ID` / `PISTE_CLIENT_SECRET` dans l'hébergeur ; supprimer dans PISTE l'ancien identifiant OAuth `a9315f00…` et les clés API inutilisées ; idéalement, générer un identifiant dédié à la production saisi directement chez l'hébergeur (les deux secrets locaux ont transité par une conversation) | connecté et vérifié en local depuis le 30/10/2026 (identifiant `295b3d26…` depuis le 31/10) |
| **IA** (Anthropic) | `ANTHROPIC_API_KEY` | classification par règles seulement ; assistant affiché « non connecté » |
| **E-mails** (Resend) | `RESEND_API_KEY` + domaine vérifié | e-mails écrits dans les journaux du serveur, non envoyés |
| **Hébergement** | projets Supabase (UE) et Vercel, domaine | application uniquement locale |
| **n8n** | instance n8n, import des workflows | planification par Vercel Cron (1 appel par jour) |
| **Sauvegardes** | offre Supabase avec PITR, test de restauration | — |

## Non réalisé ou partiel (décisions et limites connues)

- **Double authentification** : écartée « pour l'instant » à votre demande. Supabase est prêt (TOTP), les écrans
  ne sont pas faits.
- **shadcn/ui et Recharts** (stack du CDC) : non adoptés. Les composants Tailwind et les graphiques SVG maison
  couvrent les besoins, sans JavaScript côté client pour les graphiques.
- **RappelConso, BOAMP** et autres sources du catalogue : listés, désactivés tant que l'accès et la licence ne sont pas validés.
- **Envoi automatique du rapport périodique par e-mail** : non fait (exports à la demande).
- **Vigilance financière** : entreprises françaises uniquement ; pas de score de solvabilité, qui nécessiterait un
  fournisseur payant.
- **Multi-organisation** : un utilisateur appartient à une seule organisation en V1.0.
- **Next.js 16** : migration majeure recommandée (une faille de postcss est neutralisée par un forçage de version).
- **Test d'intrusion externe** : à commander avant l'ouverture à des clients.
