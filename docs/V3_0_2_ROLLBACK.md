# Point de restauration avant V3.1 — 1 décembre 2026

- Source production : branche backup/v3.0.2-production-2026-12-01, SHA e2072063b30712ffcd1a27dc1f6adffce0d27965.
- GitHub Pages avant modification de production : branche backup/v3.0.2-pages-2026-12-01, SHA 13ff65f0f3f9b9d341c30a7e3c6bf540f9bce5a4. L'arbre contient aussi les démos isolées de cette date.
- Ces références sauvegardent le code et les fichiers publiés, PAS les données de Supabase ou locales. Les SHA sont immuables, les branches de sauvegarde ne doivent pas être déplacées. Avant toute promotion : export privé du foyer et vérification de restauration, inventaire schéma/RLS, compatibilité ascendante et descendante, aucune migration destructrice.
- Promotion : validation utilisateur et recettes complètes, puis commit de livraison isolé, contrôle GitHub Pages et PWA. Conserver les références de la version stable et de la version candidate.
- Retour arrière : sur une branche de restauration, reconstruire uniquement les fichiers de production depuis les arbres de sauvegarde, en préservant les démos et l'historique ; commit normal sur la branche de publication, sans force-push. Vérifier la compatibilité des données et des caches/service worker. Ne jamais restaurer une ancienne sauvegarde de données par-dessus des transactions récentes sans décision explicite et rapprochement. Ne pas supprimer de données ni rétrograder le schéma automatiquement. Vérifier authentification, foyers, synchronisation et soldes après rollback.
- Aucune restauration exécutée, aucune production modifiée.
