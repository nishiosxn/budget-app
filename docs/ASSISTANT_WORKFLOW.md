# Méthode de travail hybride

Cette méthode reprend de GamePanel les lots courts, les checkpoints, les PR et les tags, avec un tronc `develop` et une branche de publication adaptés à Budget foyer.

## Branches et versions

| Référence | Rôle | Durée |
| --- | --- | --- |
| `main` | Code validé de production ; V1 au moment de la migration | Permanente |
| `develop` | Intégration de la future V2 ; V2.4.1 au moment de la migration | Permanente |
| `gh-pages` | Site publié, racine de production et previews | Permanente |
| `work/vX.Y-<lot>` | Un lot isolé depuis `develop` | Temporaire |
| `work/vX.Y.Z-<lot>` | Même convention pour un correctif | Temporaire |
| `vX.Y[.Z]` (tag) | Commit source validé, identifié de façon immuable | Conservé |

Exemples : `work/v2.6-navigation`, `work/v2.5.1-workflow`. La version dans le nom indique le lot cible, pas une release déjà livrée. Un lot documentaire peut garder la version du code existante. Ne pas créer une nouvelle branche permanente à chaque version.

Une preview est une publication web ; elle ne remplace pas un tag source. Un cache (`budget-foyer-v2.4`) ou un schéma (V5) a son propre cycle et ne doit pas être renommé mécaniquement avec la version de l'interface.

## Cycle d'un lot

1. Lire `AGENTS.md` et `workstate.md`. Examiner `git status`, les branches distantes et les PR ouvertes. Actualiser `origin/develop` et choisir une base sans écraser un travail local.
2. Créer la branche du lot depuis `origin/develop`, sauf continuation explicite d'un travail existant. Écrire objectif, critères d'acceptation et exclusions dans le workstate.
3. Ouvrir une **Draft PR vers `develop`**. Indiquer changements attendus, tests prévus, risques et éventuelle preview. Faire des commits cohérents et des checkpoints lisibles.
4. Implémenter, exécuter `node scripts/validate.mjs`, compléter les tests ciblés et mettre à jour documentation et changelog. Pour le contrôle documentaire, exécuter aussi `node --test scripts/validate-docs.test.mjs`.
5. Si une preview est demandée, appliquer la checklist ci-dessous. La validation utilisateur des changements fonctionnels/visuels et le check **App integrity** sur le dernier commit précèdent la sortie du brouillon.
6. Passer la PR en revue, puis fusionner vers `develop` dans le cadre de la livraison autorisée, en respectant les protections. Une Draft PR n'est pas une autorisation de merge automatique.
7. Mettre à jour la continuité du projet. Supprimer la branche temporaire du lot après merge lorsque rien d'utile n'en dépend. Pour une fusion squash, vérifier l'état merged de la PR et l'absence de nouveaux commits sur la branche ; `git branch --merged` seul ne suffit pas.

Pour synchroniser une branche avec `develop`, privilégier un merge si elle est déjà partagée. Ne pas réécrire son historique sans accord. Les branches historiques et les PR déjà ouvertes continuent leur cycle actuel ; ce changement ne les renomme ni ne les fusionne.

## Jalons et release

Après validation d'un jalon, une décision explicite peut autoriser un tag annoté `vX.Y[.Z]` sur le SHA source validé. Vérifier d'abord que le nom est libre localement et à distance, puis enregistrer SHA, validations et URL de preview/release. Un tag sur `develop` peut désigner un jalon de preview ; il n'indique pas à lui seul une mise en production. Ne jamais créer un tag à partir d'une preview non vérifiée.

La sortie en production utilise une PR distincte `develop` → `main`, avec tests, notes de release, migrations éventuelles et plan de retour arrière. Après validation et merge, la publication de la racine Pages est une opération distincte. Un tag de release référence le commit livré ; il reste immuable. En cas d'erreur, utiliser un nouveau correctif/tag, jamais déplacer l'ancien. Aucun tag n'est créé rétrospectivement pendant la migration du workflow.

## Publication GitHub Pages

