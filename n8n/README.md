# Workflows n8n

n8n est **facultatif** : sans lui, le workflow GitHub Actions `.github/workflows/taches.yml` appelle chaque tâche
séparément. n8n permet d'aller plus loin : planifications plus fines, nouvelles tentatives et alerte en cas d'échec. La logique reste dans l'application (CDC : connecteurs indépendants). n8n ne fait que déclencher les
tâches, toutes idempotentes : les relancer ne crée ni doublon d'alerte ni doublon d'e-mail.

| Fichier | Planification (Europe/Paris) | Appelle |
|---|---|---|
| `changeradar-collecte.json` | toutes les 6 heures | `POST /api/tasks/radar`, puis `sources`, puis `fournisseurs` |
| `changeradar-retards.json` | jours ouvrés, 7 h | `POST /api/tasks/retards` |
| `changeradar-maintenance.json` | chaque nuit, 3 h 30 | `POST /api/tasks/maintenance` (durées de conservation) |
| `changeradar-alerte-echec.json` | à chaque échec d'un des workflows ci-dessus | e-mail à l'exploitation |

## Installation

1. Dans n8n, ouvrez **Credentials → New → Header Auth** et nommez l'identifiant exactement `ChangeRadar CRON_SECRET`.
   Renseignez le nom `Authorization` et la valeur `Bearer <votre CRON_SECRET>` : la même valeur que dans les
   variables d'environnement de l'application, d'au moins 24 caractères.
2. Importez les quatre fichiers (**Workflows → Import from File**).
3. Dans chaque nœud HTTP, remplacez `https://VOTRE-DOMAINE.fr` par l'URL de production, puis sélectionnez l'identifiant
   créé à l'étape 1.
4. Dans « Alerte en cas d'échec », créez un identifiant SMTP nommé `SMTP exploitation` et renseignez les adresses.
5. Dans les paramètres des trois workflows planifiés, choisissez « ChangeRadar — Alerte en cas d'échec » comme
   **Error workflow**.
6. Activez les workflows. Si vous utilisez n8n, désactivez le workflow GitHub « Tâches planifiées » (*Actions →
   Tâches planifiées → Disable workflow*) pour éviter un double déclenchement, sans danger (tâches idempotentes) mais inutile.

## Tester une tâche à la main

```bash
curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://VOTRE-DOMAINE.fr/api/tasks/maintenance
```

Réponse : `{"task":"maintenance","ok":true,"duration_ms":…,"result":{…}}`. Statut 401 si le secret est absent ou
faux, 404 si la tâche est inconnue, 500 en cas d'échec (n8n le signale alors comme une erreur).

> Ces fichiers ont été validés par les tests automatiques : structure, liaisons entre nœuds, URL vers des tâches
> existantes. Ils **n'ont pas été importés dans une instance n8n réelle** : vérifiez-les à la première installation.
