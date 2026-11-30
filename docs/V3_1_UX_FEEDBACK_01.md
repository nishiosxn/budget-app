# Retour utilisateur UX 1 — 30 novembre 2026

Base candidate 311f4ba ; corrections isolées, pas de publication de production.

Audit : conflits de surfaces historiques (fonds blancs fixes dans les paramètres, palette, sélection, hover, transaction) ; micro-typo ; manque de largeur du mois ; composer à deux lignes dans le laboratoire ; revenu à deux colonnes dans une demi-carte ; infobulles répétitives ; interpolation droite et mapping de survol basé sur le rectangle au lieu de la transformation SVG (letterboxing, défilement).

Direction : carnet financier du foyer, précis, calme et lisible. Graphite/neutres, violet #5C29D6 et accent personnalisable existants. Accent concentré sur les sélections et données, signature = distinction réel/prévu. Unslop (Damir Sokolovsky CC BY 4.0) : espacements 4px/rem, couleurs par tokens, icônes homogènes, libellés, typographie, layout responsive, détails/focus, graphiques et mouvement réduit. Aucun calcul modifié. Interpolation Bézier à tangentes horizontales sans dépassement ; points exacts et série réelle interrompue en l'absence de données. Le tableau mensuel ne change pas.

Audit suivant Catégories : la plupart des lignes montrent simultanément trois actions, deux valeurs éditables et une jauge. Proposition à valider séparément : vue consultation d'abord (nom, réel/prévu, reste), un seul menu par ligne pour modifier/supprimer, action remplir contextuelle uniquement si nécessaire, actions groupées dans un menu d'en-tête, mode gestion optionnel, accès clavier/tactile conservé ; pas de suppression de fonctionnalité. Ne pas modifier les dépenses, épargne ou historique en profondeur dans ce lot.

Validation à réaliser : recette navigateur isolée 320/390/768/1440, thèmes clair/sombre, bouton rapide et dropdown synchronisés, palette/hover, modales revenu/dépense, largeur mois, revenu, composer, tooltip sur points et après redimensionnement, données fictives inchangées. Aucun iPhone physique testé.
