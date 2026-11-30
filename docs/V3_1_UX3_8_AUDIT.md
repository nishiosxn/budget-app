# UX 3–8 — audit et direction Unslop

Référence : les huit maquettes approuvées, leurs adaptations desktop/mobile et la branche isolée issue de 809b509. Méthode de Damir Sokolovsky (https://github.com/heydamir/unslop), CC BY 4.0, skill et références dans .agents/skills/unslop.

## Direction approuvée

- Produit : tenir un budget partagé seul ou à deux, avec les montants réellement comptabilisés et les prévisions clairement distingués.
- Caractère : précis, calme, quotidien.
- Monde : carnet de comptes numérique, encre neutre et violet Smart Budget #5C29D6.
- Moments : montant du mois, répartition budgétaire et courbe annuelle, pas de visuels décoratifs.
- Signature : montants tabulaires, libellé de leur nature et détail des mouvements.

## Audit et neuf passes

Les captures réelles 766644e / c46a413 et les recettes précédentes montrent les points suivants. La dernière version nécessite encore inspection des captures et validation complète.

| Passe | Constat et correction |
|---|---|
| Espacements | Paramètres empilés, filtres mobiles hauts et ordre des blocs contradictoire : rythme de 4px, rubriques séparées, contrôle de cascade responsive et cibles 44px. |
| Couleurs | Fonds et sélection hétérogènes : panneaux neutres, accent choisi par utilisateur uniquement sur les contrôles actifs, focus neutre, rôles sémantiques conservés. |
| Icônes | Taille et placement des actions d'Historique : boîtes de même largeur, SVG existants, symbole de transfert explicite avec texte. Aucun ajout décoratif. |
| Microcopy | Confusion budget/solde et réel/prévu : trois notions séparées, estimation bancaire non connectée, état vide, échéances et montants déclaratifs explicitement distingués. |
| Typographie | Petits libellés, montants peu hiérarchisés : échelle rem, chiffres tabulaires, polices existantes, libellés en casse normale. |
| Layout | Rubriques natives, dates, détail annuel sélectionnable, calendrier depuis Suivi; grille mobile sans élargissement de la page, graphique défilable à l'intérieur si nécessaire. |
| Détails | Focus visible, navigation clavier, alertes actionnables, archivage non destructif, conservation des groupes, tris, récurrences et actions historiques. |
| Visuels | Graphiques et données financières portent la richesse. Pas d'illustration artificielle ni de gradient décoratif. |
| Animations | Transitions courtes uniquement sur états interactifs; respect de prefers-reduced-motion. Le suivi du doigt et les animations utiles d'UX1/2 sont conservés. |

## Validation / limites

Les tests réels de la nouvelle recette ciblent 320, 390, 768, 1440, 1920, deux thèmes, cinq polices et accents appariés, Chromium/WebKit, données fictives. Les preuves doivent être lues sur le SHA final. Aucun test physique d'iPhone. Les objectifs utilisent une table additive distincte et une déclaration manuelle, pas un flux bancaire. Les snapshots roulants historiques couvrent le registre initial; les objectifs disposent d'un export JSON séparé et du dump chiffré complet. Préversion publique simulée et cloisonnée, aucune donnée ou API hébergée de production. Aucun déploiement officiel autorisé.
