# UX 1C.1 — Audit de l'intégration native (2026-11-30)

## Périmètre et références
Audit statique, sans changement fonctionnel, migration, requête financière, publication ou configuration Render.
Base applicative 77e363b0820ba7f98c7abb6c0125ad29b6b20fe2 ; référence visuelle de démonstration aedae6712d24f129e12288dd0e5319746e5da947 (CI 17 : 46440450471). Les finitions de la démo sont à transposer, pas son backend fictif ni son transfert de prompt via stockage de session. Production main au relevé e2072063b30712ffcd1a27dc1f6adffce0d27965 ; RC1 625717f98aa89524aebfd6a84a9b56eb48d66fc3 ; candidat 311f4ba8413ad7a055927ffd478f4d10b0d2e1b0.
Aucun nouveau rendu navigateur dans ce sous-lot ; se référer à la recette précédente, puis capturer la nouvelle intégration en 1C.7.

## Inventaire vérifié
- index.html : ancien details .assistant-local avant .hero-grid ; liens data-open-assistant desktop et mobile.
- js/assistant-lab.js : charge les dépendances lors de toggle/open et rend formulaire/suggestions inert avant chargement. Retirer cette dépendance au panneau fermé, conserver chargement différé et retry.
- js/assistant-ui.js : ancien client lecture/brouillon, Edge smart-assistant historique ; assistantContext et showAssistantRead à étudier pour les lectures réelles ; aucun commit financier.
- js/assistant-core.js : validation, règles, normalisation, catégories, mouvements, montants en centimes et calculs de références ; conserver le contrat client/serveur.
- js/assistant-planner.js : planificateur pur historique, explicitement non connecté à la sauvegarde. Ne pas l'utiliser comme second moteur d'écriture.
- assistant/index.html et preview/assistant/live/live-ui.js : 1019 lignes, gestionnaire de page autonome, IDs globaux, historique borné, cartes draft/categoryDraft/mixedDraft, catégorie manquante, édition, compteur, récupération. Extraire contrôleur et composants à racine explicite ; ne pas monter la page entière.
- preview/assistant/live/review-editor.js, interaction.js : validation des champs et dialogue de perte de brouillon ; réutilisables.
- preview/assistant/live/confirmation.js : prepare_atomic, commit_atomic, status_atomic, reçu vérifié ; identifiants en stockage par utilisateur/foyer ; aucun prompt à persister.
- assistant/session.js : adaptateur de page utilisant stockage et query month ; remplacer l'adaptateur natif par identité active, session authentifiée et mois sélectionné du budget ; invalidation lors des changements même dans le même onglet.
- assistant/shared-rules.js : révision et conflits des règles ; conserver pour les paramètres.
- js/assistant-voice.js : dictée continue, consentement navigateur, repli clavier, nettoyage du cycle de vie.
- js/calculations.js : source des montants et des projections ; distinguer mois consulté et date de l'opération.
- js/cloud-load.js : charge l'état distant, vérifie l'identité, actualise UI et baseline ; risque d'écraser une modification locale encore non synchronisée.
- js/cloud-realtime.js, cloud-save.js, cloud-sync-v25.js, cloud-household.js, auth.js : pipeline existant, événements filtrés par foyer, garde des écritures, conflit, identité. Après reçu vérifié, réconcilier via pipeline existant ; ne pas déclencher aveuglément cloudLoadState pendant un push ou des modifications non acquittées.
- supabase/functions/smart-assistant-v31/index.ts, ../smart-assistant/gateway.mjs et atomic-review.mjs : Edge indépendant du v30, autorisation et allowlists, capacité atomique, historique max 2, localOnly ; fournisseur désactivé par construction dans l'entrypoint audité. Ne pas activer ni déployer ici.

## Architecture retenue
Une instance native dans overview, barre compacte, zone dynamique au-dessus du solde, aucune navigation à l'envoi. États initial/chargement/clarification/review/edit/confirming/recovery/success/error. Conserver les cartes avancées et les reçus ; injecter transport, identité, contexte, synchronisation et racine DOM. Un seul cycle de vie et source de vérité ; chargement différé indépendant de details. Conserver le consentement externe distinct, local par défaut. Réglages/quotas/règles dans paramètres lors d'un sous-lot ultérieur, accès directs historiques traités après validation. Les futures démos doivent rester isolées (CSP réseau bloqué, mock, stockage fictif, build autorisé à partir du nouveau SHA uniquement sur branche démo distincte). Ne pas rattacher Render à la branche applicative.

## Risques et critères de blocage
P0 : écriture avant confirmation, double écriture, rétrogradation vers ancien endpoint non atomique, perte de reçu, changement de foyer ou utilisateur en vol, concurrence locale/serveur ; rejeter une proposition périmée, récupérer par même requestId, vérification du reçu, sérialiser la réconciliation. Refuser les capacités indisponibles, jamais de contournement des allowlists.
P1 : collision IDs et événements, inert historique, réinitialisation de la session/du mois par navigation, style global de la page pilote, PWA cache obsolète, scope de données/contextes, disponibilité IA externe. Tests de saisie/clavier/suggestions, lazy retry, maintien du mois et thème, zéro redirection, erreurs/annulation, absence de fuite.
P2 : hauteur des cartes, focus/scroll lors des réponses, 44px minimum, animations réduites, typographie et formats euros. Tests 320/390/768/1440/1920 dans deux thèmes, zoom, clavier, lecteur d'écran, Safari/iPhone physique à distinguer de Chromium.

## Unslop (Damir Sokolovsky, CC BY 4.0)
Skill et références signs.md/tokens.md consultés dans heydamir/unslop. Direction : budget partagé ou individuel ; calme, précis, familier ; carnet de comptes numérique ; solde et impact avant/après comme moments ; reçu confirmé comme signature. Conserver violet #5C29D6, logo, préférences et largeur. Neuf passes à exécuter en 1C.6 : rythme 4/8/12/16, surfaces natives et contrastes, icônes existantes, microcopy sans labo (mais consentement réel), chiffres tabulaires, layout inline, focus/44px, données financières comme seuls visuels, transitions brèves réduites si demandé. Pas de nouvelle DA globale.

## Conditions suivantes
1C.2 : structure native et cycle de vie, suppression de la redirection, transport injecté, réutilisation progressive sans écriture additionnelle. Tests ciblés sur montage, ouverture et fermeture, chargement, navigation/identité, absence de double gestionnaire ; conserver protections et régression. 1C.3–1C.8 seulement sur autorisation séparée. Les tests de la démo ne prouvent pas Supabase hébergé ni Gemma réel. La checklist historique mentionne staging hébergé et iPhone physique non clôturés : à revérifier avant livraison réelle, aucun accès production.
