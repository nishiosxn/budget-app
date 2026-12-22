# Smart Budget V3.1 — Dossier de préparation de publication T6
Date : 7 décembre 2026. **NO GO production : autorisation distincte et portes non satisfaites.**

## Références immuables et preuves

| Périmètre | SHA / preuve |
| --- | --- |
| Source V3.0.2 stable | e2072063b30712ffcd1a27dc1f6adffce0d27965 |
| Pages stable sauvegardées | 13ff65f0f3f9b9d341c30a7e3c6bf540f9bce5a4 |
| Pages observées à l'ouverture T6 | 7aeb4161d9e06867d8e757f3737c90621f6407cd |
| RC2 publique isolée | 5ef201fe8d3c703b4b99531d6dbab7e09b5b99c6 |
| Code candidat T5 (source de livraison applicative) | e5afc1059e6b2261d4860d87c63f938d04b8ae6a |
| Base de finalisation T6, documentation comprise | 92f56bc17d72cc9c5bde064ddca4ea66fd9a91b1 |
| Tests supplémentaires T6 avant documentation | dd0feb4a36492fb91b4a3efcf0cbd7439cca4f90 |

Dernières CI vérifiées sur 92f56bc : [T1](https://github.com/nishiosxn/budget-app/actions/runs/47889867975), [T2](https://github.com/nishiosxn/budget-app/actions/runs/47889867920), [T3](https://github.com/nishiosxn/budget-app/actions/runs/47889868088), [T4](https://github.com/nishiosxn/budget-app/actions/runs/47889867934), [T5 UI/PWA](https://github.com/nishiosxn/budget-app/actions/runs/47889868030), [T5 Lighthouse](https://github.com/nishiosxn/budget-app/actions/runs/47889868034) : six sur six réussies. Les preuves antérieures sont dans [T5](T5_RECIPE.md). Le code applicatif T5 n'est pas modifié par T6.

**T6 :** simulation indépendante en mémoire des vrais manifestes Git : 46 fichiers applicatifs V3.0.2 identiques entre Pages et source stable, 57 fichiers candidats, 703 fichiers non applicatifs conservés, restauration exacte des chemins et blobs stables (y compris retrait des nouveaux JS), préservation d'une préversion fictive ajoutée après promotion, les 14 fichiers historiques SQL sont byte-à-byte identiques. Le comparateur de ledger a été exécuté sur métadonnées fictives reproduisant 24 entrées (10 exactes, 4 écarts d'horodatage, 10 uniquement hébergées), quatre entrées invalides rejetées et aucune autorisation automatique, même avec égalité exacte. La nouvelle CI T6 et les reruns T1–T5 ne sont pas encore observables au relevé initial ; le test Git par index jetable et le scénario SQL freeze/rollback/reprise restent à confirmer par leurs journaux. Ne pas confondre simulation des manifestes avec exécution du workflow.

## A. Rapprochement des migrations (lecture seule à autoriser séparément)

Constat T2, pas un nouveau contrôle de l'hébergé : 24 migrations hébergées, 14 versionnées dont 4 noms à horodatage différent (déduplication V2.5, deux soldes V2.6, alignement V2.7), 10 seulement hébergées (4 incident novembre et 6 pilotes Assistant/quota). Aucun fichier SQL historique modifié par T6. Ne pas rejouer le dossier de migrations, lancer db push/reset, réparer le ledger ni supprimer les entrées hors dépôt. Les versions et noms ne prouvent pas l'équivalence de leur contenu. Les RPC non reproduites dans la fixture T2 doivent rester préservées.

Après accord explicite pour un préflight en lecture seule, l'opérateur extrait uniquement les deux champs non financiers version et name du catalogue des migrations :

```sql
select version, name from supabase_migrations.schema_migrations order by version;
```

