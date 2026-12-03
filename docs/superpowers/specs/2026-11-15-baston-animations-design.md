# La Baston du Midi : animations des coups

Statut : implémentée (2026-11-15, plan `docs/superpowers/plans/2026-11-15-baston-animations.md`) : familles, atelier, Elsa retouchée et validée, cinq autres persos classés (retouche du Macron Punch). Écarts demandés par le joueur pendant l'implémentation : hitboxes du B haut d'Elsa en anneau, prise en capsule, B haut prioritaire en diagonale, tap jump désactivé par défaut, projectiles dessinés, vraies armes, persos du pack réduits à l'affichage. Prime sur la partie « poses des coups » de `2026-11-13-baston-du-midi-design.md` là où elles divergent.

## Pourquoi

Les coups « ne ressemblent à rien » (retour du joueur). Les frame data sont bien celles de P+ (Elsa = Link : jab en trois, fsmash en deux temps, nair qui reste sorti, dair en piqué, tourbillon, flèche, boomerang, bombe), mais l'animation ne le montre pas : `lib/baston/anim.ts` produit tous les coups avec le même schéma générique (armement, détente, frappe, accompagnement), guidé seulement par la position de la première hitbox et le membre choisi par `membreDe`. Un coup de louche, un coup de pied et un uppercut se ressemblent.

But : qu'en voyant un coup, on reconnaisse son type de geste (taille, coup par-dessus la tête, estoc, uppercut, coup de pied fouetté, toupie, piqué…), avec une préparation, un impact et une suite lisibles, et que le bout qui frappe passe par les hitboxes au bon moment.

## Objectifs

- Étape 1 (dégrossir) : une quinzaine de **familles de gestes**, chacune décrite par des poses clés ; chaque coup de chaque perso est rangé dans une famille et ses poses sont calées sur ses frames (début et fin des hitboxes, total) et sur la position de ses hitboxes.
- Étape 2 (ajuster) : des **retouches par coup**, au même format, qui remplacent ou corrigent les poses de la famille pour ce coup seulement.
- Un **atelier d'animation** (développement seulement) pour voir un coup frame par frame et le capturer.
- Ordre : familles + atelier, puis Elsa entièrement (familles puis retouches, validée par le joueur sur captures), puis les cinq autres persos.

## Non-objectifs

- Aucun changement du moteur, des frame data, des hitboxes, du réseau ni du protocole (`VERSION_BASTON` reste 1 ; écarts demandés ensuite par le joueur : cf. statut, version passée à 2). L'animation est du rendu seulement : `anim.ts` lit l'état du moteur et ne le modifie jamais.
- Pas d'animations importées (Mixamo, pack Quaternius, captures de jeux) : poses écrites dans le code.
- Aucune animation de Nintendo copiée ni reproduite (ni données extraites, ni décalque image par image) : on écrit nos propres poses ; seul le type de geste suit la catégorie du coup.
- Les animations hors coups (locomotion, saut, coup reçu, culbute, rebord, provocations) ne sont pas refaites, sauf si une famille les réutilise.

## Contraintes

- `anim.ts` reste PUR (ni three, ni DOM, ni horloge), déterministe, une pose par frame logique ; `interpolerPose` et `creerAnimateur` gardent leur contrat (fondu `FONDU` entre groupes).
- Le test existant « tous les coups de tous les persos : le bout qui frappe est sur la première hitbox à sa première frame active, aucune pose invalide » (`rendu-pur.test.ts`) reste vert ; il est étendu : le bout qui frappe reste dans (ou au contact de) une hitbox active **à chaque frame active**, pas seulement la première.
- La « détente » finit avant la frappe (test existant).
- Les poses restent dans le plan du jeu (x, y) avec un côté devant / derrière (`z` des membres) ; les modèles 3D (`rendu-persos.ts`, `Peau.poser`) suivent la pose par IK, rien à changer de ce côté.
- Les coups chargés (smashs, spéciaux chargeables) gardent une pose de charge tenue pendant `e.charge`.