Le workflow `.github/workflows/validate.yml` contrôle les PR ; il ne déploie pas le site. La branche `gh-pages` conserve les publications. Avant une publication, vérifier la configuration Pages réelle dans GitHub et le dernier déploiement ; l'audit initial n'a pas pu lire cette configuration via l'API publique.

- Utiliser un checkout séparé de `gh-pages`, actualisé, avec le répertoire cible choisi explicitement. Une preview utilise `/vX.Y[.Z]/` ; la production utilise la racine.
- Copier les fichiers applicatifs nécessaires (HTML, CSS, JS, admin et, selon la version, manifest/service worker/icônes). Conserver les chemins relatifs ; ne pas utiliser un nettoyage global de `gh-pages`.
- Préserver la racine V1 et tous les répertoires historiques. La mise à jour d'une preview encore en test doit être explicite et traçable ; un snapshot figé exige une nouvelle destination.
- Respecter la stratégie de données de la version : isolation de cache si elle utilise un stockage local, aucune réintroduction de cache financier sur une version cloud-only. Vérifier les chemins et scopes PWA et les URL de retour Auth si concernés.
- Enregistrer le SHA source et l'URL dans la PR/workstate. Vérifier le succès du déploiement, le chargement des ressources et les parcours concernés dans le navigateur. Un commit publié sans ces vérifications n'est pas une preuve de déploiement réussi.

## Répartition documentaire

- `AGENTS.md` : règles courtes pour Codex/Work.
- `README.md` : accès, version du code de ce checkout, architecture et point d'entrée vers la méthode.
- `workstate.md` : état du lot, validations réelles, blocages et prochaine action ; pas de journal exhaustif.
- `CHANGELOG.md` : historique durable des changements ; les mentions de branches dans les anciennes entrées restent historiques.
- [WORKFLOW_AUDIT.md](WORKFLOW_AUDIT.md) : photographie de migration et candidates au nettoyage futur.

Les champs « Version du code » sont alignés avec les marqueurs de l'interface et une entrée de changelog. Le validateur contrôle aussi l'existence des documents et leurs liens Markdown locaux. Il n'exige pas le nom de branche courant : un checkout détaché et le commit de merge CI doivent fonctionner.

La validation automatique ne remplace pas une validation utilisateur ni les contrôles de sécurité hébergés. Une reprise de V2.5/V2.5.1 devra intégrer ces règles et mettre à jour les champs de version avant sa PR d'intégration.

## Assistant dans V3.1 Polish RC1

Le moteur local interprète les montants décimaux français, traite les dates et demande une précision si un montant ou une action est ambigu. Les suggestions prises en charge au moyen des formulaires existants sont les dépenses, les revenus, les récurrences prises en charge par ces formulaires, l’épargne vers un livret, les budgets et la création de catégories. L’utilisateur relit et valide le formulaire d’enregistrement. La catégorie reste à choisir lorsque le moteur ne l’identifie pas. Le moteur compare le foyer courant avant d’ouvrir un formulaire et vérifie les doublons connus dans l’état en mémoire.

La dictée dépend du moteur de reconnaissance du navigateur et d’un accord explicite. La démo opaque la désactive. Les transferts arbitraires entre comptes, les lots, la garantie d’idempotence après coupure distante et le fournisseur IA restent à qualifier. [Recette RC1](audit/V3_1_POLISH_RC1.md)

Une date française ou numérique peut précéder ou suivre la commande. Par exemple, « J'ai dépensé 28 € chez Lidl le 12 novembre » prépare une dépense de 28 € datée du 12 novembre et suggère Courses si la catégorie existe. Deux indications de date, une date invalide ou un montant négatif demandent une précision avant l'ouverture du formulaire.



## T4 — Qualification du moteur local et pilote Gemma (07/12/2026)

