# Retours validés — démo UX

Reprise stricte de la vue d'ensemble des deux captures : Assistant seul, solde et quatre KPI, budget restant/solde bancaire, comptes individuels, budget par groupe, À surveiller et derniers mouvements côte à côte. Barres rouges au dépassement, orange à 100 %, grises sans budget. Répartition sur prévu, réel à gauche, gris à droite, épargne par personne; paramètres pleine page. Historique icônes selon mouvement, Suivi conservé. Adaptations limitées à l'adaptateur de la démo, aucun moteur ni base de production touché. Les interactions de gestion existantes sont conservées via l'éditeur de catégorie. Recette des deux moteurs obligatoire avant mise à jour isolée.

## V5
Largeur commune 106rem maximum, identité à droite dans les comptes, grille commune pour les barres et badges À surveiller, catégories sur deux lignes et trois colonnes de dépenses sur desktop. Revenus et épargne côte à côte, dépenses pleine largeur. Palette des graphiques atténuée. Mobile en colonne. Tests géométriques sur Chromium et WebKit.

## V5.1 — correction À surveiller
La classe générique `.empty` ajoutait son padding de 2.125rem au rail sans budget. Remplacée par un état local `is-unbudgeted`, hauteur commune 0.375rem et contrôle géométrique de la hauteur. Badges compacts alignés à droite, teintes discrètes adaptées au thème, pourcentage à côté du rail. Aucun changement de données ou de calcul.
