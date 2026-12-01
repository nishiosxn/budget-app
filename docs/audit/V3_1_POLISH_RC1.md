# Smart Budget V3.1 Polish — suivi RC1

Le code de stabilisation repose sur `60a519b6064b5a590d97a50f5956ec0df8820844`. Cette révision Git préserve la référence avant les corrections. PR #58. Les [rapports initiaux](https://chatgpt.com/library?file_id=libfile_32c0f59f6d308191b91b34d7c0e7be93&account_id=personal) décrivent les reproductions. La qualification de la release est en cours.

| Constat | Correctif ou distinction |
| --- | --- |
| F01 | Répartition entière et inversable pour les remboursements. A et B sont les identifiants de slot persistants. Le moteur historique répartissait les mouvements communs à parts égales. Les attributions individuelles et les opérations historiques gardent leurs valeurs. |
| A01 | Le parseur local traite une date explicite en début ou fin de commande, respecte les centimes et demande une précision pour un montant négatif ou deux dates concurrentes. |
| A02 | Dépenses, revenus, épargne vers livret, budgets et catégories passent par les formulaires d’enregistrement de cette version. Dictée via API du navigateur avec accord avant activation, exclue de la démo. Les transferts arbitraires entre comptes, opérations groupées et fournisseur IA sont hors du périmètre relié. |
| T01 | Contrat du Survol Suivi actualisé et renforcé par des tests de pointeur, toucher et clavier. Voir les résultats CI ci-dessous. |
| T02 | Le rendu Catégories appelle explicitement le filtre après les cartes et conserve le contrôle existant du graphique. |
| D01 | Les règles contradictoires spécifiques à la navigation dans les Paramètres ont été retirées. |
| V01 | Le libellé de version de l’application alimente la connexion, l’onboarding et le titre des Paramètres. |
| P01 | Le cœur et le parseur Assistant sont chargés à la première demande. Lighthouse confirme un chargement comparable sur les deux démos. Les métriques terrain restent ouvertes. |
| X01 | Les bordures de carte sont décoratives. Le Suivi et les Catégories garantissent un contraste graphique de 3:1 dans les cas de régression noir et blanc vérifiés. Les autres contrôles et états restent à qualifier manuellement. |
| X02 | L’ouverture des Paramètres place le focus sur le titre sans défilement programmé. |
| X03 | Le plancher de 44 pixels CSS s’applique désormais aux actions Historique hors du seul seuil téléphone. |
| X04 | Le surtitre Suivi utilise l’encre secondaire du thème. |

## Assistant et données

L’Assistant prépare une seule opération. Il refuse un lot ambigu, vérifie le foyer courant avant d’ouvrir un formulaire, recherche un doublon exact dans les opérations connues et exige ensuite le bouton d’enregistrement de l’application. Les formulaires refusent un second clic une fois fermés. Une catégorie non déterminée reste à choisir. Un transfert vers un livret est une épargne dans le modèle actuel. Le rejeu entre appareils et l’atomicité d’un lot arbitraire exigent la voie serveur et sa recette isolée. Aucun fournisseur IA n’est configuré dans Polish RC1.

## Identité et système visuel

Les cinq fichiers d’icône reprennent les blobs du candidat officiel `311f4ba8413ad7a055927ffd478f4d10b0d2e1b0`. L’amorçage anime le tracé existant par masque de révélation. Le violet est le défaut pour les nouvelles préférences, et la personnalisation existante s’applique en session. La retouche suit la direction Polish approuvée. La surface de référence reste Budget par groupe.

## Portes de publication

- [x] Confirmer App integrity et la matrice Chromium/WebKit après le correctif de débordement à 901 px. Firefox est également passé sur `acbe64d`.
- [ ] Recette WCAG ciblée avec axe, parcours clavier, zoom, WebKit et iPhone. Vérifier les couleurs personnalisées et les états des contrôles essentiels.
- [x] Comparer les indicateurs Lighthouse avant/après sur des données fictives.
- [x] Charger 5 000 opérations fictives dans l'Historique et vérifier l'ordre et les 2 500 groupes à 390 px.
- [ ] Terminer le stress réseau et le parcours d'installation/mise à jour PWA sur les appareils cibles. La démo isolée ne charge pas de worker.
- [ ] Sur Supabase jetable autorisé, tester deux foyers fictifs, invités, conflits, anciens clients et permissions, rechargement et coupure réseau. Vérifier les six déclencheurs historiques par rapport à la cible.
- [ ] Exercices sauvegarde, restauration et reprise sur un instantané fictif avec des opérations postérieures à la promotion.
- [ ] Valider le périmètre Assistant et l’exécution serveur si des lots, transferts arbitraires ou fournisseur externe sont requis pour la livraison.
- [ ] Publier la démo RC1 dans un chemin isolé après réussite des critères. Un futur déploiement stable nécessite l’autorisation finale.

## Références de retour arrière

