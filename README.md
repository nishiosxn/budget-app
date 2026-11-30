# Budget foyer

Application web personnelle de suivi de budget mensuel, seul ou à deux.

## Accès

- **Application publiée (référence V3.0.2)** : https://nishiosxn.github.io/budget-app/
- **Archive V2.8.1** : https://nishiosxn.github.io/budget-app/v2.8.1/
- **Préversion V3.0 validée par l'utilisateur** : https://nishiosxn.github.io/budget-app/v3.0/
- **Préversion V2.9 conservée** : https://nishiosxn.github.io/budget-app/v2.9/
- **Snapshot V2.6** : https://nishiosxn.github.io/budget-app/v2.6/
- **Preview V2.7** : https://nishiosxn.github.io/budget-app/v2.7/
- **Snapshot V2.0** : https://nishiosxn.github.io/budget-app/v2/
- **Preview V2.1** : https://nishiosxn.github.io/budget-app/v2.1/
- **Preview V2.2** : https://nishiosxn.github.io/budget-app/v2.2/
- **Preview V2.3** : https://nishiosxn.github.io/budget-app/v2.3/
- **Preview V2.4** : https://nishiosxn.github.io/budget-app/v2.4/
- **Preview V2.4.1 UX/UI** : https://nishiosxn.github.io/budget-app/v2.4.1/
- **Preview V2.5 Sync** : https://nishiosxn.github.io/budget-app/v2.5/
- **Labo visuel V2.4-test** : https://nishiosxn.github.io/budget-app/v2.4-test/

Le dépôt est public. Aucun historique de transactions personnelles ne doit être inscrit dans le code. La V3.1 utilise un état financier en mémoire et une synchronisation cloud directe. Les anciennes sauvegardes locales restent des sources de migration.

## État actuel

- **Référence stable de la consolidation** : V3.0.2. La version effectivement publiée doit être relevée lors de la préparation de publication.
- Version du code : `V3.1`
- **Branche de développement de référence** : `develop`.
- **Intégration V3.1** : `work/v3.1-integration`, PR #52 vers `develop`, avancement estimé à 97 %. CI application/PostgreSQL verte sur `d3d747f` ; restauration, paquet exact et administration en attente de la recette connectée. Aucune publication autorisée.
- **Fonctionnalités intégrées** : Builder à sept étapes solo/duo avec mensualisation et création récupérable, répartition interactive et actions groupées Catégories, Smart Assistant avec confirmation atomique et reçus idempotents, règles partagées, thèmes, navigation et PWA harmonisés.
- **Validations acquises** : 343 tests Node sur `d3d747f`, PostgreSQL jetable et coexistence réelle V3.0/V3.1 sur `b592fcc` et `80239dd`. Gemma réel : cinq réponses capturées, 1/5 avant correction, 5/5 en rejeu hors ligne après correction ; nouvelle inférence non validée. La recette visuelle couvre neuf largeurs et deux thèmes ; iPhone physique et recette hébergée restent ouverts.
- **Dossier de livraison** : [décision de livraison V3.1](docs/V3_1_DELIVERY.md) et [checklist](docs/V3_1_RELEASE_CHECKLIST.md), preuves, limites et plan de retour arrière. Les opérations techniques sont automatisées ; aucune commande utilisateur.
- **Lot courant et prochaine action** : [workstate.md](workstate.md).
- **Historique** : [CHANGELOG.md](CHANGELOG.md).

## Sauvegardes privées V2.9

- PostgreSQL : sauvegarde automatique toutes les 6 heures dans le schéma privé `smart_budget_backups`, conservation glissante des sauvegardes planifiées sur 30 jours.
- Instantanés des 8 tables (lignes archivées incluses), comparaison des écarts ligne par ligne et procédure de restauration réservée à l'opérateur.
- Aucune sauvegarde accessible depuis l'application publique, aucune restauration automatique. Ces copies restent dans Supabase et ne constituent pas un backup hors site.
- Procédure de contrôle : [docs/BACKUP_RECOVERY.md](docs/BACKUP_RECOVERY.md).

## Exports chiffrés hors Supabase — préparation V2.9

- GitHub Actions : export quotidien via `pg_dump`, chiffré en flux avec `age`, dépôt **public** mais artefacts exclusivement chiffrés, rétention 60 jours.
- Nécessite la clé publique et l'URL de base déclarées volontairement en GitHub Actions ; la clé privée reste sur le PC de l'utilisateur.
- Historique main : export chiffré et déchiffrement local avec `pg_restore --list` documentés le 16 novembre 2026. La fraîcheur, la couverture des objets V3.1 et la récupération indépendante au moment de la publication restent à vérifier.
- Guide : [docs/OFFSITE_BACKUP.md](docs/OFFSITE_BACKUP.md).

