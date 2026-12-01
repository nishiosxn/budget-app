# Point de restauration avant V3.1 — 1 décembre 2026

- Source production : branche backup/v3.0.2-production-2026-12-01, SHA e2072063b30712ffcd1a27dc1f6adffce0d27965.
- GitHub Pages avant modification de production : branche backup/v3.0.2-pages-2026-12-01, SHA 13ff65f0f3f9b9d341c30a7e3c6bf540f9bce5a4. L'arbre contient aussi les démos isolées de cette date.
- Ces références sauvegardent le code et les fichiers publiés, PAS les données de Supabase ou locales. Les SHA sont immuables, les branches de sauvegarde ne doivent pas être déplacées. Avant toute promotion : export privé du foyer et vérification de restauration, inventaire schéma/RLS, compatibilité ascendante et descendante, aucune migration destructrice.
- Promotion : validation utilisateur et recettes complètes, puis commit de livraison isolé, contrôle GitHub Pages et PWA. Conserver les références de la version stable et de la version candidate.
- Retour arrière : sur une branche de restauration, reconstruire uniquement les fichiers de production depuis les arbres de sauvegarde, en préservant les démos et l'historique ; commit normal sur la branche de publication, sans force-push. Vérifier la compatibilité des données et des caches/service worker. Ne jamais restaurer une ancienne sauvegarde de données par-dessus des transactions récentes sans décision explicite et rapprochement. Ne pas supprimer de données ni rétrograder le schéma automatiquement. Vérifier authentification, foyers, synchronisation et soldes après rollback.
- Aucune restauration exécutée, aucune production modifiée.

## Exercice sur environnement jetable

Le scénario `scripts/polish-connected/roundtrip.mjs` capture un instantané fictif, vérifie les huit tables et rapproche une transaction ultérieure. Il reconstruit également les transactions dans une table temporaire pour comparer les identifiants et les montants. Ce contrôle s'exécute dans un Supabase CLI jetable sur la CI et complète l'exercice de restauration intégrale vers une instance distincte.

Avant une promotion V3.1 Polish, exécuter la restauration vers une instance jetable distincte. Préparer deux foyers fictifs et une session avec le client V3.0.2. Vérifier la copie des identifiants, les lignes par table, les soldes en centimes et le cloisonnement. Ajouter des mouvements fictifs après l’instantané, puis vérifier leur rapprochement dans une restauration séparée sans doublons. Contrôler aussi les pages servies et l’activation du cache stable après retour arrière. Consigner les résultats et le temps de reprise avant de qualifier la procédure. Les références Git ont été vérifiées, l’exercice de restauration de données reste à réaliser. [Recette RC1](audit/V3_1_POLISH_RC1.md)

