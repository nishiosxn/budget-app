# Smart Assistant — Workers AI (non activé)

Candidate à vérifier dans le catalogue Cloudflare : @cf/qwen/qwen3-30b-a3b-fp8. Aucun compte, abonnement, Worker ou secret créé. Confirmer la disponibilité du modèle et le quota gratuit avant tout déploiement. Refuser toute activation payante.

## Flux
1. Le moteur local existant traite la commande en priorité.
2. Si clarification, proposer explicitement une analyse distante, uniquement hors RC2 isolée et après consentement.
3. Le serveur authentifie l'utilisateur, limite les requêtes par utilisateur et globalement, et appelle le binding AI côté Worker. Aucun jeton dans le navigateur.
4. Envoyer seulement une commande expurgée et les identifiants de catégories strictement nécessaires; jamais de relevés, soldes, identifiants de foyer ou historique. Si la minimisation est impossible, rester local.
5. Le modèle retourne une proposition JSON, jamais une action. Valider strictement avec assistant-core validateReview, puis validateResult après sélection des catégories. Refuser les montants ou dates ambigus, les types inconnus et les réponses non conformes.
6. Confirmation explicite avant écriture. Pour les lots réels, transaction serveur atomique, autorisation par foyer et clé d'idempotence durable; aucune écriture directe du Worker IA.
7. Sur timeout, quota, erreur ou refus, retourner au moteur local sans écriture ni retry automatique.

## Isolation
RC2 conserve connect-src 'none', stockage mémoire, données fictives. Aucun endpoint distant dans son bundle. Tests du fournisseur par doubles locaux uniquement. Aucun changement de production, de Supabase ou de service worker.

## Conditions avant activation
- Vérifier les conditions et quotas Cloudflare Free actuels, modèle et limites; ne pas passer en payant.
- Authentification serveur vérifiée, limitation durable, plafond conservateur, CORS strict, logs sans données financières.
- Tests unitaires et navigateur : JSON invalide, injection, montant négatif, quota, timeout, annulation, changement de foyer, double confirmation, concurrence et réponse perdue.
- Autorisation explicite avant tout déploiement réel. Cette note est une préparation, pas une intégration opérationnelle.
