# Workstate — Budget foyer

## Stabilisation V3.1 Polish RC1

- Base auditée `60a519b`, branche `work/v3.1-polish`, PR #58. Références de sauvegarde et procédure décrites dans le dossier RC1.
- Centimes, contrat Assistant local et finitions ciblées intégrés. Les tests Node et navigateur ajoutés couvrent les reproductions principales.
- La matrice sur `acbe64d` passe dans Chromium, WebKit et Firefox, y compris à 901 px. Les accents noir et blanc sont couverts par des assertions de contraste sur le Suivi et les Catégories depuis `c3db2ad`.
- L'Assistant reconnaît les dates avant et après le montant, ainsi que les dates relatives simples. Les instructions contenant des dates concurrentes demandent une précision.
- Supabase jetable sur GitHub Actions. Le contrat synthétique valide Auth, invitation, isolation de deux foyers, rapprochement d'un instantané privé, écritures concurrentes et reconstruction des transactions dans une table temporaire.
- Lighthouse sur la démo fictive donne 99/100 avant et après. Le stress Chromium sur 5 000 opérations confirme l'ordre et le reflow à 390 px. Le regroupement et les formateurs ont été optimisés.
- Les métadonnées du schéma stable identifient les six garde-fous historiques et les différences de permissions avec la recette synthétique. Le workflow jetable reproduit les garde-fous et vérifie le refus d'une écriture sans en-tête compatible.
- Prochaine action : recréer le schéma stable complet à partir d'un export sans données, puis rejouer les parcours connectés et le retour arrière avec un vrai client V3.0.2. Finir la qualification de l'installation PWA et de Safari sur iPhone.
- [Critères de publication, preuves et procédure de reprise](docs/audit/V3_1_POLISH_RC1.md).

## Correctif V3.0.2 — formulaires tactiles

- Source : PR #45 fusionnée dans `develop` (`463ae1b4beafbf96fc47d4fc16972dd434a181ea`).
- Release depuis `main` : `work/v3.0.2-touch-input-release`. Correctif global des tailles de champs editables sur mobile/tablette sans bloquer le zoom manuel.
- Tests : `App integrity` sur la PR de développement et PR distincte de production ; seuls `index.html` et `css/touch-inputs.css` doivent être publiés à la racine Pages.
- Aucun changement dans les calculs, le backend ou les sauvegardes ; les snapshots restent inchangés.


## Correctif V3.0 — focus recherche Historique iOS

