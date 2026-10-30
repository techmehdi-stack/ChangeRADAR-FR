# Cahier des charges V1.0 — écarts avec l'existant et plan d'adaptation

Analyse du 30/10/2026 entre `ChangeRadar_Cahier_des_charges_V1.pdf` et l'application actuelle.

## 1. Adaptations de stack (le CDC demande de les expliquer avant de commencer)

| CDC | Existant | Proposition |
|---|---|---|
| Next.js, TypeScript, Tailwind | ✅ en place | Conserver |
| Supabase, PostgreSQL, Auth, RLS | ✅ en place (RLS testée) | Conserver ; ajouter Supabase Storage (fichiers d'import privés) |
| shadcn/ui | Composants Tailwind maison | Adopter shadcn/ui pour les nouveaux composants complexes (tables, onglets, dialogues), migrer l'existant progressivement |
| Recharts | Graphiques SVG maison | Adopter Recharts pour le dashboard et le reporting |
| n8n | Cron intégré (`/api/cron/check`) | Garder le cron comme moteur ; fournir des workflows n8n qui appellent des routes sécurisées. n8n reste facultatif |
| API IA, JSON structuré | Résumé Claude + garde-fou anti-invention | Généraliser : classification, rapprochement, recommandations, assistant, avec sorties validées par schéma |
| `organization_members` (multi-organisation) | `profiles` (1 utilisateur = 1 organisation) | Garder une organisation par utilisateur en V1.0 (plus simple et sûr), avec une table de membres compatible pour évoluer |

## 2. Couverture des 6 modules

| Module CDC | État actuel | Écart principal |
|---|---|---|
| 1. Radar d'intelligence externe | Sources, versions, détection, résumé IA, alertes | Notion d'**événement** (catégorie, gravité et confiance sur 100, secteurs, pays, date d'effet, statut de validation) ; connecteurs **EUR-Lex** et **Légifrance** via leurs API officielles |
| 2. Intelligence interne | Cartographie CSV (fournisseurs, familles, produits, processus, sites, flux) | **Imports typés** (fournisseurs, articles, stocks, achats, sites), **Excel .xlsx**, mapping modifiable, prévisualisation, doublons, contrôle des types, historique des imports ; tables avec tri, filtres, pagination et export |
| 3. Moteur d'analyse d'impact | Fiche d'impact (thèmes + graphe, confiances) | Correspondances **exacte / forte / potentielle / non établie** sur articles, stocks, achats ; enregistrement de la règle et des incertitudes |
| — Moteur de scoring | Niveau d'attention indicatif | **Score déterministe sur 100** (gravité 25 %, exposition 30 %, urgence 20 %, impact opérationnel 15 %, confiance 10 %), niveaux Faible / Modéré / Élevé / Critique, « Analyse insuffisante » si données manquantes |
| 4. Assistant IA | Absent | Chat avec historique, suggestions et références ; contexte limité aux données de l'organisation ; protection contre l'injection de consignes |
| 5. Centre d'actions | Plan d'actions (statut, responsable, échéance) | Statuts du CDC (à traiter, en cours, en attente, terminé, abandonné), **priorité**, commentaires, **historique**, lien vers fournisseur, article ou site, notifications de retard |
| 6. Reporting | Absent (fiche imprimable) | Synthèses hebdomadaires et mensuelles, graphiques, **exports PDF et Excel** |

Déjà conformes ou en avance : authentification, rôles, RLS testée, sécurité (CSP, limites de débit, audit), suivi financier des
fournisseurs (prévu en V1.5 par le CDC), design avec navigation latérale.

## 3. Autres écarts

- **Design system** : couleurs exactes du CDC (`#071A3A`, `#126BFA`, `#39A0FF`, `#F4F7FC`, `#64748B`, `#E5484D`, `#E89B36`, `#16A37A`) ;
  moins de dégradés et d'animations sur la page d'accueil.
- **Landing** : six modules, cas d'usage, bouton « Demander une démonstration » (formulaire et enregistrement des demandes).
- **Onboarding** : taille, pays et sites, fonction de l'utilisateur, import facultatif.
- **Dashboard** : KPI du CDC (événements, critiques, risques, fournisseurs exposés, actions en attente, opportunités) et filtres globaux.
- **Notifications** dans l'application.
- **Rétention, export et suppression des données** de l'organisation.

## 4. Plan proposé (par lots, chacun livré, testé et documenté)

1. **Fondations** : design system du CDC, organisation enrichie, onboarding, landing (6 modules + demande de démo).
2. **Intelligence interne** : imports typés CSV/Excel avec mapping, prévisualisation, contrôles et historique ; tables et exports.
   La cartographie actuelle y est intégrée.
3. **Radar** : modèle « événements », catégories et filtres ; connecteur EUR-Lex (base CELLAR publique, sans clé) et
   connecteur Légifrance (API PISTE, **identifiants à créer par vous**).
4. **Analyse d'impact et scoring** : correspondances typées, score explicable, recommandations.
5. **Centre d'actions** : statuts, priorité, commentaires, historique, notifications.
6. **Assistant IA** : chat contextualisé avec références (**clé API IA nécessaire** ; sinon affiché « non connecté »).
7. **Reporting** : synthèses périodiques, graphiques, exports PDF et Excel.
8. **Finalisation** : workflows n8n, jeux de démonstration identifiés, tests de sécurité, documentation de déploiement.

## Avancement

- **Lot 1 — Fondations : livré le 30/10/2026.** Couleurs exactes du design system (tokens `brand`, `navy`, `risk`, `vigilance`,
  `positive`, `surface`, `ink-muted`), dégradés et animations réduits ; organisation enrichie (`industry`, `country`,
  `employee_count`), `industrial_sites`, fonction utilisateur, vue `organization_members` ; onboarding en 6 étapes (entreprise,
  fonction, sites, fonctions, sources, import facultatif) ; « Premiers pas » sur le dashboard calculés sur les données réelles ;
  landing avec six modules (assistant et reporting affichés « en préparation »), cas d'usage, bénéfices et
  « Demander une démonstration » (`/demande-demo`, table `demo_requests` écrite par le serveur, champ piège, limite par IP,
  notification facultative `DEMO_NOTIFY_EMAIL`). Vérification e-mail : assurée par Supabase Auth (`enable_confirmations = true`
  à activer en production).
- **Lot 2 — Intelligence interne : livré le 30/10/2026.** Tables `products`, `supplier_products`, `stock_records`,
  `purchases`, `imports` (+ référentiel `suppliers` enrichi : identifiant, pays, catégorie d'achat, montant annuel, délai,
  criticité, statut stratégique ; la surveillance Sirene/BODACC devient une option `monitored` qui exige un SIREN).
  Import guidé en 3 étapes (`/donnees/importer`) : Excel .xlsx ou CSV (5 Mo, 5 000 lignes), mapping proposé puis modifiable,
  contrôle des types (nombres FR/EN, dates, pays, criticité), doublons dans le fichier et en base, références vers les autres
  données, prévisualisation, rapport d'erreurs, mode explicite « créer uniquement » / « créer et mettre à jour » (une cellule
  vide n'efface jamais), validation qui refait les contrôles, bilan et historique ; fichier d'origine conservé dans un bucket
  privé. Onglets fournisseurs / articles / stocks (couverture, alerte stock de sécurité) / achats / sites / imports avec
  recherche, tri, filtre, pagination et export Excel/CSV (formules neutralisées). Modèles Excel téléchargeables. Les données
  importées alimentent automatiquement la cartographie et donc les fiches d'impact.
- **Lot 3 — Radar : livré le 30/10/2026.** Tables `external_sources`, `external_events`, `event_versions`,
  `external_collection_runs` (informations publiques : lecture par tous, écriture serveur uniquement).
  Connecteurs indépendants : **EUR-Lex** (base CELLAR en SPARQL, sans clé ; vérifié : 221 actes réels sur 30 jours, collecte
  suivante sans faux doublon) et **Légifrance** (API PISTE OAuth2, développé d'après la documentation, **non vérifié faute
  d'identifiants** ; affiché « non connecté »). Collecte planifiée (cron, toutes les 12 h) avec chevauchement de 3 jours,
  déduplication, empreinte et versions, journal des collectes et erreurs (la fenêtre n'avance qu'après un succès).
  Classification : règles explicables (catégorie, secteurs via titre + thèmes EuroVoc, pays, gravité sur barème publié,
  confiance, incertitudes), enrichie par IA si une clé est fournie (sortie JSON validée par schéma, gravité conservée du barème,
  secteurs/pays filtrés, dates vérifiées, contenu traité comme donnée non fiable). Écrans : Radar (filtres catégorie, gravité,
  secteur, source, dates, « mon secteur »), fiche événement (résumé, justification, incertitudes, versions, aperçu du
  rapprochement avec la cartographie), état des sources.
  Points d'attention constatés sur CELLAR : agrégats SPARQL incohérents (regroupement fait dans le code) et ordre des
  clauses déterminant pour les performances. Limite : une évolution des règles ne reclasse pas les événements déjà enregistrés.
- **Lot 4 — Analyse d'impact et scoring : livré le 30/10/2026.** Tables `impact_analyses`, `impact_entities`,
  `recommendations` (écriture serveur, validation humaine seule autorisée côté client, cloisonnement testé).
  Moteur déterministe `src/lib/scoring/engine.ts` (version stockée) : rapprochement **exacte** (raison sociale ou référence
  citée), **forte** (pays tiers cité ET catégorie/produit évoqué), **potentielle** (un seul indice : pays tiers, terme de
  catégorie, secteur + zone, thème de processus/flux), **non établie** (rien présenté comme concerné). Score sur 100 selon la
  formule exacte du CDC (gravité 25 %, exposition 30 %, urgence 20 %, impact opérationnel 15 %, confiance 10 %), niveaux
  Faible/Modéré/Élevé/Critique, « Analyse insuffisante » sans données internes ; critères, données, poids, contributions et
  incertitudes enregistrés. Impact opérationnel : stock sous sécurité, couverture < délai, article critique, fournisseur
  stratégique, part des achats exposée. Recommandations justifiées (vérifications, jamais d'action engageante). Calcul
  automatique après chaque collecte (toutes organisations) et après chaque import ; recalcul à la demande ; décisions
  « confirmée / écartée » conservées au recalcul. Écrans : panneau d'analyse sur la fiche événement, score et statut sur le
  Radar, « Priorités pour votre entreprise », KPI du dashboard (événements 30 j, risques élevés, fournisseurs exposés,
  actions ouvertes, vigilance) et « Risques prioritaires ».
  Correction issue des données réelles : un pays de l'UE cité (ex. IGP française) ne vaut plus origine des marchandises
  (faux positifs supprimés : 20 → 13 rapprochements sur 221, tous pertinents).
  Non couvert : « opportunités » (aucune détection d'opportunité n'existe ; KPI non affiché plutôt qu'inventé) ; les alertes
  issues de vos pages suivies gardent leur fiche d'impact du module précédent, sans score.
- **Lot 5 — Centre d'actions : livré le 30/10/2026.** Table unique `action_plans` (statuts du CDC : à traiter, en cours,
  en attente, terminé, abandonné ; priorité ; responsable ; échéance ; origine analyse / alerte / manuelle ; liens vers
  événement, alerte, analyse, recommandation, fournisseur, article, site, élément de cartographie), `action_comments`,
  `action_history` (alimenté par déclencheur : qui, quand, ancienne → nouvelle valeur ; non falsifiable), `notifications`
  (attribution par déclencheur, retards par le cron quotidien avec un e-mail récapitulatif, déduplication par clé).
  Contrôles en base : liens et responsable obligatoirement dans l'organisation, liens figés après création, suppression par
  l'auteur ou un administrateur, date de clôture automatique. L'ancien plan d'actions des fiches d'impact a été repris
  (10 actions migrées) puis retiré. Écrans : centre d'actions (vues ouvertes / en retard / mes actions / en attente /
  terminées, filtres priorité et origine, création avec liens), fiche action (suivi, commentaires, historique, objets
  associés), notifications (cloche de la barre du haut), « Créer l'action » sur chaque recommandation du Radar (une seule
  action par recommandation, conservée lors des recalculs), actions de la fiche d'impact des alertes.
- **Lot 6 — Assistant IA décisionnel : livré le 30/10/2026 (code et tests ; non connecté tant qu'aucune clé n'est
  configurée).** Écran `/assistant` : historique des conversations (personnelles), questions suggérées construites à
  partir des données présentes puis questions de relance du modèle, références cliquables vers les objets cités.
  Conformité au CDC 6.5 : identité et organisation vérifiées par l'action serveur ; le modèle (SDK Anthropic officiel,
  `claude-opus-5-5` par défaut, réglable par `ANTHROPIC_ASSISTANT_MODEL`) n'a **aucun accès direct à la base** :
  9 outils de lecture seule exécutés sous la session de l'utilisateur (RLS) et filtrés sur son organisation
  (synthèse, événements et analyses, détail d'événement avec calcul du score, fournisseurs, détail fournisseur,
  stocks avec couverture calculée, achats agrégés, actions, alertes). Aucun outil d'écriture. Réponse finale au format
  JSON imposé et validé (faits / hypothèses / estimations, indicateurs avec calcul, données manquantes, actions
  proposées, questions de relance). Chaque référence citée est confrontée aux objets réellement lus : une référence
  inventée est retirée et signalée, un « fait » sans référence est marqué « Non sourcé ». Les actions proposées ne sont
  créées que si l'utilisateur clique « Créer l'action ». Contenus externes traités comme données non fiables (consigne
  système). Réponses écrites en base par le serveur seulement (un client ne peut pas fabriquer une réponse) ; limite
  de 30 questions par heure et par personne ; journal d'audit sans le contenu des questions. Sans clé : bandeau
  « Assistant non connecté », saisie désactivée, aucune réponse simulée. 179 tests (dont boucle d'outils simulée,
  vérification des références, cloisonnement RLS des conversations). **Non vérifié avec le vrai modèle** faute de clé.
- **Lot 7 — Reporting et intelligence économique : livré le 30/10/2026.** Écran `/reporting` : synthèse hebdomadaire
  (lundi-dimanche) ou mensuelle (mois civil), navigation entre périodes, comparaison avec la période précédente
  (écart brut ; pourcentage seulement si la base compte au moins 10 éléments, pour ne pas afficher de variation
  trompeuse), 8 indicateurs (événements analysés, risques élevés/critiques, fournisseurs exposés, alertes des sources,
  actions créées/terminées, actions ouvertes/en retard), évolution des risques par niveau (8 semaines ou 6 mois,
  barres empilées avec légende et tableau accessible), répartition par niveau et par catégorie, événements prioritaires,
  fournisseurs exposés (rapprochés d'un événement modéré ou plus, avec achats annuels), actions en retard, signaux
  financiers fournisseurs, encadré « Méthode et limites » (période en cours, données absentes, règles de calcul).
  Exports : **Excel** (7 onglets, formules neutralisées) et **PDF** (A4, indicateurs, graphique, tableaux, pages
  numérotées ; pdfkit côté serveur) ; impression navigateur. Tout est calculé sous la session de l'utilisateur (RLS) ;
  aucun chiffre estimé ; chaque export est journalisé. 185 tests (périodes, calcul, fichiers Excel et PDF générés).
  Vérifié dans l'application avec le compte de test « ETI Test Onboarding » (219 événements analysés en octobre).
  Non inclus : envoi automatique du rapport par e-mail (possible ensuite via le planificateur).
- **Lot 8 — Finalisation : livré le 30/10/2026.**
  - **Planification** : tâches séparées et idempotentes `POST /api/tasks/{radar|sources|fournisseurs|retards|maintenance}`
    (secret de 24 caractères minimum, liste fermée) ; `/api/cron/check` les enchaîne (une tâche en échec n'arrête pas
    les autres). **4 workflows n8n** (`n8n/`) : collecte toutes les 6 h, retards chaque matin, maintenance chaque nuit,
    alerte e-mail en cas d'échec. Validés par les tests, **non importés dans une instance n8n réelle**.
  - **Données (RGPD)** : durées de conservation et purge nocturne (`purge_expired_data`) ; export JSON complet de
    l'organisation et suppression définitive (données, fichiers, comptes des membres ; confirmation par le nom exact ;
    trace conservée hors organisation), réservés aux administrateurs. Vérifiés de bout en bout.
  - **Démonstration** : `npm run seed:demo` recrée une organisation marquée `is_demo` (bandeau sur toutes les pages),
    8 fournisseurs, 8 articles, stocks, 96 achats et 3 actions fictifs ; refus d'écraser une organisation réelle ;
    environnement distant seulement avec `DEMO_ALLOW_REMOTE=1`. Les événements restent réels (EUR-Lex).
  - **Correctif du moteur de score (v2)** révélé par la démonstration : une correspondance seulement potentielle
    (ex. pays seul) classait « critique » des textes sans rapport (agrumes chinois pour un industriel). Score désormais
    plafonné à 49 (potentielle) et 24 (non établie), avec la raison affichée ; recalcul automatique des 442 analyses
    existantes par la maintenance.
  - **Sécurité** : contrôle automatique en base (`security_report`) qui a révélé et fait corriger des droits résiduels
    (rôle anonyme sur les tables de l'assistant, fonctions de déclenchement exécutables) ; analyse statique interdisant
    toute variable secrète dans le code client, qui a fait ajouter `server-only` à 4 modules. 194 tests, build de
    production et `npm audit` (0 vulnérabilité) au vert.
  - **Données de référence** (formules, catalogue) déplacées dans une migration : `supabase db push` suffit en production.
  - **Documentation** : [DEPLOIEMENT.md](DEPLOIEMENT.md), [API.md](API.md), [FONCTIONNALITES.md](FONCTIONNALITES.md)
    (fonctions opérationnelles et éléments restant à connecter), ARCHITECTURE.md, SECURITE.md et README mis à jour.
- **Légifrance connecté le 30/10/2026** (identifiants PISTE de production). Le premier essai réel a révélé et fait
  corriger : identifiants de texte versionnés (`JORFTEXT…_01-01-2999`) qui faisaient rejeter **tous** les textes ;
  volume (≈ 800 textes par semaine) supérieur à la pagination prévue → filtre officiel par nature (lois, ordonnances,
  décrets, arrêtés, avis), découpage par semaine et erreur explicite plutôt qu'une perte silencieuse ; ≈ 40 % de
  mesures individuelles (nominations, concours, retraites…) écartées ; requêtes d'analyse découpées par lots (« URI too
  long » au-delà de quelques centaines d'identifiants). Résultat : 1 094 textes du JO sur 30 jours, analysés pour
  chaque organisation ; aucun classé « élevé » sans lien établi avec les données internes.

## 5. Ce dont j'aurai besoin de vous

- **Légifrance** : un compte sur piste.gouv.fr et une application avec l'API Légifrance (identifiants OAuth à mettre dans `.env.local`).
- **Assistant et classification IA** : une clé API (Anthropic) dans `.env.local` (`ANTHROPIC_API_KEY`). Modèle de
  l'assistant : `claude-opus-5-5` par défaut, modifiable par `ANTHROPIC_ASSISTANT_MODEL`.
- Facultatif : une instance n8n si vous souhaitez l'utiliser comme orchestrateur.
