# T5 — Recette finale isolée (07/12/2026)

Base : d7fd2a050055ba77db7936fbb7e490b289d919e6. Les quatre CI de départ sont réussies : T1 47882421347, T2 47882421294, T3 47882421557, T4 47882421405. Gemma expérimental et désactivé par défaut ; aucune réévaluation de la qualité du modèle.

## Audit visuel et direction

Méthode : [Unslop de Damir Sokolovsky](https://github.com/heydamir/unslop), CC BY 4.0 ; SKILL.md, références signs.md et tokens.md consultés. Mode polish, pas de refonte. Produit : budget partagé et individuel, suivi de montants enregistrés. Caractère : calme, précis, quotidien. Univers : registre financier domestique. Moments : carte de reste réel violet #5C29D6 et graphiques informatifs. Signature : répartition segmentée, séparations validées 3 px à l'échelle de référence, réel distinct du prévu. Conservation des choix utilisateurs (dont dégradé monochrome violet, poids des chiffres, ombres et étoile de l'Assistant).

| Passe | Constat et contrôle |
| --- | --- |
| Espacements | Alignement des en-têtes, montants, cartes et boutons ; pas de changement de grille. |
| Couleurs | Contrastes calculés en clair/sombre et avec accents personnalisés ; vert/orange/violet fonctionnels, fond neutre. |
| Icônes | Navigation, catégories et historique cohérents ; pas de remplacement des pictogrammes approuvés. |
| Microcopy | Nom Smart Budget cohérent dans le manifeste, le titre et l'installation ; avertissement véridique sur restauration/réinitialisation cloud. |
| Typographie | Hiérarchie réel/prévu, tabularité, absence de débordements vérifiée ; tailles approuvées conservées. |
| Layout | Matrice existante 28 tailles, deux thèmes, quatre pages, paramètres et modales ; Chromium et WebKit. |
| Détails | Cibles et fermeture de pop-ups, hover/focus, sélecteur de mois ; focus clavier contenu dans le dialogue PWA, Échap et retour du focus. |
| Visuels | Barres simples et segmentées, anneaux, séries de suivi et légendes de la RC2 conservés. |
| Animations | Chargement, convergence des montants, changement d'onglet, prefers-reduced-motion ; pas de nouvelle animation. |

Captures réelles téléchargées et examinées, 390 et 1440 px, quatre pages et deux thèmes dans les deux moteurs ; fenêtres de catégorie/réinitialisation locale et paramètres examinées dans Chromium. Artifacts 16088859265 et 16091162303 (169 captures chacun), code UI identique au code qualifié final ; le réglage de la recette WebKit et Lighthouse ultérieur n'affecte pas les écrans. Les tests de dimensions et de contrastes couvrent davantage de tailles que l'inspection visuelle. Pas de test physique iPhone/Android ni de prétention à une conformité WCAG complète.

## Fonctionnalités et sécurité

- Tests T1 22/22, finance 3/3 ; T2 6/6 groupes (dont nouveau test de transition) ; T3 14/14 statiques, restauration connectée des huit tables, archives et centimes ; T4 11/11 contrats et deux parcours navigateurs.
- Recette complète existante : quatre pages, thèmes, calendrier, filtres, formulaires, interactions des catégories, récurrences, répartition, modifications ciblées, historique groupé de 5 000 opérations dans Chromium, assistant et isolation démo. Les essais REST/T1-T4 exercent les cas cloud et les protections indépendamment de la démo.
- PWA : worker réel et manifeste sur fixture locale, identifiant/scope/start_url inchangés, icônes 192/512, purge de l'ancien cache spécifique, cache d'une autre application préservé, réponse financière non mise en cache, vraie panne de transport et retour réseau, accessibilité clavier et dismissal. Le premier WebKit échouait ponctuellement juste après la coupure socket ; la nouvelle recette exige une réponse réseau fraîche dans les 5 s, sans cache. Pas d'installation physique ou de mode hors connexion financier, volontairement cloud-only.
- Transition T2 : le client V3.1 porte un en-tête de génération supplémentaire, distinct de l'en-tête historique. [Candidat SQL](scripts/t5-recipe/transition-candidate.sql) exécuté uniquement après parité du catalogue et essais coexistence dans Supabase jetable. Sur 1 203 transactions, V3.1 lit toutes les lignes ; après gate, l'ancien moteur, ses mises à jour, insertions, suppressions et son upsert de solde sont refusés ; les nouvelles écritures et le CAS V3.1 passent. Les six triggers historiques restent actifs. En-tête de génération = garde de compatibilité, pas une preuve d'identité ni un remplacement de RLS. Rien n'est appliqué en ligne.
- Réinitialisation : chemin cloud non atomique (suppression des soldes puis push multiple) suspendu avant tout effet ; garde supplémentaire au niveau du helper. Import cloud reste une prévisualisation, import local préservé. En instance cible PostgreSQL distincte T3, alternative administrative atomique testée : sauvegarde pré-reset, archivage des seules données budgétaires actives du foyer choisi, suppression de ses soldes, identités/membres/invitations/autre foyer inchangés, annulation intégrale d'une interruption, restauration exacte. Pas de RPC de reset utilisateur en production ; réactivation nécessite un chemin atomique validé et une autorisation distincte.

## Lighthouse — mesure corrigée et réellement rendue

Le premier rapport (47887400836, 99/82) est invalide : téléchargement et inspection de la capture ont démontré que le CLI historique du builder ignorait l'URL locale passée en deuxième argument, donc CSP bloquait tous les styles/scripts. La recette a été corrigée en appelant build(output,assetBase) directement, CSP profil loopback dédiée (connect-src none), vérification de toutes les ressources JS/CSS 200 et chargées, zéro destination externe, marque de performance sb-t5-rendered vérifiant le foyer fictif, les données calculées et le style de la carte. Ne pas utiliser les anciens scores. Rapport final téléchargé (artifact 16091915858) et capture rendue examinée.

Médianes de trois mesures mobiles simulées, RC2 5ef201f / T5 :

| Mesure | RC2 | T5 |
| --- | ---: | ---: |
| Performance | 72/100 | 72/100 |
| Accessibilité (vue d'ensemble profilée) | 100/100 | 100/100 |
| LCP | 5 261 ms | 5 414 ms |
| CLS | 0,120 | 0,120 |
| TBT | 21 ms | 33 ms |

LCP désigne le bandeau de démonstration ; CSS du serveur HTTP de test et throttling expliquent une partie importante du délai. CLS provient principalement du déplacement du bloc KPI au chargement ; les deux valeurs sont identiques, aucune régression de score. Ce n'est pas une mesure de production. Aucun changement de disposition ou de timing d'animation approuvés pour optimiser artificiellement le benchmark. Contrôle physique et optimisation de chargement ultérieure possibles.

## Preuves et portes restantes

Commit technique e5afc1059e6b2261d4860d87c63f938d04b8ae6a : les six workflows sont terminés et réussis :
- [T1](https://github.com/nishiosxn/budget-app/actions/runs/47888765711)
- [T2 + transition](https://github.com/nishiosxn/budget-app/actions/runs/47888765582)
- [T3 + reset atomique](https://github.com/nishiosxn/budget-app/actions/runs/47888765650)
- [T4](https://github.com/nishiosxn/budget-app/actions/runs/47888765769)
- [T5 navigateurs et PWA](https://github.com/nishiosxn/budget-app/actions/runs/47888765733)
- [T5 Lighthouse](https://github.com/nishiosxn/budget-app/actions/runs/47888765676)

main reste e2072063b30712ffcd1a27dc1f6adffce0d27965 ; work/v3.1-polish et la RC2 publique restent 5ef201fe8d3c703b4b99531d6dbab7e09b5b99c6 (preview-source.json vérifié). Aucun accès aux données Supabase hébergées, aucune migration, aucun déploiement. Aucun fournisseur payant activé.

T5 qualifié en environnement fictif. La promotion reste interdite : inventorier/rapprocher les migrations hébergées sans les rejouer, vérifier sauvegarde récente et clé privée de déchiffrement de l'utilisateur, disponibilité des identités Auth, décider de la transition ordonnée avec anciens clients et des protections SQL avant toute application réelle, décider du maintien explicite de la suspension du reset cloud ou de son remplacement sécurisé. Le mode cloud-only ne garantit pas la conservation d'une modification non acquittée après fermeture forcée ; RPO nul non garanti. Gemma local reste optionnel non distribué et qualité non validée. Les éventuels durcissements, récupération réelle et tests physiques nécessitent leurs autorisations. T6 non commencé ; prochaine étape exclusivement préparation de publication et rollback, sans déploiement.
