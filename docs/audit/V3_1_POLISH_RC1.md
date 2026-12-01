# Smart Budget V3.1 Polish — suivi RC1

Le code de stabilisation repose sur `60a519b6064b5a590d97a50f5956ec0df8820844`. Cette révision Git préserve la référence avant les corrections. PR #58. Les [rapports initiaux](https://chatgpt.com/library?file_id=libfile_32c0f59f6d308191b91b34d7c0e7be93&account_id=personal) décrivent les reproductions. La qualification de la release est en cours.

| Constat | Correctif ou distinction |
| --- | --- |
| F01 | Répartition entière et inversable pour les remboursements. A et B sont les identifiants de slot persistants. Le moteur historique répartissait les mouvements communs à parts égales. Les attributions individuelles et les opérations historiques gardent leurs valeurs. |
| A01 | Le parseur local traite la date explicite avant le montant, respecte les centimes et demande une précision pour un montant négatif. |
| A02 | Dépenses, revenus, épargne vers livret, budgets et catégories passent par les formulaires d’enregistrement de cette version. Dictée via API du navigateur avec accord avant activation, exclue de la démo. Les transferts arbitraires entre comptes, opérations groupées et fournisseur IA sont hors du périmètre relié. |
| T01 | Contrat du Survol Suivi actualisé et renforcé par des tests de pointeur, toucher et clavier. CI à contrôler sur la tête courante. |
| T02 | Le rendu Catégories appelle explicitement le filtre après les cartes et conserve le contrôle existant du graphique. |
| D01 | Les règles contradictoires spécifiques à la navigation dans les Paramètres ont été retirées. |
| V01 | Le libellé de version de l’application alimente la connexion, l’onboarding et le titre des Paramètres. |
| P01 | Le cœur et le parseur Assistant sont chargés à la première demande. La consommation réelle reste à profiler. |
| X01 | Les bordures de carte sont décoratives. Les contrôles essentiels, thèmes et choix d’accent restent à vérifier avec axe et un examen de chaque état. |
| X02 | L’ouverture des Paramètres place le focus sur le titre sans défilement programmé. |
| X03 | Le plancher de 44 pixels CSS s’applique désormais aux actions Historique hors du seul seuil téléphone. |
| X04 | Le surtitre Suivi utilise l’encre secondaire du thème. |

## Assistant et données

L’Assistant prépare une seule opération. Il refuse un lot ambigu, vérifie le foyer courant avant d’ouvrir un formulaire, recherche un doublon exact dans les opérations connues et exige ensuite le bouton d’enregistrement de l’application. Les formulaires refusent un second clic une fois fermés. Une catégorie non déterminée reste à choisir. Un transfert vers un livret est une épargne dans le modèle actuel. Le rejeu entre appareils et l’atomicité d’un lot arbitraire exigent la voie serveur et sa recette isolée. Aucun fournisseur IA n’est configuré dans Polish RC1.

## Identité et système visuel

Les cinq fichiers d’icône reprennent les blobs du candidat officiel `311f4ba8413ad7a055927ffd478f4d10b0d2e1b0`. L’amorçage anime le tracé existant par masque de révélation. Le violet est le défaut pour les nouvelles préférences, et la personnalisation existante s’applique en session. La retouche suit la direction Polish approuvée. La surface de référence reste Budget par groupe.

## Portes de publication

- [ ] App integrity et workflow visuel au vert sur la révision retenue.
- [ ] Recette WCAG ciblée avec axe, parcours clavier, zoom, WebKit et iPhone. Vérifier les couleurs personnalisées et les états des contrôles essentiels.
- [ ] Lighthouse avant/après, stress réseau, historique de plusieurs milliers de lignes et comportements PWA. La démo isolée ne charge pas de worker.
- [ ] Sur Supabase jetable autorisé, tester deux foyers fictifs, invités, conflits, anciens clients et permissions, rechargement et coupure réseau. Vérifier les six déclencheurs historiques par rapport à la cible.
- [ ] Exercices sauvegarde, restauration et reprise sur un instantané fictif avec des opérations postérieures à la promotion.
- [ ] Valider le périmètre Assistant et l’exécution serveur si des lots, transferts arbitraires ou fournisseur externe sont requis pour la livraison.
- [ ] Publier la démo RC1 dans un chemin isolé après réussite des critères. Un futur déploiement stable nécessite l’autorisation finale.

## Références de retour arrière

`backup/v3.0.2-production-2026-12-01` doit pointer sur `e2072063b30712ffcd1a27dc1f6adffce0d27965`. `backup/v3.0.2-pages-2026-12-01` doit pointer sur `13ff65f0f3f9b9d341c30a7e3c6bf540f9bce5a4`. Revenir au code par commit normal limité aux fichiers de production et conserver les démos. Restaurer les données dans une instance isolée et rapprocher les mouvements plus récents avant toute correction ciblée. [Procédure](../V3_0_2_ROLLBACK.md)