Le service Gemma via Google AI Studio annonce une offre gratuite, mais ses [conditions du 23 mars 2026](https://ai.google.dev/gemini-api/terms) réservent les applications clientes disponibles dans l'EEE, en Suisse ou au Royaume-Uni aux services payants. Aucun compte de facturation, secret API, fournisseur distant ou nouveau RPC Supabase n'a été activé. Alternative retenue : moteur déterministe existant par défaut, enrichissement expérimental local via Gemma 3 270M IT ONNX et Transformers.js 3.8.1. Références : [modèle et poids figés](https://huggingface.co/onnx-community/gemma-3-270m-it-ONNX/tree/ff514563629157e078313ce819b8e85545da6f8f), [installation Transformers.js](https://huggingface.co/docs/transformers.js/v3.8.1/en/installation), [conditions Gemma](https://ai.google.dev/gemma/terms). Une distribution ultérieure des poids exige la conformité à la licence et aux restrictions associées.

### Contrat de sécurité

- Le parseur local reste l'autorité sur type, montant en centimes, date, bénéficiaire et récurrence. Pas d'exécution de texte libre, d'outil ou d'action proposé par le modèle.
- Pour une opération unique déjà interprétée mais non classée, Gemma peut sélectionner un numéro parmi un maximum de 40 catégories compatibles et visibles. Il reçoit uniquement le libellé et les noms numérotés, sans montant structuré, ID de catégorie, ID de foyer, ID utilisateur, historique, solde, noms des membres ni JWT. Le libellé peut lui-même contenir du texte saisi par l'utilisateur : le traitement doit donc rester local.
- Le retour strict est un objet JSON avec la seule clé choice et un entier dans la liste. Une sortie longue, invalide, hors liste ou une catégorie devenue indisponible est rejetée. Le moteur local demeure utilisable sans modèle, réseau, clé ou matériel compatible.
- Une confirmation liée au foyer, utilisateur, époque de session, état des données et mois expire au bout de 120 secondes. Relecture à l'ouverture, puis contrôle des valeurs effectivement présentes dans le formulaire avant écriture. Identifiant unique à usage unique pour l'insertion, réutilisé par la synchronisation T1; invalidation au changement de session. Les modifications financières indépendantes concurrentes sont protégées par T1. Deux utilisateurs créant indépendamment deux transactions similaires avec des identifiants différents ne constituent pas une garantie d'idempotence sémantique globale.
- Dictée : accord explicite, durée maximale 90 secondes, arrêt lors de modification manuelle, masquage de page ou changement de contexte, aucune soumission automatique. Le navigateur peut utiliser son propre service de reconnaissance en ligne. La reconnaissance vocale est testée avec un simulateur, pas une transmission audio réelle.
- Périmètre préservé : dépenses, revenus, épargne vers livret, récurrences prises en charge, budgets et catégories. Lots multiples et transferts arbitraires entre comptes courants restent refusés. Aucun changement de modèle comptable ou de backend.

### Pilote local et limites de livraison

Le worker est optionnel, désactivé par défaut et inactif en démo opaque. Il ne fonctionne que lorsque les fichiers du runtime et des poids ont été provisionnés sous vendor/gemma sur le même serveur. Le script de recette télécharge les fichiers depuis la révision immuable, contrôle les empreintes des fichiers Git/LFS et l'intégrité de l'archive npm, et prépare un répertoire externe au dépôt. Il ne télécharge aucun fichier financier. Aucun poids n'est commité, aucun artefact n'est publié. Le modèle q4 seul représente environ 801 Mo, hors tokenizer et runtime. Le provisionnement pour un site public GitHub Pages et les performances réelles sur téléphone restent à qualifier; ne pas annoncer un Gemma prêt pour tous les appareils. L'inférence réelle est testée séparément de la sécurité de l'Assistant. Un échec du pilote ne doit pas dégrader le mode local déterministe. Aucun déploiement de cette option avant validation spécifique de l'installation, de la licence, des performances et de l'absence de requêtes externes.

Commandes de recette : `node --test scripts/polish-assistant.test.mjs scripts/t4-assistant/safety.test.mjs`, puis `node --test scripts/t4-assistant/browser.test.mjs` avec Playwright. Le workflow T4 Gemma local expérimental prépare son répertoire jetable et exerce le worker avec le vrai modèle sur une étiquette fictive; les connexions externes sont bloquées pendant cette étape. Les workflows ne disposent que de contents: read et n'ont aucune étape de publication.


## Intégration 31ao

Voir [le contrat des lots atomiques et des règles partagées](SMART_ASSISTANT_V31_CLOUD.md). Les formulaires historiques conservent les gardes T4 ; la proposition ponctuelle est confirmée sous le même contexte de session et via le RPC atomique.
