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
| B. Thèmes de veille | 6 thèmes (achats et commerce international, environnement et QHSE, travail et RH, fiscalité et comptabilité, transport, juridique général) ; classement déterministe par mots-clés du titre et des thèmes officiels, ministère émetteur (code NOR) en appui ; gestion interne de l'État et fonction publique écartées ; onglets « Mes thèmes » et par thème dans le Radar, étiquettes sur chaque texte | **Livré le 31/10/2026** |
| C. Profil de pertinence | Profil dans Paramètres (thèmes suivis, convention collective IDCC, régime fiscal, ICPE, substances dangereuses, activité de transport ; effectif repris de l'organisation) ; règles explicites et justifiées (moteur v4) ; un profil suffit pour obtenir des analyses sans données d'achats ; recommandation propre à chaque thème ; étape « Premiers pas » | **Livré le 31/10/2026** |
| D. Nouvelles sources | Conventions collectives (Légifrance, fond KALI : accords et avenants rattachés à leur IDCC) ; doctrine fiscale (actualités BOFiP-Impôts, open data DGFiP) ; moteur v5 (ces deux sources rapprochées par le profil seulement) | **Livré le 31/10/2026** |
| F. Démarrage automatique | Le dirigeant tape le nom ou le SIREN, choisit parmi les homonymes, vérifie un profil pré-rempli (secteur, effectif, convention collective, régime fiscal probable, installations classées, index égalité, bilan GES), chaque valeur avec sa source ; analyse des 90 derniers jours lancée aussitôt ; mise à jour mensuelle | **Livré le 31/10/2026** |
| G. « À traiter maintenant » | Tableau de bord ouvert sur les textes élevés ou critiques qui concernent directement l'entreprise (pourquoi, quoi faire, échéance), puis « à surveiller » ; résumé par e-mail le lundi, sans envoi s'il n'y a rien de nouveau | **Livré le 31/10/2026** |
| I. Sobriété et simplicité | Page d'accueil : 1 322 → 696 éléments (globe SVG de ≈ 260 éléments remplacé par un dégradé CSS, 5 sections redondantes retirées) ; menu de l'application regroupé (l'essentiel / achats et fournisseurs / outils) ; aucune police web, aucun traceur ; résumé hebdomadaire au lieu d'e-mails unitaires | **Livré le 31/10/2026** (mesure EcoIndex sur la version de production à faire) |
| H. Obligations et normes | Obligations légales selon la taille (11 articles relus en vigueur sur Légifrance par `npm run verify:obligations`) et normes volontaires selon le secteur ; écran « Obligations et normes » ; relecture juridique à faire ([OBLIGATIONS_A_VALIDER.md](OBLIGATIONS_A_VALIDER.md)) | **Livré le 31/10/2026** |
| K. Prix des matières (volet 1) | 55 séries INSEE en accès libre (cours mondiaux IPPMP-NF, prix de production IPPI-2021), collectées chaque jour au plus ; matières rattachées aux familles d'achats, sinon au secteur ; variations 3 et 12 mois ; fortes variations (≥ 10 % sur 3 mois) dans le résumé du lundi, une fois par publication. Volet 2 (brevets, compte EPO à créer) à faire | **Livré le 01/11/2026** |
| K. Matières (suite) | Sous-famille PVC (INSEE) ; 11 polymères via Destatis (jeton `DESTATIS_TOKEN`, licence dl-de/by-2-0) ; coûts amont et événements du Radar par matière ; Journal officiel américain (antidumping, droits compensateurs, décrets sur les importations et sanctions) ; rubrique « Actualité (presse, non vérifiée) » : GDELT en 6 requêtes groupées par jour + flux Recyclage Récupération, titres et liens seulement, sans alerte. **Limite constatée** : l'interface gratuite de GDELT refuse une grande partie des requêtes (débit) ; la rubrique peut rester vide certains jours | **Livré le 01/11/2026** |
| E. Positionnement | Page d'accueil multi-thèmes, offres par thème, présentation commerciale mise à jour | À faire |

## Lots B et C — constats sur données réelles et règles retenues

- **Code NOR** (Légifrance) : présent sur 100 % des textes ; ses 3 premières lettres désignent le ministère émetteur.
  Il sert d'appui seulement quand aucun mot-clé ne ressort : Travail (TRS), Transports (TRA), Transition écologique
  (TEC), Trésor (ECOT). Justice et Comptes publics sont écartés, car ils signent surtout de la gestion interne.
- **Répartition sur 1 315 textes** (30 jours) : environ deux tiers sans thème pour une entreprise (santé, agriculture,
  nominations, gestion de l'État) ; le reste se répartit entre travail/RH (le plus fréquent, surtout des extensions de
  conventions collectives), environnement/QHSE, transport, achats, puis juridique et fiscalité.
- **Conventions collectives** : les arrêtés d'extension citent la convention par son **nom** (« convention collective
  nationale de la plasturgie »), rarement par son IDCC. Une table relie les principaux IDCC de l'industrie, du BTP et
  du transport à leur intitulé (`IDCC_NAMES`). La convention de l'entreprise donne une correspondance **exacte** ; celle
  d'une autre branche est **écartée** (sinon, des dizaines de textes inutiles par mois) ; un **accord territorial** de
  la branche reste **potentiel** (à vérifier selon le département des sites).
- **Seuils d'effectif** cités (« au moins 50 salariés ») comparés à la tranche de l'entreprise : concernée (forte),
  à vérifier (potentielle) ou non concernée (rien n'est rapproché).
- **ICPE, substances dangereuses, transport, impôt sur les sociétés** : correspondance forte quand le profil le justifie.
- Limites : le classement par mots-clés reste imparfait (cas limites isolés, par exemple un appel au mécénat classé en
  fiscalité) ; l'appartenance d'un site à un département n'est pas encore connue (accords territoriaux).

## Lot D — nouvelles sources (vérifiées le 31/10/2026)

- **Conventions collectives** (`src/lib/radar/connectors/kali.ts`) : fond KALI de l'API Légifrance, mêmes identifiants
  PISTE, Licence Ouverte. ≈ 45 textes publiés au Bulletin officiel des conventions collectives par mois. Les titres ne
  nomment pas la convention : la fiche de chaque texte (`/consult/kaliText`) donne son IDCC et son intitulé, ajoutés au
  titre. Rapprochement par le **numéro** IDCC seulement (pas par l'intitulé : 1596 et 1597 portent le même nom) ; texte
  étendu → exacte, non étendu → forte (applicable aux adhérents d'une organisation signataire) ; autre branche → écarté.
- **Doctrine fiscale** (`src/lib/radar/connectors/bofip.ts`) : jeu de données « BOFiP Impôts - publications en
  vigueur » (data.economie.gouv.fr, Licence Ouverte, sans identifiants). Seules les **actualités** sont collectées
  (≈ 15 par mois), des séries utiles aux entreprises (IS, BIC, TVA, TCA, taxes, contrôle, recouvrement…) ; la
  fiscalité personnelle seule (RPPM, PAT, IR, BA, BNC) est écartée.
- Thème imposé par la source (travail/RH, fiscalité) et aucun secteur déduit ; rapprochement par le **profil
  seulement** : constaté avant correction, des processus « emballage » étaient rapprochés d'un accord de la branche du sport.
- **Non retenus** : codes consolidés (leurs modifications paraissent déjà au Journal officiel, collecté) ; environnement
  et transport (couverts par le Journal officiel, EUR-Lex et les pages vérifiées du catalogue, dont AIDA et INRS).

## Lots F et G — constats et règles (31/10/2026)

- **Sources publiques** (sans clé) : API Recherche d'entreprises (activité, tranche d'effectif, forme juridique,
  `liste_idcc`, Egapro, bilan GES) et Géorisques (installations classées). Géorisques ne se consulte que **par
  établissement** (SIRET) : le siège et les établissements renvoyés par l'annuaire sont vérifiés (8 au plus) ; sans
  réponse, l'absence d'installation n'est pas affirmée.
- **Déduit, à confirmer** : secteur (code d'activité), régime fiscal (forme juridique : SA, SAS, SARL → IS ;
  entrepreneur individuel → IR ; EURL et sociétés civiles → inconnu), transport pour compte d'autrui (NAF 49.41,
  49.42, 52.29). Une valeur modifiée par l'entreprise devient « déclarée » et n'est **jamais écrasée** par la mise à
  jour mensuelle, qui ajoute une convention ou une installation apparue et prévient les administrateurs.
- **Testé sur Plastivaloire** (SIREN 644800161) : IDCC 292, installation classée à Langeais (enregistrement), index
  égalité publié ; à l'issue de l'analyse, les deux textes de la convention de la plasturgie arrivent en tête.
- **Écran du dirigeant** : les rapprochements trop larges (« vous employez des salariés », « texte fiscal pour les
  entreprises », « site en France + secteur visé ») ne sont pas montrés ; ils restent dans le Radar. Constaté avant
  correction : un fonds européen pour des licenciements en Finlande, un diplôme d'expertise automobile.
- **Moteur v6** : seuils d'effectif écrits en toutes lettres ; fichiers de l'administration exclus du droit des affaires.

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
