# V3.1 — réconciliation visuelle

Base : 2ca4c220f813a564976494564df959bfee088edf. Référence visuelle : V3.0.2. Direction hybride validée par l'utilisateur : lecture financière immédiate, violet #5C29D6 et thèmes existants, largeur V3.1, richesse concentrée sur les graphiques, actions à la demande.

- Accueil : indicateurs budget/solde regroupés, comptes individuels alignés, badges et jauges d'alerte alignés, textes raccourcis sans modifier leur sens.
- Catégories : consultation d'abord, actions et jauges ordinaires accessibles via un menu natif, alertes et objectifs d'épargne visibles, montants éditables, détails, répartition tactile et garde-fous conservés.
- Historique : filtres repliables, chronologie et actions conservées. Suivi : graphique dominant, cartes secondaires compactes et calendrier/objectifs repliés. Assistant : suggestions à la demande, saisie/confirmation inchangées. Paramètres et Builder conservés.
- Les neuf passes Unslop (Damir Sokolovsky, CC BY 4.0, https://github.com/heydamir/unslop) guident la densité, les couleurs, les icônes, le texte, la typographie, la composition, le focus, les graphiques et le mouvement. Les modifications restent à valider sur captures réelles.
- Les recettes existantes sont activées sur cette branche isolée et adaptées aux nouvelles commandes; pas de suppression des assertions financières. Ne pas publier la production. La démo doit rester cloisonnée, fictive et sans accès réseau de production. Vérifier la CI et les captures avant publication, aucune validation physique iPhone revendiquée.

## Première recette
Commit 345f03e : intégrité verte, recette catégories Chromium verte, Assistant et démo Chromium verts. Captures Chromium de l'accueil, Assistant et catégories clair/sombre inspectées. WebKit : test de démarrage exécutait la vérification d'initialisation paresseuse après ouverture des exemples, qui déclenche focusin. Vérification replacée avant l'interaction, sans retirer l'assertion. La colonne Dépenses est resserrée en liste de familles pleine largeur, le menu gagne en lisibilité, le reset des filtres reste visible. Nouvelle recette obligatoire. Navigation Chromium locale bloquée par politique d'administration de l'environnement; les captures CI réelles restent les preuves visuelles.