- Développement : `work/v3.0.1-history-ios-focus`, PR [#43](https://github.com/nishiosxn/budget-app/pull/43) fusionnée dans `develop` (`c300ff06d06f044513a8fb37698eb94659a8afe3`).
- Release : branche `work/v3.0.1-history-ios-release` issue de `main`, PR de release distincte vers `main` après App integrity, puis publication des fichiers CSS et HTML uniquement à la racine Pages.
- Correctif : champ `#historySearch` à 16 px sur les petits écrans pour prévenir le zoom automatique Safari, sans bloquer le zoom manuel ; aucune donnée financière ni schéma Supabase modifié.
- La préversion `/v3.0/`, le snapshot `/v2.8.1/` et les autres dossiers Pages demeurent inchangés.


## Publication — V3.0 Motion / UX

- Branche source : `work/v3.0-motion-ux` issue de `develop` (socle V2.9).
- PR d’intégration : [#40](https://github.com/nishiosxn/budget-app/pull/40), vers `develop`.
- Fonctionnalités : logo animé à progression fluide, écran de chargement unique, skeletons, transitions, compteurs, courbes interactives, meilleure lecture des abonnements. Les trois cartes supplémentaires d’accueil ont été retirées après retour utilisateur.
- Préversion validée par l’utilisateur le **17 novembre 2026** : https://nishiosxn.github.io/budget-app/v3.0/
- Dernier contrôle automatique avant la demande de publication : **App integrity réussi** sur `df65d2a61311991f2667ae2902618ff770ffe51b`, run [43981314800](https://github.com/nishiosxn/budget-app/actions/runs/43981314800).
- Authentification, écritures financières, synchronisation, RLS, migrations et sauvegardes Supabase inchangées par le lot V3.0.
- Livraison : PR #40 fusionnée dans `develop` ; promotion par PR de release distincte vers `main` avec CI **App integrity**, publication de la racine `gh-pages` et archivage de l'ancienne production V2.8.1 sous `/v2.8.1/`. Les préversions `/v2.9/` et `/v3.0/` restent intactes.
- Le déploiement de la préversion ne remplace pas des tests manuels de reprise d’une base ; aucune restauration de production n’est requise ici.

## État

- Dépôt : `nishiosxn/budget-app`
- Version du code : `V3.1`
- Branche de développement de référence : `develop`
- Production du code : `main` → V3.0.
- Publication : `gh-pages`.
- Version V2.6 publiée : https://nishiosxn.github.io/budget-app/v2.6/
- V3.0 publiée à la racine de GitHub Pages ; V2.8.1 conservée sous `/v2.8.1/`, préversions `/v2.9/` et `/v3.0/` conservées.
- Pour l'état exact de la branche temporaire, des PR et des checks, consulter GitHub plutôt que considérer ce fichier comme un journal de branches.

## Socle V2.5.1 à préserver

- Synchronisation cloud directe Supabase ; aucun cache financier persistant utilisé comme mode de travail.
- Baseline de session uniquement en mémoire.
- Fusion optimiste locale/cloud et conflits explicites sur les mêmes champs.
- Protection par `updated_at` et déduplication via les index `(household_id, legacy_id)`.
- Realtime, relance manuelle de synchronisation, authentification, invitations, RLS et administration existantes.
- PWA installable sans fallback financier hors ligne.
- Logo/icônes Smart Budget et interface V2.5.1 conservés.
- Les migrations V2.4/V2.5 déjà versionnées et appliquées restent inchangées.

## Workflow

Les branches permanentes sont `main`, `develop` et `gh-pages`. Les nouveaux lots partent de `develop` sur une branche temporaire `work/vX.Y-<lot>` ou `work/vX.Y.Z-<lot>`, avec Draft PR, **App integrity**, validation puis nettoyage après merge. Les versions validées sont conservées par tags immuables plutôt que par branches permanentes.

La branche historique `v2.5.1` sert de source à ce lot de migration. Après intégration validée et création du tag `v2.5.1`, elle pourra être supprimée avec les autres branches historiques.

## Lot précédent — V2.7 Stabilisation

- Branche : `work/v2.7-stabilization`
- Base : `develop`
- Objectif : stabiliser la V2.6 publiée avant promotion V2.7 : restauration des catégories, création d’épargne, sauvegarde/reset complets, picker couleur Paramètres, unités relatives, batching cloud sûr et alignement Git/Supabase.
- Critères d’acceptation :
  - montant réel directement cliquable ;
  - détail dépliable des opérations de chaque catégorie avec libellé, date, montant et payeur individuel ;
  - montant prévu directement cliquable ;
  - action individuelle « réel = prévu » en un clic quand elle est pertinente ;
  - actions secondaires regroupées derrière un menu `⋯` ;
  - suppression toujours confirmée ;
  - « Tout remplir » remplacé par un comportement sûr qui ne remplace pas un réel déjà saisi ;
  - « Tout vider » retiré du premier niveau visuel ;
  - lisibilité desktop/mobile améliorée, avec zones tactiles confortables ;
  - synchronisation et historique des ajustements inchangés ;
  - « Reste disponible ce mois » reste basé sur les montants réels du foyer ;
  - Répartition du mois affiche un solde personnel calculé à partir d’un solde d’ouverture mensuel et de l’attribution unique Baptiste / Anaëlle / À deux ;
  - solde d’ouverture éditable par personne sans être compté dans les revenus ;
  - aucune seconde notion de « compte débité/crédité » ;
  - dépenses « À deux » réparties 50/50 ; Baptiste ou Anaëlle = 100 % pour la personne choisie ;
  - épargne principale affichée sur le mois, avec cumul en secondaire.
- Exclusions : Historique et Suivi restent fonctionnellement inchangés ; les formules de budget prévues/réelles restent inchangées. Une table Supabase dédiée aux soldes d’ouverture a été ajoutée avec RLS par foyer.
- Validation prévue : `node --test scripts/validate-docs.test.mjs`, `node scripts/validate.mjs`, **App integrity**, puis validation visuelle utilisateur avant sortie du Draft.
- État : implémentation terminée sur la branche.
- Validation automatique : **App integrity** réussi sur le commit applicatif `c1a6f9fa4c39316ce337bdc17c8cbdf9d8886917`.
- Migration Supabase `v2_6_account_opening_balances` appliquée, ainsi que son ajout à la publication Realtime.
- Donnée initiale : solde d’ouverture Baptiste pour septembre 2026 = **108,18 €** ; Anaëlle reste non renseignée.
- Septembre Baptiste reconstruit depuis le relevé Boursobank en opérations détaillées : **1 073,64 € attribués en revenus**, **1 051,63 € attribués en dépenses**, solde final vérifié **130,19 €**.
- Catégorie `Aldi` archivée ; l’opération Aldi de 7,96 € est rangée dans `Courses` avec son libellé. Catégorie `Dons` créée pour Fondation de France.
- `Courses` : attribution **Baptiste** uniquement en septembre 2026, puis retour **À deux** à partir d’octobre.
- Erreur 403 Supabase sur les mises à jour de catégories corrigée : le moteur de synchronisation ne tente plus de réécrire la colonne `categories.type` lors d’une modification normale.
- Carte verte « Reste disponible ce mois » simplifiée : total foyer à gauche, reste réel Baptiste/Anaëlle à droite sur desktop et empilé proprement sur mobile.
- Catégories : petite flèche sur les catégories ayant des mouvements ; ouverture d’une liste locale des opérations du mois. Le payeur est lu sur chaque transaction, pas sur le total de la catégorie.
- Vérification live : l’opération Courses de **6,52 €** du 5 octobre est bien enregistrée individuellement avec Baptiste comme payeur.
- Validation utilisateur : autorisation explicite de publier V2.6 reçue après validation de la preview.
- Preview : https://nishiosxn.github.io/budget-app/previews/pr-23/
- Source applicative publiée : `3ed291c8912c601092d87cab8f6a0900378ba3f3`.
- Commit `gh-pages` de la preview : `d685e7b394a99f928828713edc3ce86d32b23227`.

## Lot courant — V2.8 Mobile UX

- Branche : `work/v2.8-mobile-ux`, issue de `develop`.
- PR brouillon : https://github.com/nishiosxn/budget-app/pull/30
- Périmètre : navbar tactile à cinq emplacements, bouton + flottant, ajout dépense/revenu via la modale existante, panneau de saisie mobile, date d'opération modifiable dans le mois choisi, accueil mobile réordonné, restauration du zoom natif.
- Exclusions : calculs financiers, données Supabase, migrations et publication en production.
- Vérification : `node scripts/validate.mjs`, check **App integrity**, tests visuels iPhone/Android/desktop et saisie d'une transaction de test sur un foyer non personnel.
- État : implémentation sur la branche ; **App integrity** réussi pour le SHA source `3aa0b465f0feee7c85529ecf03b458d4fe40ae09`.
- Preview publiée dans la branche `gh-pages` : https://nishiosxn.github.io/budget-app/v2.8/
- Commit de publication `gh-pages` : `5d14a322ee0c462db9d6d9b8bb0da799b110db61` ; copie de 38 fichiers applicatifs sans toucher à la racine ni aux snapshots.
- Les tests manuels responsive, le chargement public de la preview et les parcours authentifiés restent à valider.
- Important : la preview utilise le **Supabase de production** ; essais de saisie uniquement sur un foyer de test.

## Lot courant — V2.9 Historique et sécurité

- Branche : `work/v2.9-history-safety` depuis `develop` après fusion de la PR #30.
- Production actuelle : V2.8.1 ; le correctif de synchronisation de l'ordre des catégories a été fusionné (PR #35) et publié dans la racine et les previews actives.
- Incident du 16 novembre : les sauvegardes privées `incident_backup_20261116`, la restauration ciblée et les 6 protections d'écriture Supabase restent inchangées. Le client utilise `x-smart-budget-sync-version: 20261116-hf1`.
- Inclus : historique filtrable et triable, déplacement des opérations ponctuelles, et nouveau tableau d'abonnements et de récurrences en lecture seule dans l'onglet Catégories. Les boutons Modifier/Arrêter ouvrent les modales existantes.
- Exclu de ce lot : nouvelles migrations Supabase, import bancaire, réécriture de la synchronisation, synchronisation offline, sauvegardes automatiques par serveur.
- Tests : App integrity, tests des synthèses d'abonnements (budgets vs mouvements récurrents, actions non destructives), accessibilité et responsive. Préversion mise à jour sur `/v2.9/` avant validation utilisateur.

## Sauvegardes privées V2.9 — lot serveur

- Branche : `work/v2.9-private-backups` depuis `develop`, après fusion de la PR #34 (historique et abonnements).
- Trois migrations SQL enregistrées côté Supabase, fichiers sources alignés sur les versions réelles de migration : `20261116025347`, `20261116025548`, `20261116025626`.
- Schéma privé `smart_budget_backups`, avec contrôle du rôle `postgres` et droits `anon`, `authenticated`, `service_role` refusés ; RLS activée sans politique d'accès client.
- Instantanés des 8 tables, copie cohérente en une lecture MVCC, données archivées incluses. Rétention de 30 jours seulement pour les instantanés planifiés.
- Supabase Cron : tâche `smart-budget-financial-snapshot-every-6h`, horaire `17 */6 * * *` (UTC), active.
- Tests manuels réussis : snapshot #1 (`manual`) et #2 (`scheduled`) complets, 1 060 lignes dans 8 tables, aucune différence détectée avec l'état actuel. Les six garde-fous précédents restent activés.
- La récupération reste manuelle, en transaction contrôlée ; pas de fonction de restauration accessible à l'application. Les snapshots sont dans la même base et ne remplacent pas des sauvegardes externes.
- Runbook : [docs/BACKUP_RECOVERY.md](docs/BACKUP_RECOVERY.md).

## Exports chiffrés GitHub Actions — configuration en attente

- Branche de production `main` : PR #38 fusionnée, workflow `offsite-backup.yml` installé sans toucher à l'application V2.8.1.
- Backport infrastructure V2.9 : ce lot recopie le workflow, le guide Windows et les tests vers `develop`.
- Cron GitHub quotidien à 03:43 UTC, export PostgreSQL 17 de `public`, `smart_budget_backups`, `incident_backup_20261116` directement dans `age`, fichier `.dump.age` conservé 60 jours en artefact.
- La tâche n'exporte rien avant configuration par le propriétaire : `SMART_BUDGET_BACKUP_AGE_RECIPIENT` (variable GitHub) et `SMART_BUDGET_BACKUP_DATABASE_URL` (secret GitHub).
- La clé privée n'est pas transmise à GitHub ni à ChatGPT. Première sauvegarde externe encore à vérifier par un run et un déchiffrement local.
- Les sauvegardes internes (pg_cron) et six protections incident restent inchangées.

## Prochaine action

Faire passer les tests de la PR des sauvegardes, vérifier les avis de sécurité, et laisser la tâche Cron effectuer son premier lancement automatique. Réévaluer ensuite les exports chiffrés hors projet avant d'ajouter une restauration utilisateur.


## RC2 publique — qualification en cours

La [Release Candidate RC2](https://nishiosxn.github.io/budget-app/v3.1/rc2/) est publiée dans un chemin indépendant. L'accueil et les Catégories ont été vérifiés dans le navigateur public. Les commandes locales et formulaires modifient un état fictif temporaire. Authentification et synchronisation sont simulées, la dictée est désactivée. Le réseau applicatif est bloqué par CSP et l'origine opaque empêche l'accès au stockage parent. Aucun manifest ni service worker de démonstration n'est enregistré.

La recette de restauration exporte les schémas applicatifs public, auth, private et smart_budget_backups puis les restaure dans une base jetable distincte. Elle compare chaque ligne des huit tables par compte et empreinte. Les résultats se lisent dans le workflow Supabase du dernier commit. Cet exercice ne qualifie pas encore une instance indépendante ni la coexistence des clients réels sur le schéma stable exact.

### Essais physiques à effectuer

- Sur iPhone, vérifier Safari en portrait/paysage, le zoom à 200 %, les champs et le clavier, les graphiques tactiles et les menus.
- Sur PC, vérifier les cinq pages en clair/sombre et la navigation au clavier.
- La démonstration ne propose pas l'installation PWA ni la dictée. Ces essais exigent une préversion connectée isolée avec manifest et microphone autorisé.

### Portes encore ouvertes

- Copie fidèle de toutes les permissions par colonne, RPC et contraintes du schéma stable.
- Coexistence effective V3.0.2 / V3.1, cycle de promotion et retour arrière avec écritures postérieures.
- Idempotence distante des confirmations Assistant après coupure réseau.
- Installation PWA, reprise et dictée sur environnement connecté isolé.

La publication en production demeure déconseillée. Le lien de démonstration permet dès maintenant les essais visuels et les modifications temporaires fictives.


## RC2 — maquettes finales validées

- Catégories repliables avec crayon uniquement dans les détails, formulaire complet et édition directe d’une opération, identifiant conservé ; récurrence modifiée uniquement pour le mois sélectionné.
- Formulaires rentrée/dépense : montant central, boutons moins/plus latéraux, surfaces et sélecteurs harmonisés, annulation explicite.
- Qualification technique connectée distincte ; publication exclusivement RC2 isolée après tests. Production V3.0.2 inchangée.


### RC2 — remplissage rapide et réinitialisation validés

Coche à gauche du crayon, alignement immédiat lorsque le réel est inférieur au prévu, confirmation lorsque le réel dépasse le prévu. Au montant exact, la flèche de réinitialisation ouvre deux choix : retirer les ajustements automatiques identifiés par `rc2QuickFill` (si présents), ou ramener le réel du mois à zéro par ajustement comptable sans supprimer l’historique. Annulation ciblée sur les opérations concernées, contrôle du foyer et du mois. La validation statique est désormais exécutée avant publication isolée.


### RC2 — vérification visuelle finale

Le commit 7f5cfb9 a six workflows verts et sa provenance est vérifiée sur gh-pages. Inspection des huit captures Chromium des catégories ouvertes et de l’éditeur (390/1440 px, clair/sombre) : boutons contenus dans la catégorie, aucune collision entre crayon et réinitialisation. Deux corrections ciblées en découlent : bouton principal violet en clair également, notification d’annulation non superposée à une modale. Le test du remplissage/remise à zéro utilise désormais une catégorie vide fictive déterministe pour exercer systématiquement la confirmation. Recette du nouveau commit requise avant publication de ce correctif, production inchangée.


### RC2 — correction du périmètre de réinitialisation

Deux choix visibles seulement : Annuler / Réinitialiser. Réinitialiser retire uniquement le dernier remplissage automatique de la catégorie du mois affiché, en conservant les opérations manuelles et les autres ajustements, ainsi que le prévu. Si aucun remplissage automatique n’existe, la coche est inactive à 100 %. Pas de remise à zéro globale depuis cette action. Contraste de la croix corrigé au survol. CI et publication isolée à requalifier.


### RC2 — requalification de la remise à zéro locale

09487b0 : validation statique, Lighthouse et Supabase isolé réussis ; les trois workflows navigateurs/publication ont échoué sur le contrôle combiné couleur/notification avant le test du pop-up. Renforcement des sélecteurs, masquage immédiat de la notification pendant les modales, comparaison directe au token de couleur (élément visible), assertions distinctes avec valeurs diagnostiques. Contrôles de deux boutons et contraste au survol dans les deux thèmes à 390/1440 px, annulation sans mutation, reset du dernier remplissage seulement et préservation de sentinelles d’autres mois/catégories. CI du correctif requise.


### RC2 — requalification de l’état de survol

Le commit a685520 passe les contrôles d’intégrité, Lighthouse et Supabase. Les trois navigateurs atteignent la vérification des deux boutons du reset, puis échouent sur la nuance exacte du fond de croix à 390 px (fond normal 240/241/238 plutôt que 244/245/241, texte sombre correct). Règles explicites hover/active/focus-visible sans transition, test de contraste minimum 4,5:1 en tous états, déplacement réel du pointeur et attente de l’état hover et des couleurs exactes sur desktop. Captures avant/après survol dans les deux thèmes ; maintien des tests de reset ciblé. Aucune modification du moteur financier.


## V3.1 — Finalisation technique (04/12/2026)

- Branche `work/v3.1-finalisation` issue exactement de `75f2a9028173e35e5919aecf0313878021fd0cea` ; RC2 visuelle figée sur `work/v3.1-polish`.
- Base vérifiée : six workflows réussis : 47363006883, 47363021029, 47363021005, 47363020976, 47363020951, 47363020992. Ces preuves ne qualifient pas les changements futurs.
- Cadrage et audit documentaire initial effectués ; aucun correctif applicatif ni migration exécutés. Assistant local sans fournisseur Gemma configuré ; idempotence distante et écarts de permissions encore ouverts selon le dossier RC1. La restauration jetable ne valide pas à elle seule une reprise réelle.
- Ne modifier ni main, ni develop, ni gh-pages, ni le backend hébergé. Données fictives exclusivement, aucun secret versionné, aucun frais, aucune refonte. Pas de publication production sans autorisation explicite.

### Portes de validation

- [ ] T1 Synchronisation : auditer stockage, cloud-save.js, cloud-sync-v25.js, cloud-realtime.js ; tester deux appareils, modifications concurrentes, suppressions, déconnexion/reconnexion, changement de foyer, coupure avant/après accusé serveur, retries et récurrences. Aucun écrasement silencieux ni doublon.
- [ ] T2 Supabase : comparer les seules métadonnées du schéma stable aux migrations jetables : RLS, droits par colonne, RPC, contraintes, rôles, Realtime et six triggers historiques. Tester anon, membre, invité, autre foyer, client obsolète. Valider migrations et rollback exclusivement sur base jetable, coexistence V3.0.2/V3.1.
- [ ] T3 Sauvegardes : vérifier sauvegardes internes des huit tables et exports hors site chiffrés ; restauration fictive intégrale en instance distincte, empreintes, centimes, IDs, archives et relations. Import invalide, interruption, sauvegarde préalable, rapprochement des écritures postérieures. Pas de restauration globale automatique ni clé privée dans GitHub.
- [ ] T4 Gemma : sélectionner un fournisseur gratuit compatible confidentialité, sans activation payante. Modèle limité à une intention structurée, jamais SQL ou mutation directe. Aucune clé serveur côté client, aucun historique complet ni identifiant réel transmis. Authentification et contrôle du foyer, schéma strict, liste autorisée d'opérations, centimes entiers, dates/catégories validées, confirmation par les formulaires RC2. Idempotence distante, timeout, limitation de débit, refus des sorties invalides, fallback local. Simuler fournisseur en CI ; test réel uniquement sur données fictives.
- [ ] T5 Non-régression : comparer CSS/HTML/icônes à RC2, captures 390/1440 px clair/sombre, Chromium/WebKit, clavier, focus, zoom, Lighthouse et parcours métier. PWA et dictée sur environnement connecté isolé ; distinguer émulation et appareil physique.
- [ ] T6 Livraison : vérifier références de rollback V3.0.2 (docs/V3_0_2_ROLLBACK.md), procédure de promotion et retour arrière avec écritures postérieures, preuves CI du dernier SHA. Aucune promotion sans autorisation.

Prochaine action : T1, analyse du code et tests reproductibles sur données fictives. Ne déclarer aucun lot achevé avant preuves d'exécution. La branche visuelle et la démo RC2 restent intactes.


### T1 — sécurisation client de la synchronisation (07/12/2026)

- Base RC2 : 5ef201fe8d3c703b4b99531d6dbab7e09b5b99c6, six workflows verts. Fusion de base 3c161f3243880150f500c37ea8bc6821a6f7600d ; documentation T1–T6 conservée.
- Risques constatés : écrasement par lecture tardive ou changement de session ; rebasing sur données distantes non intégrées ; interruption d'une séquence de mutations ; lecture tronquée au-delà de la limite serveur ; solde d'ouverture en upsert sans verrou optimiste ; choix de conflit devenu obsolète.
- Corrections : contexte utilisateur/foyer/époque, vérification après chaque attente, séquence de lecture et empreinte locale, pagination par clé stable et total exact, refus des identifiants incohérents, verrou optimiste et reprise avec ID stable, rebase sur l'intention locale envoyée, validation fraîche du conflit, Realtime différé sans abandon des événements pendant un push, reconnexion et blocage de déconnexion avec modifications en attente, soldes d'ouverture conditionnés à la version et au montant précédent.
- Tests : `node --test scripts/t1-sync.test.mjs` (22 scénarios), `node scripts/validate.mjs`. Deux sessions JS indépendantes, serveur simulé en mémoire, aucun accès réseau ni aucune donnée réelle. Les 22 scénarios ont été exécutés avec les sources exactes au commit 8b8ba8e1b302ddb41b643aee925e2cbcee0cfa8c et ont réussi dans un harness JS isolé. La CI Node sur le dernier commit est une preuve distincte à relever.
- Limites : les écritures multiligne ne constituent pas une transaction SQL atomique ; la reprise idempotente et les conflits explicites protègent le client, mais les contraintes uniques, le changement de version serveur et les politiques réelles doivent être qualifiés en T2. Le chargement paginé n'est pas un snapshot SQL atomique. Le mode cloud-only ne persiste pas les données financières non acquittées après fermeture forcée ; l'avertissement navigateur n'est pas une garantie. L'import/restauration destructive et la reprise post-incident restent T3. Les appareils physiques, PWA et tests de parcours complets restent T5.
- Ne pas déclarer la qualification T1 intégralement acquise avant CI verte et vérification connectée isolée des hypothèses serveur. Aucun déploiement, accès au Supabase hébergé ou modification de RC2 publique.

Prochaine étape : confirmer la CI T1, puis T2 (métadonnées et schéma exacts, contraintes, RLS, versions et coexistence sur environnement jetable). 


### T2 — audit et qualification Supabase jetable (07/12/2026)

- Base T1 : 81a8c2dc82784a22e4d2031c8f554ea93a5dd3d0, CI 47862313416 verte (22 scénarios et 3 tests financiers). V3.0.2 stable épinglée à e2072063b30712ffcd1a27dc1f6adffce0d27965. RC2 publique inchangée à 5ef201fe8d3c703b4b99531d6dbab7e09b5b99c6.
- Lecture seule des catalogues système Supabase hébergés et avis de sécurité ; aucune consultation de lignes financières/auth, aucun DDL/DML, aucune migration, aucun changement de configuration ni de production.
- [Catalogue T2](scripts/t2-security/catalog.json) : onze tables publiques avec RLS active, 32 politiques, 62 contraintes, 25 index non adossés à une contrainte, 41 entrées de privilèges par colonne supplémentaires aux droits de table, 12 déclencheurs dont les six guards historiques, sept tables publiées pour Realtime. Les 18 fonctions recensées incluent 12 définitions reproduites pour T2 ; les six RPC hors périmètre (ancien auto-enable et pilotes Assistant/quota) sont inventoriés par leurs ACL, pas exécutés/reconstruits. Toutes les six sont interdites aux rôles anon/authenticated/PUBLIC. Le schéma T2 n'est pas un export complet du projet.
- [Schéma jetable](scripts/t2-security/schema.sql) reconstruit uniquement à partir des définitions et permissions de catalogue ; parité exacte vérifiée dans la CI, avant durcissement. L'ancienne fixture reconstruite autorisait le RPC historique create_household et ne reproduisait pas les droits de colonnes : elle ne constitue pas une preuve de parité.
- Historique : 24 migrations hébergées, 14 fichiers versionnés correspondant par nom ; quatre noms partagés ont des timestamps différents (déduplication V2.5, deux soldes V2.6, alignement V2.7). Dix migrations hébergées absentes du dossier versionné : quatre incident novembre, six pilotes Assistant/quota. Ne pas relancer globalement les migrations ; inventaire non destructif et rapprochement nécessaires avant promotion. Préserver les six guards, les instantanés historiques et les données de pilotes.
- [Durcissement candidat local](scripts/t2-security/candidate-hardening.sql) : FK composite transaction/récurrence sur le même foyer, validée sur données fictives ; retrait des privilèges SQL TRUNCATE/REFERENCES/TRIGGER superflus sur les soldes de départ ; identifiants du solde (foyer/mois/personne) immuables par UPDATE, upsert stable de la même clé conservé. Les défauts de liaison et de déplacement de clé ont été reproduits sur le schéma identique avant correction ; TRUNCATE a été exécuté uniquement dans une transaction jetable annulée. La Data API REST n'expose pas directement TRUNCATE. Aucun patch de production ni migration à appliquer automatiquement.
- [Tests T2](scripts/t2-security/connected.test.mjs) : cinq groupes de recette réels sur Supabase CLI 2.90.0 local (Auth, RLS REST, invitations consommées, autres foyers, ACL colonne, refus anciennes versions sur six tables, clés uniques sous concurrence, verrouillage optimiste, deux clients sur le vrai PostgREST, perte de réponse et retry, archives/récurrences/centimes, pagination, Realtime entre deux foyers). Les deux moteurs de synchronisation sont les sources exactes, via un adaptateur HTTP de test, pas une exécution navigateur complète du SDK.
- Preuves : première CI T2 47873094890 (3/3), code qualifié final 8ab3108f2c881e011f8e06a3e5c2939a69b8496b, T1 47873754472 verte, T2 47873754526 verte (5/5, aucune défaillance). La première CI T1 du lot signalait une URL PostgreSQL locale fictive au détecteur de secrets ; validation structurée des champs URL corrigée, détecteur inchangé. L'ERROR de permission dans les logs T2 est une assertion négative attendue après révocation.
- Advisors : quatre infos RLS sans policy pour tables privées/serveur (accès direct non prévu) ; trois RPC SECURITY DEFINER autorisés aux utilisateurs authentifiés par conception, contrôles d'identité/propriétaire vérifiés ; search_path mutable du guard historique à durcir ultérieurement sans modifier sa logique ; protection des mots de passe compromis désactivée, aucune option payante activée.
- Porte de promotion ouverte mais bloquants non levés : la version stable lit seulement 999 opérations actives sur 1 205 (limite PostgREST incluant les archives), V3.1 lit 1 205/1 205. Aucune écriture du client stable sur cet historique tronqué n'a été tentée. Coexistence fonctionnelle prouvée pour le parcours ordinaire, pas une garantie de sécurité sur les grands foyers ; les anciens upserts de soldes ne portent pas le CAS T1. Prévoir une transition contrôlée : compatibilité lecture complète de l'ancienne version ou blocage sûr de ses écritures/obligation de mise à jour avant promotion, sans affaiblir les guards. Les lots multi-lignes ne sont toujours pas atomiques ; tests réels de reprise réussis pour les scénarios exercés, pas une preuve d'atomicité générale.
- Statut : T1 validé en simulation et hypothèses serveur principales confirmées sur Supabase jetable ; T2 audit et recette isolée validés. Durcissements candidats non appliqués et coexistence intégrale encore conditionnée. Ne pas promouvoir V3.1 avant décision explicite et qualification de ces conditions. T3 seul est la prochaine étape : sauvegardes/restauration jetables et rapprochement des écritures, pas d'accès aux sauvegardes réelles ni restauration hébergée. T4-T6 non commencés.


### T3 — sauvegardes et récupération isolées (07/12/2026)

- Base 86b04fb962679be63822e63467f9e168d3a79e2f : T1 47874347810 et T2 47874347701 verts. Aucun accès aux données hébergées, aucune restauration réelle, aucune migration ou publication.
- Audit des trois migrations privées V2.9 : instantané cohérent des huit tables par une seule instruction MVCC, archives comprises ; rôle postgres exclusivement ; purge des seules sauvegardes planifiées achevées de plus de 30 jours ; prévisualisation des écarts en lecture seule. La planification est définie toutes les six heures ; l'exécution effective du cron hébergé n'a pas été vérifiée.
- Audit de l'export externe : flux pg_dump PostgreSQL custom directement chiffré par age v1.3.2, rétention 60 jours, pas de dump en clair sur le runner. Dernier job planifié vérifié via métadonnées uniquement : 47839015642, succès et artefact chiffré présent (7 462 669 octets, non expiré). Aucun téléchargement, déchiffrement ou lecture des sauvegardes réelles. Garde explicite main ajoutée au workflow sur la branche de travail uniquement, jamais déclenché.
- Correction applicative : validation des fichiers JSON, montants en centimes, dates, identifiants dupliqués, références, clés invalides et soldes ; absence de soldes distincte d'un solde nul. Import cloud et migration historique via installPreparedState bloqués en écriture : prévisualisation seule, pas de remplacement destructeur non atomique. Import local maintenu. La réinitialisation volontaire du foyer est une action distincte, non modifiée ; son atomicité reste à traiter avant promotion.
- [Recette T3](scripts/t3-recovery/connected.mjs) : source Supabase CLI jetable, seconde instance PostgreSQL 17.6 dans un conteneur réseau désactivé, schéma exact T2 et identités Auth fictives préprovisionnées. Export chiffré et déchiffrement dans la mémoire de test, mauvais destinataire, archive tronquée, pipeline interrompu, restauration des huit tables, historique privé et marqueur d'incident fictif. Vérification SHA-256, comptes, centimes, identités et archives ; rapprochement des écritures postérieures à l'instantané, sauvegarde préalable, rejet d'une cible divergente, atomicité après erreur et fermeture de connexion, contrôle des triggers, RLS et répétition idempotente. Les scripts sont des outils de recette jetable, pas une procédure à lancer en production.
- Preuves : 13 tests statiques et import réussis ; première CI 47875601081 arrêtée sur option pg_restore manquante, seconde 47876064451 sur disponibilité temporaire du serveur cible, sans perte de données ; correctifs ciblés. Code qualifié 9903006be60de37743161124d35eec0c55a45983 : T1 47876568464, T2 47876568444 et T3 47876568510 verts.
- Limites : les exports externes existants excluent Auth, Storage, configuration externe et schémas non sélectionnés ; la récupération des huit tables suppose la disponibilité des identités Auth et la reconstruction des permissions, fonctions et schéma exact. Les fichiers d'archive utilisent --no-owner --no-acl : ne pas les restaurer directement sur un projet vierge ou hébergé. Pas de preuve de déchiffrement de l'archive réelle par la clé privée utilisateur. La recette ne couvre pas la totalité des données du projet ni une perte totale des comptes Auth. Les écritures postérieures nécessitent une source complète encore disponible ; ne pas promettre un RPO nul en cas de perte totale. Le test d'import utilise les fonctions de validation extraites, pas une recette navigateur exhaustive.
- Statut : T3 validé en environnement fictif isolé. Tous les blocages T2 sont maintenus : transition V3.0.2 grands foyers et upserts anciens, rapprochement des migrations, durcissements SQL candidats non appliqués, confirmation de restauration réelle privée avant promotion. T4 est la seule étape suivante : Assistant Gemma, confidentialité, confirmation et idempotence, sans fournisseur payant ni donnée réelle. T5/T6 non commencés.


### T4 — assistant local et pilote Gemma (07/12/2026)

- Base 1f53e110906658a8906fadf3f68312f88aaa0172 : T1 47877016092, T2 47877016430 et T3 47877016152 verts.
- [Contrat et choix Gemma](docs/ASSISTANT_WORKFLOW.md) : API gratuite distante écartée, modèle embarqué expérimental uniquement pour une catégorie d'une intention locale structurée. Validation stricte, fallback local, aucun secret, aucune écriture directe du modèle, aucun changement de backend.
- Garde de confirmation en mémoire à usage unique, liée à l'utilisateur/foyer/époque/empreinte/mois; expiration 2 min; vérification au clic final des formulaires existants. Identité stable pour les nouvelles opérations/catégories confirmées. Dictée explicite, limite 90 s, invalidation des réponses et arrêt au changement de contexte.
- [Tests T4](scripts/t4-assistant/safety.test.mjs) : 11 tests d'intention et de sécurité avec la suite existante. [Parcours navigateur](scripts/t4-assistant/browser.test.mjs) : ouverture sans écriture, confirmation unique, doublon, changement concurrent, changement de foyer, démo sans accès réseau. Une première CI signalait le nom de fonction interne cancel en double; renommage effectué sans modifier le validateur.
- Dernier commit de code 0af3039bc1e848d2ef66cd230dd1423473475fa6, relevé CI :
  - T4 — Assistant isolé : in_progress — run 47879549799.
  - T1 — Synchronisation isolée : réussi — run 47879549994.
  - T4 — Gemma local expérimental : in_progress — run 47879550406.
  - T2 — Supabase jetable : réussi — run 47879549897.
  - T3 — Restauration jetable : réussi — run 47879549859.
- Chromium et contrats T4 confirmés verts sur ce commit; toute recette en cours au relevé reste à confirmer dans ses journaux. Le modèle réel reste expérimental, les fichiers de poids ne font pas partie de la livraison web. La dictée réelle sur appareils physiques, la qualité de classification et le provisionnement sans coûts restent à qualifier. Les transferts arbitraires et les lots ne sont pas pris en charge.
- Production main, RC2 publique et Supabase hébergé non modifiés. Blocages T2/T3 intégralement conservés, aucune autorisation de promotion. Avant T5, vérifier les résultats complets T4, consigner le statut réel du pilote et n'activer Gemma que si le déploiement d'actifs et la sécurité sont validés. T5/T6 non commencés.


#### Clôture des vérifications T4 (07/12/2026)

- CI 47879550406 : poids et empreintes conformes, échec du chargement de la distribution web non autonome. La CI diagnostique 47881387177 a confirmé l'absence de résolution de onnxruntime-common. Correctif minimal : distribution Transformers.js autonome, fichiers locaux obligatoires et poids externes ONNX, diagnostics détaillés limités à la recette loopback fictive.
- CI Gemma 47881548141, commit db7b197f57be9972f769356b649a65d05cfd99f5 : **succès de l'inférence réelle** (11 114 ms, 801 090 048 octets de poids, zéro requête externe pendant l'inférence). La sortie du modèle n'est pas un choix JSON valide : elle est rejetée. Test réel avec fichiers du modèle indisponibles réussi, brouillon inchangé, zéro requête externe. Ne pas assimiler ce succès technique à une validation de qualité de classification. Aucun poids publié, Gemma reste expérimental et désactivé par défaut.
- CI 47879549799 : contrats 11/11 et Chromium verts, WebKit annulé pendant le téléchargement des dépendances système, avant le test applicatif. Remplacement de l'installation par l'image Playwright officielle 1.55.0-noble. CI 47881962596 : correction de l'exception Git safe.directory limitée au checkout jetable; aucune désactivation globale de la protection. CI 47882182076 au commit 7462a2679f72b01b74dc6637b53c2a1b380c1a67 : **contrats 11/11, Chromium et WebKit réussis**, scénarios inchangés (confirmation, doublons, contexte périmé, changement de foyer, zéro réseau externe).
- T4 : parcours et protections de l'Assistant local validés, exécution locale Gemma et fallback vérifiés; qualité de classification Gemma et déploiement des actifs sur appareils réels non qualifiés. Aucun abonnement ni secret API. Aucune modification du backend hébergé, des données ou de la RC2 publique. Les blocages T2/T3 sont maintenus. T5 non commencé; toute suite nécessite une demande distincte.


### T5 — recette finale isolée (07/12/2026)

- Base d7fd2a0, quatre CI vertes. [Bilan T5 détaillé](docs/T5_RECIPE.md) : neuf passes Unslop, captures réellement inspectées, matrice responsive, PWA, Lighthouse rendu et preuves. Correctifs limités : garde de transition candidate, suspension de la réinitialisation cloud non atomique, microcopy et clavier PWA, recette Lighthouse exacte et robustesse de reconnexion WebKit.
- Commit technique e5afc1059e6b2261d4860d87c63f938d04b8ae6a : six CI réussies (T1 47888765711, T2 47888765582, T3 47888765650, T4 47888765769, T5 visuel/PWA 47888765733, T5 Lighthouse 47888765676). T1 22/22, finance 3/3, T2 6/6 groupes, T3 14/14 et restauration/reset jetables, T4 11/11 et navigateurs. Lighthouse médian 72/100 performance et 100/100 accessibilité sur le tableau de bord fictif réellement rendu. Les anciens scores 99/82 étaient invalides (CSP et CLI). CLS 0,120 et LCP 5,41 s sur profil simulé ; pas de régression de score.
- Les six guards historiques restent actifs, transition ancienne version bloquée en test après gate ; procédure de reset administrative atomique validée en test, aucun reset cloud utilisateur réactivé. Conditions T2/T3 toujours obligatoires avant promotion ; aucune migration/connexion hébergée ni publication. T6 non commencé.


### T6 — préparation de publication (07/12/2026)

- Base 92f56bc, les six CI 47889867975 / 47889867920 / 47889868088 / 47889867934 / 47889868030 / 47889868034 vertes. Code applicatif T5 inchangé.
- [Dossier T6](docs/V3_1_RELEASE_RUNBOOK.md) : SHA source/Pages/RC2, procédure de maintenance et transition, rapprochement hors ligne des migrations, sauvegardes et récupération, recette physique, séquence de publication sous autorisation, rollback sans perte des écritures confirmées.
- Simulation des vrais manifestes Git réussie : 46 fichiers stables et 57 candidats, 703 chemins non applicatifs préservés, racine restaurée à l'identique, 14 fichiers SQL historiques inchangés. Comparateur ledger testé en mémoire sur métadonnées fictives 24 entrées / 4 écarts / 10 hors dépôt, jamais d'autorisation d'application automatique.
- Nouveaux tests T6 (dd0feb4a) : simulation d'arbres Git via index jetable, freeze et reprise gate génération compatible sur Supabase jetable, tests ledger ; au relevé aucun run push n'est encore remonté par GitHub. Validation CI T6 et test SQL combiné non confirmés ; ne pas considérer terminés avant preuves. Aucun changement de code applicatif ni migration hébergée.
- Dernière archive hors site metadata 47839015642 / 16069105451 non expirée ; déchiffrement privé récent, inventaire Auth et parité réelle restent à confirmer. Aucune donnée réelle consultée, aucun déploiement, aucune fusion, aucun changement de main/gh-pages/Supabase. NO GO publication. Prochaine étape : clôturer CI T6 puis préflight lecture seule et recette physique distinctement autorisés ; demander accord de mise en production seulement après les portes complètes.


#### Actualisation T6

- CI 47904897858 : 5/5, reconstruction Git exacte et audit général réussis. CI SQL 47904897836 et 47905498170 : transition T5 réussie ; corrections de test ENOBUFS et code ACL service_role 42501. Aucune modification du backend ni assouplissement des droits. Dernier code de recette b92a287b8725a0eeaf8f4559aec9f0be6f692da3 ; résultats et liens au dossier T6, nouvelle [CI SQL](https://github.com/nishiosxn/budget-app/actions/runs/47906017952). Tous les résultats non terminés restent bloquants. NO GO publication.


#### Clôture recette T6

- Base c3054cf : six CI réussies, T2 47906017952 refusé par CAS de solde devenu périmé dans l'adaptateur de test. Quatre lignes ajoutées au seul test connecté pour recharger le solde acquitté ; commit 54edfda4c441e60ffdce604093833fe19f323c99.
- Rollback SQL 47918701409 : 6/6, six guards, huit tables intactes pendant gel, legacy bloqué, reprise V3.1 et 1 205 transactions actives sans doublon. Rollback Git 47918701201 : 5/5. Dernière non-régression globale à confirmer dans les journaux ; T6 rollback validé. [Preuves et portes](docs/V3_1_RELEASE_RUNBOOK.md).
- NO GO production : préconditions A–F maintenues, aucune intervention hébergée ni publication. Prochaine action : accord explicite pour préflight lecture seule et recette physique, puis décision de publication distincte une fois toutes portes satisfaites.


### Verdict final T6

Les sept workflows de 54edfda4c441e60ffdce604093833fe19f323c99 sont terminés et réussis : T1 47918701181, T2 47918701409, T3 47918701153, T4 47918701195, T5 visuel/PWA 47918701190 (Chromium et WebKit, tous les tests passés), T5 Lighthouse 47918701481, T6 47918701201. La non-régression précédemment en cours est désormais confirmée. T6 clôturé en environnement jetable, sans nouvelle modification applicative. Toutes les préconditions A–F avant production demeurent obligatoires, notamment lecture seule du catalogue/ledger, vérification privée de la sauvegarde et de la clé, récupération Auth, recette physique fictive, décision sur reset suspendu et Gemma désactivé, fenêtre de maintenance, scripts ciblés validés et autorisation explicite. NO GO production ; aucune publication.


### Promotion V3.1 autorisée — 09/12/2026

L'utilisateur autorise explicitement la promotion du code qualifié aa25619 vers main et la racine Pages, avec le Supabase actuel. RC3 abandonnée (branche préparatoire conservée sans publication). Sauvegarde du 08/12 déchiffrée et lue intégralement par l'utilisateur (code 0), sauvegarde interne récente 8/8. Recette physique préalable supplémentaire renoncée ; reset cloud suspendu et Gemma désactivé. Aucun transfert, reset ou restauration globale. Intégration par PR protégée ; aucune écriture hébergée ni publication effectuée à ce stade. Les historiques divergents de develop restent accessibles dans Git. Avant promotion effective, vérifier le gel, la neutralisation du pilote distant et les scripts de transition, puis contrôler la parité des fichiers publiés et l'intégrité de la base.

- PR #59 fusionnée dans develop après App integrity (48281236530), commit 63e564de387a445e07a395ab54aec8c83c6188c3. Arbre applicatif identique à aa25619. PR de release distincte vers main ; le déploiement Pages reste une opération séparée.


### Publication officielle V3.1 — 09/12/2026

- Autorisation explicite utilisateur : même Supabase, aucune RC3 ni nouveau projet, reset cloud suspendu, Gemma désactivé, renonciation à la recette physique préalable supplémentaire. Sauvegarde externe 48086909286 vérifiée par l'utilisateur (décryptage et lecture intégrale code 0), sauvegarde interne récente.
- Source qualifiée aa25619dc33bf916ac92a6a6d9597250e2832f47, sept CI vertes. PR #59 vers develop (App integrity 48281236530), fusion squash 63e564de387a445e07a395ab54aec8c83c6188c3. PR #60 vers main (App integrity 48281576172), fusion squash 215065ee3cf602cc2a3c761a118d34cc13030b5b. Arbre source main identique à aa25619 sauf workstate.md.
- Deux interventions SQL ciblées autorisées sur le projet budget-foyer existant : v3_1_release_maintenance_and_targeted_guards puis v3_1_release_resume_compatible_client. Gel des six tables, instantané manuel 96 (09/12 10:31:25 UTC, huit tables conformes), validation de la FK composite des récurrences, identité immuable des soldes, retrait TRUNCATE/REFERENCES/TRIGGER du rôle authenticated sur les soldes. Neutralisation des quatre droits EXECUTE service_role des anciens endpoints pilote (trois écritures et réservation quota), sans suppression de leurs définitions ni de données. Aucune migration historique rejouée. Six déclencheurs historiques préservés et nouveau gate compatible 20261116-hf1 + v31-t1 avec search_path vide. Pas de modification Auth ni de restauration.
- Publication racine Pages 1171a29d54be981daca52f559d096240b29be406 sans force-push, 57 fichiers applicatifs identiques, 703 autres fichiers préservés, RC2 inchangée. CI Pages 48282092282 (build/report/deploy réussis). [Contrôle HTTPS indépendant](https://github.com/nishiosxn/budget-app/actions/runs/48282298123) : 57/57 fichiers réellement servis identiques à aa25619, racine sans query et client versionné vérifiés, RC2 intacte.
- Vérification finale 09/12/2026 10:34:18 UTC : 8/8 tables strictement identiques à l'instantané 96 (aucun ajout/suppression/modification), 0 membres/créateurs orphelins, 8/8 RLS, 6/6 guards historiques, contrainte et trigger ciblés actifs, 0 droits pilote révoqués encore accessibles au service_role. Reprise V3.1 effective. Les données acquittées sont préservées ; les écritures anciennes sont bloquées. Aucune connexion au compte personnel ni transaction de test réelle ; vérification utilisateur de la session/affichage/synchronisation sur appareil nécessaire. La récupération intégrale Auth reste non qualifiée en cas de perte du projet, et les écritures locales non acquittées ne sont pas garanties.
- La preuve est conservée sur la branche de release après fusion, sans nouvelle modification de main ni de gh-pages. Production officielle : https://nishiosxn.github.io/budget-app/.
