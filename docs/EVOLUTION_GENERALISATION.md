# Évolution : essai gratuit et généralisation de la veille

Décisions du 31/10/2026 :

- **Cible** : PME industrielles et de services techniques (industrie, transport, BTP), plutôt que toutes les PME.
- **Essai gratuit de 30 jours sans carte bancaire.** L'abonnement est activé sur demande (pas de paiement en ligne
  dans un premier temps).
- **Généralisation** de la veille au-delà de la supply chain : veille juridique générale, droit du travail et RH,
  fiscalité et comptabilité, environnement et QHSE, transport.
- **Différenciation visée** face aux éditeurs juridiques : « seulement ce qui s'applique à votre entreprise, expliqué
  simplement, avec l'échéance et l'action », grâce à un profil (effectif et seuils, secteur, convention collective,
  régime fiscal, installations classées, véhicules).

| Lot | Contenu | État |
|---|---|---|
| A. Essai gratuit 30 jours | Inscription libre en essai ; bandeau des jours restants ; rappels J-7 et J-1 (notification + e-mail, sans doublon) ; expiration nocturne ; après l'essai, accès redirigé vers **Abonnement** (données conservées, export et suppression possibles), collecte et e-mails arrêtés ; demande d'activation enregistrée et transmise à l'équipe ; page d'accueil et inscription « Essai gratuit 30 jours, sans carte bancaire » | **Livré le 31/10/2026** |
| Conformité du site | Mentions légales (LCEN), politique de confidentialité (RGPD, cookies), CGV/CGU B2B avec annexe de sous-traitance (art. 28) ; acceptation horodatée et versionnée à l'inscription ; liens dans tous les pieds de page ; suppression automatique 90 jours après un essai non poursuivi. **Informations de l'éditeur à compléter dans `src/lib/legal.ts` et relecture par un juriste** | **Livré le 31/10/2026** |
| B. Thèmes de veille | Classement des textes par thème (ministère émetteur via le code NOR, mots-clés, thèmes européens), choix des thèmes, filtres et alertes par thème | À faire |
| C. Profil de pertinence | Questions de profil à l'inscription, score de pertinence pour les thèmes hors achats, explication avec échéance | À faire |
| D. Nouvelles sources | Conventions collectives et codes consolidés (Légifrance), doctrine fiscale (BOFiP), environnement, transport — licences et accès vérifiés au préalable | À faire |
| E. Positionnement | Page d'accueil multi-thèmes, offres par thème, présentation commerciale mise à jour | À faire |

## Lot A — détails techniques

- Base : `organizations.subscription_status` (`essai` / `actif` / `expire`) et `trial_ends_at` (création + 30 jours),
  non modifiables par un client ; `subscription_requests` (écrite par le serveur) ; `expire_trials()` (clé service).
  Les organisations existantes au moment de la migration (pilotes, tests, démonstrations) sont passées en `actif`.
- Blocage centralisé dans `requireProfile` : un essai échu redirige vers `/abonnement`, même avant le passage de la tâche
  nocturne. Restent accessibles : Abonnement, Paramètres (export et suppression des données), exports de fichiers.
- Tâche `maintenance` : expiration, rappels, puis purge et recalcul. Collecte des sources, vigilance fournisseurs,
  retards et analyses ignorent les organisations expirées.
- Activation manuelle : voir [DEPLOIEMENT.md](DEPLOIEMENT.md), §6.
- Les tarifs affichés sur la page d'accueil (29 € et 49 € HT par mois, indicatifs) datent du début du projet :
  **à confirmer** avant l'ouverture de l'essai au public.