## Lot V2.9 — historique et sécurité

- **Abonnements et récurrences** : nouvelle synthèse dans Catégories, distincte des budgets prévus et des prélèvements effectivement confirmés ; actions Modifier et Arrêter réutilisant les fenêtres de récurrence existantes.
- Autres dépenses récurrentes de chaque mois regroupées pour être retrouvées sans recherche manuelle dans l'historique.

- Recherche des opérations par libellé, catégorie et personne (accents et casse ignorés).
- Filtres de type, propriétaire et catégorie, tri par date ou montant ; aucun état financier modifié par les filtres.
- Correction de date d'une opération individuelle vers un autre mois ; les occurrences de série récurrente gardent les restrictions existantes.
- Garde-fous V2.7.1 de synchronisation et contrôle des clients obsolètes préservés. Aucun schéma Supabase modifié ; sauvegardes automatiques historisées à étudier séparément, après tests.

## Fonctionnalités principales

La V1 permet de gérer les revenus, dépenses, épargne, catégories, budgets prévus, récurrences, historique, attribution Personne 1 / Personne 2 / à deux, export/import JSON et navigation mensuelle.

La V2 ajoute un onglet **Suivi** avec bilan annuel, comparaison mensuelle, reste cumulé, détail individuel et graphique réel / prévu.

La V2.1 fiabilise le suivi annuel. La V2.2 modularise le JavaScript. La V2.3 introduit un schéma local V5 autonome : aucun historique financier personnel n’est seedé dans le code actif, les noms du foyer sont locaux et un onboarding permet de créer un budget vide, migrer une ancienne version ou importer une sauvegarde.

## Architecture actuelle

```text
index.html
css/
  style.css
js/
  config.js
  data.js
  storage.js
  calculations.js
  ui.js
  categories.js
  transactions.js
  settings.js
  tracking.js
  onboarding.js
  supabase-config.js
  supabase-client.js
  auth.js
  cloud-household.js
  cloud-state-core.js
  cloud-load.js
  cloud-save.js
  cloud-sync-v25.js
  cloud-realtime.js
  app.js
supabase/migrations/
supabase/functions/admin-api/
admin/
README.md
workstate.md
CHANGELOG.md
```

La V2.2 a découpé l'ancien `js/app.js` monolithique en fichiers spécialisés sans modifier volontairement la logique métier. `app.js` ne contient plus que l'initialisation finale.

## Données locales

- V1 : `budget-foyer-v1`
- V2.3 source : `budget-foyer-v2.3`
- Preview V2.3 : `budget-foyer-v2.3-preview`
- V2.4 : `budget-foyer-v2.4`
- V2.5 : `budget-foyer-v2.5`
- Chaque preview publiée utilise une clé dédiée afin de ne pas modifier une autre version.

La V2.3 propose une migration non destructive depuis les versions locales V1/V2.x et les sauvegardes legacy V4. La V2.4 copie également un cache V2.3 détecté vers sa propre clé sans effacer la source.

## Méthode de travail GitHub

Lire **[AGENTS.md](AGENTS.md)** et **[workstate.md](workstate.md)** pour reprendre un lot, puis vérifier la branche réelle et les PR. La méthode complète se trouve dans **[docs/ASSISTANT_WORKFLOW.md](docs/ASSISTANT_WORKFLOW.md)**.

Chaque nouveau lot utilise une branche temporaire `work/vX.Y-<lot>` depuis `develop`, une Draft PR vers `develop`, des validations et un merge avant nettoyage de sa branche. Les tags Git identifient les jalons immuables après décision explicite. Les previews et snapshots restent sur `gh-pages`.

### Branches permanentes

- `main` : version stable de production.
- `develop` : tronc de développement.
- `gh-pages` : publication du site et archives de previews.
- `work/vX.Y-<lot>` ou `work/vX.Y.Z-<lot>` : branche temporaire d'un lot.

Les Pull Requests vers `develop` et `main` passent par **App integrity**. Depuis la racine : `node scripts/validate.mjs`. Les tests du contrôle documentaire sont aussi exécutés par la CI avec `node --test scripts/validate-docs.test.mjs`.

La promotion `develop` → `main` utilise une PR de release distincte. La publication à la racine de `gh-pages` est une opération séparée.

## V2.5 — Synchronisation robuste

La V2.5 conserve l'architecture cloud de V2.4/V2.4.1 mais remplace la stratégie « dernier écrivain gagnant » par une fusion optimiste basée sur une baseline locale et les `updated_at` Supabase.

