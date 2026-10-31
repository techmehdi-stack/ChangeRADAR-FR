# Obligations et normes — document à faire relire

Ce document reprend, pour relecture par un juriste ou un consultant QHSE, les règles affichées sur l'écran
**Obligations et normes** (code : `src/lib/obligations/catalog.ts`). L'écran indique qu'il s'agit de repères
informatifs, non exhaustifs, qui ne constituent pas un conseil juridique.

## Méthode

- Chaque obligation est rattachée à un article de code. `npm run verify:obligations` interroge l'API Légifrance,
  vérifie que l'article est **en vigueur** et qu'il contient le seuil ou le terme attendu
  (`src/lib/obligations/references.json`), puis enregistre le résultat et la date (`verification.json`).
  À relancer régulièrement : un article modifié ou abrogé est signalé « non vérifié ».
- Les textes affichés reprennent l'article sans rien y ajouter. L'effectif est une **tranche** (Sirene) : une tranche
  à cheval sur un seuil donne « à vérifier », jamais « concerné ».
- Constaté lors de la première vérification (31/10/2026) : l'« entretien professionnel » a été remplacé par
  l'« entretien de parcours professionnel » (tous les quatre ans) ; l'audit énergétique dépend désormais de la
  consommation d'énergie (2,75 GWh / 23,6 GWh) et non plus de l'effectif ; l'article L512-7 du code de
  l'environnement est en cours d'abrogation.

## Obligations (vérifiées en vigueur le 31/10/2026)

| Obligation | Article | Règle d'affichage |
|---|---|---|
| Document unique d'évaluation des risques | C. trav. R4121-1 | Tout employeur |
| Entretien de parcours professionnel | C. trav. L6315-1 | Tout employeur |
| CSE | C. trav. L2311-2 | Au moins 11 salariés pendant 12 mois consécutifs |
| Emploi des travailleurs handicapés | C. trav. L5212-1 | Déclaration : tout employeur ; obligations L5212-2 et suivants : au moins 20 salariés |
| Règlement intérieur | C. trav. L1311-2 | Au moins 50 salariés (12 mois après le seuil) |
| Index égalité femmes-hommes | C. trav. L1142-8 | Au moins 50 salariés ; « déjà publié » si l'Annuaire des entreprises l'indique |
| Participation aux résultats | C. trav. L3322-2 | Au moins 50 salariés |
| Référent harcèlement sexuel | C. trav. L1153-5-1 | Au moins 250 salariés |
| Bilan des émissions de GES | C. env. L229-25 | Plus de 500 personnes (250 en outre-mer) ; « déjà publié » si l'Annuaire l'indique |
| Audit énergétique / système de management de l'énergie | C. énergie L233-1 | Toujours « à vérifier » : dépend de la consommation (non connue) |
| Installation classée | C. env. L511-2 | Si installation trouvée dans Géorisques ou déclarée |

**Points à trancher par le relecteur** : périmètre (entreprise ou établissement) pour le règlement intérieur ;
obligations à ajouter (BDESE, plan de mobilité, lanceurs d'alerte, facturation électronique, CSRD selon son
calendrier en vigueur…), volontairement absentes faute de vérification à ce stade.

## Normes volontaires (aucune obligation)

IATF 16949 (automobile), EN 9100 (aéronautique et défense), ISO 13485 (dispositifs médicaux), ISO 22000 / FSSC 22000 /
IFS Food (agroalimentaire), Qualibat (bâtiment), ISO 9001 (industrie), ISO 50001 (industrie ; dispense d'audit
énergétique, article L233-1), ISO 14001 (installation classée), ISO 45001 (industrie, au moins 50 salariés),
ISO 27001 (au moins 250 salariés). Les textes d'intérêt sont prudents (« souvent demandée », « attendu par la plupart ») :
à valider par un consultant.