Exporter le résultat en JSON (tableau d'objets à deux propriétés, aucun SQL stocké ni secret), conserver hors Git le fichier de travail, comparer avec :

```sh
node scripts/t6-release/migration-ledger.mjs /chemin/prive/migrations-metadata.json
```

Le script calcule aussi SHA-256 des fichiers locaux, signale correspondances, timestamps différents, noms absents, doublons et collisions. Toute sortie demande une revue humaine. Si un nom est null, inattendu ou non unique, STOP : inspection manuelle, pas de normalisation hasardeuse. Aucun SQL n'est exécuté par le script.

Pour chaque ligne, classer : équivalence prouvée du DDL et des effets / divergence / historique incident ou pilote à conserver / inconnu. Rapprocher catalogue T2 (tables/colonnes, politiques RLS, contraintes/index, privilèges tables et colonnes, fonctions et ACL, triggers, Realtime), ainsi que schémas privés de sauvegarde et incident. Garder les 6 déclencheurs historiques actifs. Vérifier en lecture seule les préconditions de FK composite même foyer et d'identité immuable des soldes sans exposer de lignes ; compter les anomalies seulement. Si la parité est absente, traiter les écarts séparément. Préparer des scripts de production nouveaux, ciblés et relus, uniquement après ce rapprochement et un nouveau test jetable ; ne jamais déplacer/renommer les anciennes migrations ni copier la fixture SQL sur l'hébergé.

Le [durcissement T2](../scripts/t2-security/candidate-hardening.sql) et le [gate T5](../scripts/t5-recipe/transition-candidate.sql) restent des **candidats de laboratoire**, non des migrations de production. Les protections historiques, RLS et ACL ne doivent jamais être retirées.

## B. Préconditions sauvegarde et récupération (NO GO si une manque)

- [ ] Dernier instantané privé complet, huit tables, archives et horodatages ; cron actif et dernière exécution vérifiée. Le planning prévu est toutes les 6 h (retention 30 jours). Aucun état actuel de l'hébergé vérifié dans T6.
- [ ] Export hors site chiffré récent (objectif <24 h hors incident) ; GitHub metadata : dernier run planifié observé [47839015642](https://github.com/nishiosxn/budget-app/actions/runs/47839015642), succès, artifact 16069105451, 7 462 669 octets, créé le 07/12/2026 à 14:12 UTC, expiration 05/02/2027. Aucun téléchargement ni lecture de cet export réel par l'assistant. L'artefact ne garantit ni déchiffrement ni intégrité logique.
- [ ] L'utilisateur confirme sur son PC que la clé privée age actuelle permet le déchiffrement de l'archive récente et que pg_restore --list réussit (voir [export chiffré](OFFSITE_BACKUP.md)). Ne jamais transmettre clé privée, URL DB, dump déchiffré ou données financières au chat/GitHub. Déchiffrement et inspection restent privés.
- [ ] Disponibilité et récupération des identités Auth / dépendances nécessaires, droits et configuration externe. Le dump sélectionne trois schémas et n'est pas un backup complet du projet ; aucune garantie de récupération totale d'Auth/Storage. Si restauration réelle nécessaire, autorisation distincte, environnement isolé contrôlé par l'opérateur, aucune donnée réelle dans la CI.
- [ ] Plan de rapprochement des modifications postérieures et décision RPO/RTO. Les essais T3 ont restauré les huit tables fictives, archives, IDs, centimes et écritures postérieures dans une instance distincte ; une perte totale de la source peut perdre les écritures non sauvegardées, et une fermeture forcée peut perdre des opérations non acquittées.
- [ ] Juste avant bascule autorisée, quiescence et instantané pré-intervention + export chiffré récent, empreintes/comptages/centimes privés conservés. Une sauvegarde antérieure ne doit jamais être restaurée automatiquement.
- [ ] Les deux utilisateurs acceptent l'indisponibilité temporaire, ferment les anciens clients et vérifient les opérations en attente avant maintenance. Aucun nouvel utilisateur/invitation, aucune intervention admin/Edge Function susceptible d'écrire. Recenser les appareils et versions installées.

## C. Recette physique, uniquement comptes et données fictifs

Effectuer sur un environnement connecté isolé spécifiquement approuvé, pas la RC2 publique opaque ni le foyer réel. Il faut une instance de test et un site de recette distinct autorisés ultérieurement : T6 ne les publie pas. La RC2 peut servir à la comparaison visuelle seulement ; elle ne teste pas le backend de finalisation.

| Appareil | Test | Critère |
| --- | --- | --- |
| iPhone Safari + PWA installée | installation depuis Partager, réouverture, mode clair/sombre/système, zoom manuel | icône Smart Budget, scope correct, pas de zoom involontaire sur les champs, aucune coupure |
| Android Chrome + PWA installée | installation, fermeture/réouverture et mise à jour depuis un ancien client | version candidate et nouveau header, pas de données financières en cache |
| Desktop Chromium / Safari disponible | deux tailles de fenêtre, clavier, focus, formulaires, navigation | quatre pages, réglages, mois, historique et modales sans débordement |
| Deux sessions, deux foyers fictifs | création, édition, récurrences, ajustements, épargne partagée, solde initial, conflits | centimes exacts, une opération par confirmation, aucun mélange de foyers |
| Deux appareils du même foyer | création simultanée, modification concurrente et reconnexion | données confirmées conservées, conflit explicite, pas de doublon |
| Réseau coupé | modification en cours, retour réseau, actualisation | statut honnête, pas d'ancien cache financier, vérifier données acquittées et avertir sur modifications non acquittées |
| Assistant local et microphone | saisie, refus ambigu, correction formulaire, consentement et arrêt de dictée | confirmation manuelle, catégorie validée, fallback sans Gemma, aucun envoi financier à IA externe |
| Transition / ancien onglet | ancien client ouvert puis bascule contrôlée | écriture ancienne refusée, instruction de mise à jour, nouveau client complet, aucun solde présenté comme exact depuis un ancien historique tronqué |
| Sauvegarde / reset | export, import prévisualisé, reset cloud suspendu | export intact, aucune écriture destructive, décision explicite de maintien du blocage |

Consigner appareil/OS/navigateur, SHA, scénario, résultat et preuve anonymisée. Toute anomalie financière, d'isolation, de mise à jour ou de synchronisation bloque la publication. Tests matériels non exécutés à ce jour. Lighthouse T5 : 72/100 performance et 100/100 accessibilité sur l'accueil fictif, LCP 5,41 s en simulation ; pas une certification générale ni un test physique.

## D. Séquence proposée — aucune commande à exécuter aujourd'hui

1. Autoriser seulement le préflight et la recette physique, vérifier les nouvelles CI sur SHA final et revoir le ledger / catalogue / sauvegardes. Choisir maintien de la suspension du reset cloud et Gemma désactivé (recommandé), ou lot séparé avant release. Documenter risques acceptés, responsable et fenêtre.
2. Préparer une release PR vers develop puis main conformément à AGENTS.md, sans fusion. Vérifier la compatibilité des arbres et les workflows à permissions write : la publication RC2 est limitée au chemin dédié, ne pas la déclencher par erreur ; le job offsite n'est autorisé que sur main. Ne créer ni tag ni déploiement sans accord.
3. **Nouvelle autorisation explicite de publication**, avec SHA, migration ciblée validée, sauvegarde vérifiée, date/fenêtre et plan de rollback. Arrêt si une porte est rouge. Préserver main, RC2 et previews durant toute la préparation.
4. Durant la fenêtre : prévenir utilisateurs, attendre acquittements, cesser écritures et opérations administratives. Activer la maintenance côté serveur par script production séparé autorisé (laboratoire : lock des six tables et fonction historique en mode refus de tout INSERT/UPDATE/DELETE sur ces tables). Le lock doit être borné, attendre la fin des écritures existantes et ne jamais désactiver les triggers. Le gel ne couvre pas toutes les autres tables/services : quiescence séparée requise. Capturer l'état pré-intervention après gel et contrôler sauvegardes/manifestes.
5. Contrôler nouveau catalogue/durcissement validé. Préparer la racine Pages sur un checkout séparé du head observé, allowlist index.html, manifest.webmanifest, sw.js, legacy-profile.html, js/, css/, icons/, admin/ seulement ; supprimer les fichiers obsolètes dans ces chemins, conserver tous les autres chemins. Vérifier SHA et arbres, refuser les changements concurrents, commit normal et PR/fusion selon permissions, pas de force-push. Ne pas publier scripts, SQL, poids Gemma, fixtures, logs ou données. Vérifier que les fichiers réellement servis et leurs versions correspondent, que la RC2 et tous les snapshots sont inchangés.
6. Servir une maintenance sans état financier tant que les nouveaux clients ne sont pas vérifiés. Activer seulement le gate génération V3.1 et conserver l'en-tête historique 20261116-hf1 + six triggers. Le header de génération protège les clients par compatibilité, pas une preuve d'identité, et ne remplace jamais RLS. Contrôler immédiatement refus legacy et accès du client compatible, puis effectuer le parcours fictif autorisé. L'ancien client peut toujours lire un historique incomplet ; ne pas le présenter comme un mode lecture fiable. Si une erreur survient, freeze avant toute autre action.
7. Si toutes les preuves sont vertes, rouvrir aux utilisateurs, vérifier version PWA, authentification, isolation, chargement complet et synchro ; surveillance renforcée, comparaison privée de l'état, consignation. Pas de promesse de RPO nul. Garder les anciens SHA et snapshots. Aucun reset automatique.

## E. Retour arrière

**Principe : retour du code distinct du retour des données.** La V3.0.2 n'est pas une cible de reprise d'écriture après passage V3.1 : pagination limitée et upsert sans CAS. Ne pas revenir à la logique historique permissive du guard, ne pas baisser le schéma, ne pas réimporter un snapshot global.

- Déclencheurs : écart de centimes/identifiants, fuite interfoyer, écritures refusées par le nouveau client, perte/duplication, PWA obsolète, erreur critique, sauvegarde ou contrôles indisponibles. STOP, gel des six tables, quiescence des autres services, capture de l'état actuel et preuves privées.
- En premier choix, maintenance sans informations financières puis correctif en avant à partir de la V3.1 qualifiée. Si nécessaire, restauration des fichiers applicatifs stables exacts sur un checkout temporaire (voir [point de restauration](V3_0_2_ROLLBACK.md)), **uniquement sous gel** et sans réouverture du client ancien. Préserver RC2, snapshots, nouveaux chemins de préversion, documents et historique ; restaurer les fichiers stables, retirer seulement les fichiers candidats dans l'allowlist, vérifier le diff puis commit normal. Préférer un écran de maintenance à un ancien tableau tronqué ; ne pas afficher de chiffres anciens comme exacts.
- [Recette Git](../scripts/t6-release/rehearsal.test.mjs) : indexes et objets éphémères, aucune mise à jour de ref ou remote. [Recette SQL](../scripts/t2-security/connected.test.mjs) : freeze proposé, vérifier refus des six tables et rôles, instantané des huit tables inchangé, réactivation gate compatible seulement, nouvelle écriture à 7,89 €, sans duplication. [Freeze](../scripts/t6-release/freeze-candidate.sql) est réservé à la fixture, sans migration hébergée. Les nouvelles CI doivent réussir avant de considérer ce scénario exécuté. T3/T5 antérieurs : restauration, réconciliation et PWA testées en jetable ; ne pas extrapoler à un rollback réel.
- Si les données sont intactes, ne rien restaurer. Si elles sont affectées, suivre [récupération](BACKUP_RECOVERY.md) : copie pré_restore, comparaison ciblée des IDs/centimes/archives, rapprochement postérieur, transaction isolée testée puis accord séparé pour correction. Conserver les écritures V3.1 validées.
- Avant reprise : comparer toutes les lignes concernées et compteurs privés, 6 guards actifs, RLS intacte, PWA réseau direct et cache ancien purgé, version compatible requalifiée, dernier snapshot présent. Réouverture uniquement après validation explicite du client compatible. Le temps de test jetable n'est pas un RTO garanti.

## F. Décision finale
- Préparation T6 enregistrée ; **publication non autorisée, NO GO**.
- Conditions bloquantes : nouveaux workflows T6 et non-régression à confirmer, rapprochement réel du ledger et catalogue, sauvegarde/clé/Auth, appareils physiques, décision de reset suspendu et plan de maintenance/rollback validé, autorisation explicite.
- Production et Supabase hébergé non modifiés, aucun déploiement/merge/tag. Prochaine action : vérification des CI T6, puis préflight lecture seule et recette physique autorisés séparément ; présenter GO/NO GO final avec SHA et demander l'autorisation de publication seulement lorsque les preuves sont complètes.


## Addendum — qualifications T6

Le test de reconstruction réelle des arbres via index Git jetable et le comparateur de ledger sont confirmés : 5/5, validateur général réussi ([CI 47904897858](https://github.com/nishiosxn/budget-app/actions/runs/47904897858)). Racine avant/après SHA-256 : c906e89bc206904d2f58c6a80e1cc9baf5bb873a4f3b7a86a9c2a4905abf3651, 46 fichiers stables, 57 candidats, 703 chemins non applicatifs préservés, aucune ref déplacée.

Première recette SQL combinée 47904897836 : T5 transition passée, échec ENOBUFS du snapshot intégral de huit tables ; le test calcule désormais comptage + SHA-256 de toutes les lignes et colonnes triées dans PostgreSQL. Seconde CI 47905498170 : T5 et les refus des six tables passent, assertion service_role corrigée de P0001 vers 42501 conformément aux ACL du catalogue (aucun UPDATE sur transactions), sans relâcher les protections. Le test du refus du rôle postgres via trigger reste distinct. Le gel des six tables concerne les événements INSERT/UPDATE/DELETE ; TRUNCATE, DDL, autres tables et services exigent quiescence administrative séparée. Ne jamais prétendre que le gel suffit à interdire toute intervention privilégiée.

Relevé des workflows du commit technique b92a287b8725a0eeaf8f4559aec9f0be6f692da3 :
- [T5 — Recette visuelle et PWA](https://github.com/nishiosxn/budget-app/actions/runs/47906017877) : in_progress
- [T3 — Restauration jetable](https://github.com/nishiosxn/budget-app/actions/runs/47906017972) : in_progress
- [T6 — Retour arrière isolé](https://github.com/nishiosxn/budget-app/actions/runs/47906018067) : réussi
- [T2 — Supabase jetable](https://github.com/nishiosxn/budget-app/actions/runs/47906017952) : in_progress
- [T5 — Lighthouse isolé](https://github.com/nishiosxn/budget-app/actions/runs/47906017931) : réussi
- [T1 — Synchronisation isolée](https://github.com/nishiosxn/budget-app/actions/runs/47906017856) : réussi
- [T4 — Assistant isolé](https://github.com/nishiosxn/budget-app/actions/runs/47906018036) : réussi

Les tests non terminés au relevé restent à confirmer. Aucun changement de code applicatif, ni de migration historique, ni d'accès aux données hébergées. Production main, gh-pages et RC2 contrôlées inchangées. NO GO jusqu'à la clôture CI et aux portes préflight/recette physique.


## Clôture de la recette T6 — 07/12/2026

Vérification du commit b92a287 : six workflows réussis sur sept, seul T2 échoue (47906017952). L'adaptateur de test appelait le writer bas niveau de solde sans actualiser son CAS, contrairement à saveAccountOpeningBalance côté UI. Le conflit CLOUD_OPENING_CONFLICT était donc légitime. Correctif au commit 54edfda4c441e60ffdce604093833fe19f323c99 : rechargement du solde acquitté avant le gel, quatre lignes ajoutées au seul test connecté. Aucune modification du code applicatif, du SQL ou des permissions.

**Rollback SQL qualifié :** [47918701409](https://github.com/nishiosxn/budget-app/actions/runs/47918701409), six groupes sur six, zéro échec. La transition conserve les six triggers historiques, le nouveau client lit les 1 203 transactions initiales ; pendant le gel les écritures testées sont refusées, les empreintes et comptages des huit tables restent identiques. Les ACL refusent service_role et le trigger refuse l'UPDATE postgres testé. Après deux applications du gate compatible, l'ancien client reste bloqué, V3.1 conserve ses écritures acquittées et ajoute une transaction de 7,89 € une seule fois ; 1 205 transactions actives. Durée de la recette gel/reprise 971 ms (pas un RTO de production). Le gel n'est pas une garantie contre TRUNCATE/DDL ou d'autres services : quiescence administrative requise.

**Rollback Git qualifié :** [47918701201](https://github.com/nishiosxn/budget-app/actions/runs/47918701201), 5/5, 46 fichiers stables, 57 candidats, 703 chemins non applicatifs préservés, SHA-256 racine restaurée identique, références inchangées.

Relevé de la non-régression sur 54edfda4c441e60ffdce604093833fe19f323c99 :
- [T5 — Recette visuelle et PWA](https://github.com/nishiosxn/budget-app/actions/runs/47918701190) : in_progress
- [T1 — Synchronisation isolée](https://github.com/nishiosxn/budget-app/actions/runs/47918701181) : réussi
- [T4 — Assistant isolé](https://github.com/nishiosxn/budget-app/actions/runs/47918701195) : réussi
- [T6 — Retour arrière isolé](https://github.com/nishiosxn/budget-app/actions/runs/47918701201) : réussi
- [T5 — Lighthouse isolé](https://github.com/nishiosxn/budget-app/actions/runs/47918701481) : réussi
- [T2 — Supabase jetable](https://github.com/nishiosxn/budget-app/actions/runs/47918701409) : réussi
- [T3 — Restauration jetable](https://github.com/nishiosxn/budget-app/actions/runs/47918701153) : réussi

T6 : les deux scénarios de rollback sont validés. La non-régression globale du nouveau commit n'est pas encore entièrement terminée au relevé ; le parcours T5 Chromium/WebKit/PWA du commit b92a287 était vert et le code applicatif est strictement identique. Toute CI encore en cours doit être confirmée avant promotion.

La qualification technique n'est pas une autorisation de production. NO GO : préflight catalogue/ledger en lecture seule séparément autorisé, sauvegarde récente et déchiffrement privé confirmé, récupération Auth et dépendances, recette physique sur environnement fictif approuvé, décision explicite reset cloud suspendu / Gemma désactivé, fenêtre de maintenance, scripts de production ciblés revus et autorisation explicite de mise en production avec SHA. Ne pas rejouer les migrations historiques, ne pas réactiver les écritures V3.0.2 après transition. Aucun accès aux données hébergées, aucune fusion, aucun déploiement. Main, gh-pages et RC2 inchangées, comparées aux SHA de départ.


### Verdict final T6

Les sept workflows de 54edfda4c441e60ffdce604093833fe19f323c99 sont terminés et réussis : T1 47918701181, T2 47918701409, T3 47918701153, T4 47918701195, T5 visuel/PWA 47918701190 (Chromium et WebKit, tous les tests passés), T5 Lighthouse 47918701481, T6 47918701201. La non-régression précédemment en cours est désormais confirmée. T6 clôturé en environnement jetable, sans nouvelle modification applicative. Toutes les préconditions A–F avant production demeurent obligatoires, notamment lecture seule du catalogue/ledger, vérification privée de la sauvegarde et de la clé, récupération Auth, recette physique fictive, décision sur reset suspendu et Gemma désactivé, fenêtre de maintenance, scripts ciblés validés et autorisation explicite. NO GO production ; aucune publication.