## Approches considérées

1. Familles de gestes + retouches par coup (retenu, en deux étapes) : couvre ~220 coups vite, puis on affine là où ça compte.
2. Poses clés à la main pour chaque coup, sans familles : le plus fin, beaucoup trop long seul ; il devient l'étape 2.
3. Animations importées (Mixamo, Quaternius) recalées : trop peu de gestes dans le pack, Mixamo en 3D libre alors que le jeu est de profil, tout serait à recaler sur les frames.

## Conception

### Format d'une animation de coup (PUR)

- `PoseCle` : instant (frame, ou repère relatif : `"debut"`, `"fin"`, `"total"` d'une hitbox avec un décalage), cibles partielles du corps (mains, pieds, buste, tête, bassin, vrille, angle de l'arme), et un **interpolateur** (lisse, sortie rapide, rebond…).
- `Famille` : fonction PURE `(coup, perso, H) → PoseCle[]` qui place ses poses à partir des frames et des hitboxes du coup (ex. pour une taille : main armée derrière l'épaule à `debut − détente`, au contact de la hitbox à `debut`, balayage jusqu'à la dernière hitbox à `fin`, accompagnement jusqu'à `total`).
- `Retouche` : poses clés par coup (`perso:coup`), fusionnées par-dessus celles de la famille (remplacer une pose, en ajouter une, décaler un instant).
- Tables : `FAMILLES` (registre), `CLASSEMENT` (`perso:coup` → famille + paramètres), `RETOUCHES`. Un coup absent du classement garde l'animation actuelle (repli), et un test liste les coups non classés.
- Fichiers (proposition, le plan tranche) : `lib/baston/anim-coups/` avec `types.ts`, `familles.ts`, `classement.ts`, `retouches/<perso>.ts`, `evaluer.ts` (pose à la frame f à partir des poses clés) ; `ciblesCoup` d'`anim.ts` délègue à `evaluer`.

### Familles de départ (à affiner par le plan)

Taille horizontale ; coup par-dessus la tête (de haut en bas) ; estoc (pique devant) ; uppercut / coup vers le haut ; balayage bas ; coup de pied fouetté ; coup de pied sauté qui reste sorti (nair) ; coup de pied arrière ; piqué vers le bas (dair) ; piétinement ; toupie / tourbillon (plusieurs coups) ; enchaînement en deux ou trois temps (jabs, fsmash en deux) ; série rapide (jab rapide) ; tir / lancer d'objet (projectile) ; prise (grab, pummel, lancers) ; réflecteur / pose de garde active.

### Atelier d'animation

- Page ou panneau de développement (hors production, comme les crochets `window.__baston`) : choix du perso et du coup, curseur frame par frame, lecture lente, hitboxes et hurtboxes affichées, pose filaire et modèle 3D côte à côte, nom de la famille et des retouches appliquées.
- Crochet `window.__bastonAtelier` (`charger(perso, coup)`, `frame(n)`) et script de captures `scripts/baston/captures_coups.mjs` (une planche par coup : 4 à 6 frames clés) pour relire sans navigateur.

## Tests

- Évaluation des poses clés (`evaluer`) : bornes, interpolateurs, fusion des retouches.
- Pour tous les coups de tous les persos : bout qui frappe au contact d'une hitbox active à chaque frame active ; pose valide (longueurs des membres tenues, pieds au-dessus du sol au sol) ; détente avant la frappe ; continuité (pas de saut de pose entre deux frames hors changement d'action, cf. `distancePoses`).
- Classement : chaque coup de chaque perso a une famille (ou figure dans une liste explicite de replis).
- Captures de l'atelier relues à l'œil, Elsa validée par le joueur avant les autres.

## Laissé au plan

- Liste exacte des familles et classement de chaque coup (≈ 37 coups × 6 persos), paramètres par famille, découpage des fichiers, forme exacte de l'atelier (page dédiée ou panneau dans la Baston).
