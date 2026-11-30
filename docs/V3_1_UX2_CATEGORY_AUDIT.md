# UX 2.1 — Audit de référence : Catégories

Base immuable : 773b30c02afe9e45a4cf9512688700f1e26249ea. Branche dédiée : `work/v3.1-ux2-categories`.
Périmètre : page Catégories, distribution, groupes, lignes et modales de catégorie. Ne pas modifier le moteur financier, le schéma, la production, les candidats figés ni les démonstrations existantes.

## Direction approuvée
- Produit : lire et ajuster les enveloppes d'un foyer seul ou à deux.
- Caractère : précis, calme, familier.
- Univers : carnet de comptes numérique.
- Moments : répartition des enveloppes et jauges réel/prévu.
- Signature : jauge interactive et info-bulle de suivi du doigt, violet #5C29D6 par défaut, accent personnalisé conservé.

## Audit source et neuf passes Unslop
1. Espacements : CSS historique empilé dans category-controls.css, category-distribution.css et style.css ; les dépenses ont un rythme différent des revenus et de l'épargne. Unifier les tokens et les niveaux de densité.
2. Couleurs : variables de couleur de jauge et focus en dur, variantes data-demo-theme historiques alors que l'application utilise data-budget-theme. Vérifier les contrastes réels et utiliser les rôles du thème.
3. Icônes : actions individuelles aligner, paramètres, supprimer ; garder les fonctions et une zone tactile suffisante, unifier les tailles.
4. Microcopy : « Remplir les vides » signifie uniquement compléter les réels à zéro ; « Tout vider » crée des corrections, ne supprime pas les enveloppes. Conserver cette distinction, ne pas introduire d'ambiguïté avec une suppression définitive.
5. Typographie : hiérarchiser le groupe, le nom, les montants tabulaires et le statut ; conserver les cinq choix de police.
6. Layout : renderCategories() utilise categoryFilterSlot, categoryDistribution, categoryIncomeSlot, categoryExpenseSlot et categorySavingSlot ; le chart et les écouteurs délégués doivent garder leur identité. Répartition en haut, revenus/épargne sur une colonne et dépenses plus larges en desktop ; groupes empilés/repliables en mobile. Garder l'ordre de lecture et les filtres cohérents.
7. Détails : garder actions globales et individuelles, menus, détail des transactions, archives et restauration, confirmation explicite, annulation et périmètre du foyer/mois.
8. Visuels : une grammaire de jauges cohérente, états sans budget / atteint / dépassé lisibles aussi sans couleur ; ne pas modifier la définition des montants.
9. Animations : préserver category-pointer.js, son easing exponentiel, les captures de pointeur, les gestes de filtre, le clavier et prefers-reduced-motion. Ne pas ajouter de mouvement gratuit.

Référence : Unslop, Damir Sokolovsky, CC BY 4.0, https://github.com/heydamir/unslop.

## Plan des sous-lots
- 2.1 (15 %) : audit, recette de référence et captures réelles.
- 2.2 (35 %) : structure des groupes, layout responsive, repli accessible ; préserver les ancres de rendu.
- 2.3 (55 %) : densité, montants, états et actions individuelles.
- 2.4 (75 %) : distribution interactive, filtres, actions groupées et gestes ; tests de non-régression des écritures.
- 2.5 (90 %) : neuf passes, modales, contrastes, clavier, préférences et motion.
- 2.6 (100 %) : recette complète, WebKit/Chromium, livraison isolée seulement avec autorisation.

## Critères de référence
Exécuter les tests historiques et une recette Chromium de l'application réelle sur une instance locale jetable. Capturer cinq largeurs en clair/sombre et tester survol, clavier, glissement tactile, filtre et absence de mutation financière lors de la consultation. Mesurer les défauts de géométrie existants sans les masquer ; ils feront l'objet des sous-lots suivants.
Ce commit n'altère aucun fichier applicatif. Il ne valide pas à lui seul les futures maquettes, ni un iPhone physique.

## UX 2.2 — Disposition et repli
Répartition pleine largeur, colonne revenus/épargne à gauche, dépenses à droite (desktop > 70rem). À 70rem ou moins, groupes en ordre Revenus/Dépenses/Épargne, revenus et épargne repliés initialement, dépenses ouvertes. Préférences en mémoire uniquement, remises à zéro lors d'un changement de foyer ; filtre ouvre le groupe sans modifier la préférence. Le graphique et les slots conservent leurs identifiants. Les commandes groupées sont masquées avec le contenu, sans changer leurs contrats. Pas de modification des calculs ni du pointer. Les cartes, couleurs et cibles existantes sont réservées aux lots 2.3–2.5.

## UX 2.3 — Densité et montants
Grammaire commune des lignes, réel dominant et prévu secondaire, jauge fine centrée dans une cible physique de 44 px, actions 44 px y compris clavier et boutons de montants. Familles sans catégorie : libellé explicite, ajout, archives et réactivation conservés ; seules les actions de masse sans cible disparaissent. Avertissements adaptés au thème, dépassement exprimé textuellement. Aucun changement de calcul, de stockage, de contrôle financier ou de moteur de geste. Recette Chromium et WebKit locale ; glissement tactile injecté via CDP Chromium uniquement. Les interactions de répartition et actions groupées restent le lot 2.4.

## UX 2.4 — Répartition et interactions
Bilan distinct revenus, dépenses, épargne et non affecté/suraffecté, vue Épargne séparée, filtre des enveloppes à zéro, tri conservé et focus restauré après reconstruction. Aucune modification du calcul des montants réels ni de la persistance ; le graphique reste en lecture seule. Détection du segment selon ses limites, annulation du geste si le DOM est remplacé, garde de confirmation et annulation liées à l'utilisateur et au foyer. Légende accessible pour les segments très étroits. Recette sur base locale et deux navigateurs ; aucun déploiement.