`backup/v3.0.2-production-2026-12-01` doit pointer sur `e2072063b30712ffcd1a27dc1f6adffce0d27965`. `backup/v3.0.2-pages-2026-12-01` doit pointer sur `13ff65f0f3f9b9d341c30a7e3c6bf540f9bce5a4`. Revenir au code par commit normal limité aux fichiers de production et conserver les démos. Restaurer les données dans une instance isolée et rapprocher les mouvements plus récents avant toute correction ciblée. [Procédure](../V3_0_2_ROLLBACK.md)

## Résultats de stabilisation

Tests sur le code `58a7658` et les seules données fictives de la démo. Le run [App integrity](https://github.com/nishiosxn/budget-app/actions/runs/46671258601) a réussi ses 39 tests et le validateur statique. Le [workflow visuel](https://github.com/nishiosxn/budget-app/actions/runs/46671247800) conserve les captures et résultats Chromium/WebKit. Le parcours local de l’Assistant a ouvert une dépense à 42,75 € datée du 5 novembre 2026, attendu la validation du formulaire et produit une seule écriture fictive après deux tentatives. Une dépense négative a demandé une précision.

Le solde de référence de 1 638,95 € se décompose exactement en 916,83 € et 722,12 €. Le centime indivisible d’une dépense commune est attribué au premier slot stable. Le remboursement correspondant inverse exactement la répartition. Le cas vide fonctionne en solo et en duo. Sur 5 000 opérations fictives, le solde de −5 894 000 centimes, la somme des parts et la valeur attendue concordent. Le calcul seul a pris environ 3,8 ms dans ce passage Chromium.

Axe-core n’a signalé aucune violation WCAG automatisée sur 20 rendus stabilisés à 390 et 1440 px, clair et sombre système, pour Vue d’ensemble, Catégories, Historique, Suivi et Paramètres. Des vérifications manuelles demeurent sur les attributs ARIA à examiner et les contrastes non conclus par l’outil. Les actions Historique mesurent au moins 44 × 44 pixels CSS aux sept largeurs contrôlées de 320 à 1440 px. L’ouverture des Paramètres place le focus sur le titre. L’encre du montant d’épargne et de la navigation active a été corrigée en sombre. La mesure automatique reste limitée aux pages et états accessibles dans la démo, sans validation WCAG complète.

Cinq chargements à froid alternés par version sur Chromium local à 390 px donnent les médianes suivantes. Le délai DOM passe de 133,4 à 134,2 ms et le chargement complet de 178,7 à 157,9 ms. Ces mesures sur serveur local et bundle de recette sont indicatives. Lighthouse, les métriques terrain, la résistance du rendu sur un gros historique et l’installation/mise à jour PWA restent ouverts. La démo opaque exclut le service worker et l’Assistant vocal.

Le run WebKit étendu avait détecté un débordement de 17 px à 901 px après le seuil de navigation desktop. Le retour à la ligne de la barre d'actions a passé la matrice Chromium, WebKit et Firefox sur [le run 46699824605](https://github.com/nishiosxn/budget-app/actions/runs/46699824605), avec 27 dimensions et 2 thèmes. La recette couvre également les gestes du Suivi, l'isolation du stockage et le formulaire Assistant. Les captures sont jointes au workflow.

La révision suivante corrige deux couleurs personnalisées qui rendaient les données graphiques peu lisibles. En sombre, l'accent noir se confondait avec le graphe du Suivi. En clair, l'accent blanc remplaçait la couleur ajustée dans les Catégories. Le Suivi et la série principale des Catégories utilisent maintenant l'accent adapté au contraste des surfaces. Les tests navigateur vérifient le seuil de 3:1 sur la courbe réelle et la première série du graphique de répartition.

Lighthouse 12.8.2, trois mesures mobiles alternées par version dans Chromium, sur les mêmes données fictives et une page de mesure confinée à localhost. Le score médian est de 99/100 pour les deux versions, le LCP de 2 105 à 2 104 ms, le CLS de 0 à 0 et le TBT de 0 à 0 ms. La variation du LCP est négligeable. Cette mesure de chargement ne couvre ni l'INP terrain, ni les appels réseau du client connecté. [Rapports Lighthouse](https://github.com/nishiosxn/budget-app/actions/runs/46701181136).

L'Historique regroupait les mouvements en reparcourant tout le mois pour chaque groupe et recréait des formateurs de nombres et dates dans les lignes. Le regroupement se fait désormais en un passage après le tri et les formateurs sont réutilisés. À 390 px dans Chromium local, sur 5 000 opérations réparties en 2 500 groupes, la médiane de regroupement passe de 63,7 à 1,2 ms sur cinq mesures après échauffement. Un rendu passe de 648,7 à 351,3 ms dans ce passage. L'ordre des groupes et l'ordre des écritures à l'intérieur de chaque groupe concordent avec la version antérieure. Les 2 500 groupes sont visibles dans l'Historique, le reflow tient à 390 px et les deux imports invalides testés sont refusés. Le rendu de plusieurs milliers de lignes reste coûteux.

## Design system Polish

La carte Budget par groupe fixe les surfaces de l’interface financière. Les composants partagent les tokens d’encre, de surface, de bordure, d’accent et de mouvement déjà présents. Le violet #5C29D6 reste la référence de marque. L’encre sémantique de revenu, dépense et épargne suit le thème indépendamment de l’accent sélectionné. Les tableaux et cartes gardent des chiffres tabulaires. L’Historique garde un minimum de 44 pixels CSS pour chaque action malgré la police racine fluide. Les indicateurs de focus restent distincts et les transitions ciblées respectent la préférence de mouvement réduit.

## Recette isolée à reprendre

La recette sur Supabase CLI jetable a validé trois comptes Auth, deux foyers fictifs, l'invitation, la relecture depuis une seconde session, le refus interfoyers en lecture et en écriture et la comparaison d'un instantané de huit tables après une nouvelle transaction. Elle utilise un schéma reconstruit avec les migrations versionnées et n'emploie aucune donnée de production. [Run Supabase](https://github.com/nishiosxn/budget-app/actions/runs/46700419925).

La suite a également reconstruit trois transactions fictives avec trois identifiants distincts et 5 509 centimes après rapprochement du mouvement ultérieur. Deux écritures concurrentes avec la même révision n'ont produit qu'une seule modification. [Run Supabase étendu](https://github.com/nishiosxn/budget-app/actions/runs/46701708761).

La lecture des catalogues du schéma stable a identifié les six déclencheurs historiques actifs sur foyers, catégories, budgets, opérations, récurrences et soldes d'ouverture. La recette jetable reproduit leur contrôle de version et exerce le refus d'une écriture sans l'en-tête attendu. Les RLS sont actives sur les huit tables observées. Les permissions du rôle authentifié et certaines clauses RLS diffèrent encore du schéma reconstruit, notamment les droits par colonne et les contrôles d'appartenance du titulaire. La comparaison provient uniquement des métadonnées PostgreSQL.

Les scripts de synchronisation, de stockage, le manifest et le service worker ont des blobs Git identiques à V3.0.2. Les cinq fichiers officiels d'icône ont des blobs identiques à la référence `311f4ba`. Ces contrôles d'identité complètent la recette et les captures, tandis que les écritures successives entre les versions réelles du client et le cycle d'installation restent à jouer.

Le service worker exact a été testé dans Chromium sur un serveur local fictif. Il sert le changement V3.0.2 → V3.1 → V3.0.2 sans copie périmée, supprime son ancien cache, conserve le cache d'un autre périmètre et renvoie une erreur réseau quand le serveur est coupé. Ce scénario vérifie le passage réseau du worker. L'installation PWA et le retour arrière de bout en bout avec les vraies versions restent à jouer.

1. Recréer le schéma stable complet depuis un export sans données dans une instance jetable. Valider les grants par colonne, les RPC et les clauses RLS encore absents du scénario synthétique actuel. Confirmer l'URL de test et l'absence de clés de service dans le frontend.
2. Préparer deux foyers fictifs, deux membres du premier et un membre du second. Ouvrir trois contextes navigateur vierges, dont un avec l’ancien client stable, exclusivement contre l’instance jetable. Vérifier invitations et droits avec chacun des profils.
3. Depuis les deux membres du premier foyer, ajouter et modifier les mêmes types de données. Vérifier les centimes, le nombre de lignes, la visibilité entre appareils et le traitement des conflits. Tester une coupure pendant l’écriture, la reprise après rechargement et le rejeu de la même confirmation. Avec le troisième compte, contrôler le refus de lecture et d’écriture sur les données du premier.
4. Exporter le foyer fictif, ajouter des opérations après l’export puis restaurer vers une instance jetable distincte. Comparer les clés, comptes de lignes, centimes et conflits avant de rapprocher les opérations récentes. Documenter le test de coexistence avec V3.0.2.
5. Terminer les vérifications manuelles WCAG et ouvrir Safari sur iPhone pour tester clavier, zoom manuel, dictée et installation PWA. La publication isolée est conditionnée aux preuves restantes.

## Verdict

Publication encore déconseillée. Le calcul des restes et les reproductions locales prioritaires ont progressé, et le logo original est restauré. L’audit initial reste la référence pour les périmètres non retestés. Les preuves obtenues ne permettent pas de recalculer une note globale comparable pour la sécurité connectée, la performance en ligne, la PWA ou la compatibilité Safari sur iPhone. Aucune URL de release candidate n’a été publiée.

Relecture du barème initial sur 100 dans le périmètre observé. La logique financière passe de 65 à 82 et la fiabilité de 55 à 72 avec le registre en centimes et les tests indépendants. Les graphiques passent de 70 à 84 et le responsive des cinq vues de 75 à 86 avec la matrice multi-navigateurs. La couverture des tests passe de 55 à 78. Les notes de préparation à la production et de PWA restent bornées par la recette de retour arrière, le schéma réel et l'appareil physique.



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