L'identité Smart Budget validée est conservée dans `icons/icon.svg` et les déclinaisons ICO, PNG et Apple du même dossier. La PWA est installable et les données restent gérées en ligne. Le service worker efface les anciens caches applicatifs puis utilise le réseau. Les ressources frontend modifiées portent un suffixe de version dans le document HTML. Voir la [recette visuelle et PWA V3.1](docs/V3_1_VISUAL_ACCEPTANCE.md).

Principes :
- les changements locaux et distants sur des éléments différents sont conservés ;
- deux champs différents d'une même ligne peuvent être fusionnés automatiquement ;
- le même champ modifié différemment sur deux appareils crée un conflit explicite au lieu d'écraser une version ;
- une suppression concurrente à une modification déclenche aussi un conflit ;
- l'utilisateur choisit alors entre priorité locale et priorité cloud, sans perdre les changements non conflictuels ;
- les écritures sont protégées par une vérification optimiste de `updated_at` ;
- des index uniques sur `(household_id, legacy_id)` empêchent les doublons dus aux retries ou doubles onglets.

La V2.5 utilise un cache local séparé et reprend de manière non destructive les caches V2.4/V2.4.1.

## V2.4.1 — UX/UI responsive

La V2.4.1 conserve intégralement le socle métier, cloud et sécurité de la V2.4. Elle se concentre sur l'interface :
- typographie moins lourde et hiérarchie plus lisible ;
- textes secondaires renforcés en contraste et en poids ;
- tailles fluides avec `rem` et `clamp()` plutôt que des réductions fixes sur mobile ;
- espacements et cartes adaptatifs ;
- grilles renforcées avec `minmax(0,1fr)` ;
- comportement dédié aux écrans très étroits de type Fold ;
- zones interactives plus confortables ;
- prise en compte de `prefers-reduced-motion`.

La V2.4.1 réutilise volontairement le cache et le backend V2.4 : aucune migration de données ou modification Supabase n'est nécessaire pour cette évolution visuelle.

## V2.4 — Cloud partagé

La V2.4 conserve le modèle local V5 de V2.3 comme cache et introduit un backend Supabase pour :
- inscription et connexion par email/mot de passe, confirmation d'email et réinitialisation du mot de passe ;
- Magic Link comme méthode secondaire ;
- création automatique d'un foyer personnel vide pour chaque inscription normale ;
- foyer partagé uniquement au moyen d'une invitation explicite, expirante et stockée sous forme de hash ;
- catégories, budgets, transactions et récurrences synchronisés ;
- mises à jour Realtime ;
- migration contrôlée des données locales V5 vers le cloud ;
- fonctionnement dégradé local en cas de perte réseau ;
- interface `/admin/` protégée par un rôle en base et une Edge Function Supabase.

La synchronisation V2.4 envoie des snapshots cohérents et archive les suppressions. La résolution fine des conflits est implémentée à partir de V2.5.

Configuration publique utilisée côté navigateur :
- Project URL : `https://bqbemjxwdctyovtlpxpm.supabase.co`
- Publishable key Supabase uniquement ; aucun secret serveur n’est stocké dans le dépôt.

Sécurité côté Supabase validée après implémentation :
- RLS actif sur les 9 tables publiques ;
- policies RLS limitées aux membres/propriétaires du foyer ;
- aucun accès direct `anon` aux tables ;
- aucune mutation directe des membres par le navigateur ;
- RPC de provisionnement et d'invitation inaccessibles à `anon` et contrôlées côté base ;
- deux membres maximum par foyer, y compris au niveau du trigger SQL ;
- rôle global `app_admins` inaccessible aux clients et opérations privilégiées dans `admin-api` ;
- Realtime actif sur les 6 tables ;
- schéma `private` inaccessible à `anon` ;
- migrations V2.4 suivies dans `supabase/migrations/` ;
- aucune clé `service_role`, secret Supabase ou mot de passe de base dans le code navigateur.

Le compte propriétaire déjà présent au moment du déploiement a été désigné comme premier administrateur. Les administrateurs suivants doivent être ajoutés explicitement depuis le SQL Editor avec `select private.grant_app_admin_by_email('adresse@example.com');` ; cette fonction n'est pas exposée à l'API.

Les URLs de confirmation/récupération doivent être autorisées dans **Authentication → URL Configuration** pour `https://nishiosxn.github.io/budget-app/v2.4/**`. La protection contre les mots de passe compromis se règle dans **Authentication → Sign In / Password Security** ; ces réglages Auth hébergés ne sont pas modifiables par les migrations SQL.
