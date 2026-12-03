# Baston : modèles du pack Quaternius et Charlie Kirk, plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** remplacer les figures filaires d'Elsa, du chef de La Mijote, du chef du Trèfle et de Sylvain Durif, et le tigre, par des modèles low poly du pack CC0 de Quaternius ; le perso `tigre` devient `kirk` (Charlie Kirk).

**Architecture :** cinq `.glb` allégés dans `public/baston/`, chargés à la demande par un petit chargeur à cache ; la classe `Peau` de `lib/baston/rendu-persos.ts` gagne ce qu'il faut pour un squelette Quaternius (pieds en cibles d'IK hors de la chaîne, couleurs par matériau, matériaux masqués, pose de liaison). Données de peau pures dans un module à part, testées sur les vrais fichiers.

**Tech Stack :** TypeScript, three (GLTFLoader + MeshoptDecoder), vitest, `@gltf-transform/cli@4.1.1` via npx.

**Spec :** `docs/superpowers/specs/2026-11-15-baston-skins-design.md`

## Global Constraints

- Source des modèles : `~/Téléchargements/glTF-20261115T140217Z-1-001.zip` (dossier `glTF/` du pack Quaternius « Ultimate Animated Character Pack », nov. 2019, CC0).
- Modèles : `kirk` = `Suit_Male`, `elsa` = `Chef_Female`, `mijote` = `Chef_Hat`, `trefle` = `Chef_Male`, `durif` = `Wizard`. Macron garde `/macron/macron.glb`.
- Charlie Kirk : caricature neutre, aucune allusion à sa mort, ni arme à feu, ni blessure. Ton rigolo, jamais de tiret cadratin (règle de `habillage_persos.py`).
- Moteur, frame data, réseau, protocole inchangés : `VERSION_BASTON` reste 1.
- Premier chargement du site inchangé : rien de `three` ni des GLB importé statiquement (`lib/baston/ui-baston.test.ts`).
- Tests : `npx vitest run lib/baston` vert à la fin de chaque tâche.
- Ne pas toucher au Tigre 3D du reste du site (`lib/tigre3d`, `public/tigre/`) ni au Macron de l'easter egg.

## Review Focus

- Réglage de lobby mémorisé avec `perso: "tigre"` ou `adversaires: ["tigre"]` : doit retomber sur des valeurs valides sans planter (test en Tâche 1).
- GLB qui ne charge pas (404, réseau) : la figure filaire reste affichée, aucune exception (test du chargeur en Tâche 3).
- Perso vu de gauche (`dir = -1`) : la peau ne doit pas être en miroir ni à l'envers (vérifié aux captures, Tâche 4).
- Deux joueurs avec le même perso : chacun son clone et ses matériaux, la teinte du port les distingue (captures, Tâche 4).
- Pieds : jamais sous le sol, le pied du modèle suit la cheville (pieds Quaternius hors de la chaîne de la jambe) ; test pur en Tâche 3.

---

### Task 1 : renommer `tigre` en `kirk`

**Files :**
- Rename : `lib/baston/persos/tigre.ts` → `lib/baston/persos/kirk.ts` (export `TIGRE` → `KIRK`), `lib/baston/speciaux/tigre.ts` → `lib/baston/speciaux/kirk.ts` (`SPECIAUX_TIGRE` → `SPECIAUX_KIRK`)
- Modify : `lib/baston/persos/types.ts`, `persos/index.ts`, `persos/fiches.ts`, `speciaux/index.ts`, `speciaux/commun.ts` (commentaire), `lobby.ts`, `anim.ts` (`STYLES`, provocation), `effets-modele.ts`, `jeu.ts` (`matiere`), `rendu-persos.ts` (`case "tigre"`), `reseau/serialisation.ts`, `scripts/baston/generer_persos.py`, `scripts/baston/habillage_persos.py`, tous les `*.test.ts` de `lib/baston` qui citent `"tigre"`, `scripts/baston/*.mjs` s'ils le citent
- Test : `lib/baston/lobby.test.ts` (créer s'il n'existe pas)

**Interfaces :**
- Produces : `IdPerso = "kirk" | "elsa" | "mijote" | "durif" | "trefle" | "macron"`, `ID_PERSOS` dans le même ordre (kirk en premier), `PERSOS.kirk`.

- [ ] **Step 1 : test de la normalisation**

```ts
it("un réglage mémorisé avec l'ancien perso tigre retombe sur des valeurs valides", () => {
  const c = normaliserConfigLobby({ perso: "tigre", adversaires: ["tigre", "macron"] });
  expect(c.perso).toBe("kirk");
  expect(c.adversaires.every((p) => ID_PERSOS.includes(p))).toBe(true);
});
```

- [ ] **Step 2 : lancer, il échoue** : `npx vitest run lib/baston/lobby.test.ts` → FAIL.
- [ ] **Step 3 : renommer** (`git mv` pour les deux fichiers, puis `grep -rn "tigre\|TIGRE\|Tigre" lib/baston app/components/baston scripts/baston serveur-fps/src/baston.ts` jusqu'à ce qu'il ne reste que des mentions du Tigre 3D du site). Défaut du lobby : `perso: "kirk"`. Si `normaliserConfigLobby` garde un adversaire inconnu, le filtrer.
- [ ] **Step 4 : habillage de Kirk** dans `habillage_persos.py` puis régénération (`python3 scripts/baston/generer_persos.py`, vérifier par `git diff` que seules les chaînes changent) ou, si le script exige des sources absentes, édition directe de `persos/kirk.ts` et `fiches.ts`. Valeurs fixées :
  - `nom` : « Charlie Kirk » ; `sousTitre` : « Une table, un micro, un avis sur tout. Rapide, bavard, léger. »
  - `victoire` et bulle `fsmash` : « Prove me wrong. » ; `fsmashMacron` : « Débat terminé ! » ; `ko` : « Je… reviens… au micro… » ; `provocation` (lore) : « Pose sa pancarte : « Change my mind. » »
  - Bulles `attente`, `downB`, `lasso` : à écrire dans le même ton (débat de campus, micro, pancarte, casquette), entrée : « Arrive avec sa table pliante et son micro. »
  - Noms des 37 coups : à réécrire sur ce thème (le constructeur choisit), mêmes clés.
- [ ] **Step 5 : ce qui suivait le tigre** : `matiere()` de `jeu.ts` → `"poing"` pour kirk (supprimer la ligne `griffe`) ; provocation d'`anim.ts` → bras droit tendu index pointé devant (`mainD` vers `{ x: 0.42 * H, y: 0.62 * H }`), main gauche sur la hanche ; `STYLES.kirk` = l'ancienne ligne `tigre` ; la pose spéciale `e.perso === "tigre" && !marche` (anim.ts:178) supprimée ; dans `rendu-persos.ts`, `case "kirk"` ne dessine plus ni oreilles ni queue (supprimer `queue`).
- [ ] **Step 6 : tout vert** : `npx vitest run lib/baston` → PASS ; `npx tsc --noEmit -p .` sans nouvelle erreur.
- [ ] **Step 7 : commit** `feat(baston): le Tigre devient Charlie Kirk (id kirk)`.

### Task 2 : préparer les cinq modèles

**Files :**
- Create : `scripts/baston/preparer_modeles.sh`, `public/baston/{kirk,elsa,mijote,trefle,durif}.glb`, `public/baston/CREDITS.txt`
- Test : `lib/baston/modeles-livraison.test.ts`

**Interfaces :**
- Produces : fichiers servis à `/baston/<id>.glb`, squelette Quaternius (`Hips`, `Abdomen`, `Torso`, `Neck`, `Head`, `UpperArm.L/R`, `LowerArm.L/R`, `Fist.L/R`, `UpperLeg.L/R`, `LowerLeg.L/R`, `Foot.L/R`), matériaux nommés comme dans le pack (`Skin`, `Hair`, `Hat`…).

- [ ] **Step 1 : test de livraison** : pour chaque id, le fichier existe, pèse ≤ 400 000 octets, son chunk JSON (lu à la main : en-tête glb 12 octets, longueur du chunk 0) contient un `skin` dont les joints incluent tous les os listés ci-dessus, aucune `animations` (ou tableau vide), et les matériaux attendus : `Skin` partout, `Hat` pour `durif` et `mijote`.
- [ ] **Step 2 : lancer, il échoue** (fichiers absents).
- [ ] **Step 3 : script** `preparer_modeles.sh [zip]` (défaut : le zip des contraintes) : décompresse dans un dossier temporaire, pour chaque couple id/modèle `npx -y @gltf-transform/cli@4.1.1` : `copy` .gltf → .glb, suppression des animations (`prune` après avoir retiré les animations, ex. commande `dedup`/`prune` ou petit script `node` qui vide `animations` du JSON avant conversion), `weld`, `meshopt`. En-tête de commentaire : source, licence CC0, usage. Écrit `CREDITS.txt` : « Ultimate Animated Character Pack, Quaternius (quaternius.com), CC0 1.0 », modèle par perso.
- [ ] **Step 4 : lancer le script puis le test** → PASS.
- [ ] **Step 5 : commit** `feat(baston): modèles Quaternius des persos (CC0)`.

### Task 3 : peaux du pack dans le rendu

**Files :**
- Create : `lib/baston/peaux.ts` (PUR : données de peau, aucun import de three), `lib/baston/modeles.ts` (chargeur three à cache), `lib/baston/peaux.test.ts`
- Modify : `lib/baston/rendu-persos.ts` (`PEAUX` déplacé vers `peaux.ts`, `Peau` étendue, chargeur générique), `lib/baston/rendu.ts` (éclairage)

**Interfaces :**
- Consumes : `/baston/<id>.glb` (Tâche 2), `IdPerso` (Tâche 1).
- Produces :
  - `peaux.ts` : `interface DefPeau { url; bassin; tete; chaines: Chaine[]; etire?; debout?; pieds?: { D: string; G: string }; couleurs?: Record<string, number>; caches?: string[]; eclaire?: boolean }`, `PEAUX: Partial<Record<IdPerso, DefPeau>>` (macron inchangé, plus kirk, elsa, mijote, trefle, durif ; plus de tigre).
  - `modeles.ts` : `chargerModeleBaston(url: string): Promise<THREE.Object3D>` (une promesse par url, GLTFLoader + `MeshoptDecoder` de `three/examples/jsm/libs/meshopt_decoder.module.js`, rejet propagé sans exception non attrapée).

- [ ] **Step 1 : tests purs** dans `peaux.test.ts` : pour chaque perso du pack, chaque `os`/`enfant` des `chaines`, `bassin`, `tete`, `pieds.D/G` existe dans les joints du vrai `.glb` (même lecture du chunk JSON qu'en Tâche 2) ; chaque clé de `couleurs` et de `caches` est un nom de matériau du fichier ; `PEAUX.tigre` n'existe pas ; `durif.caches` contient `"Hat"`.
- [ ] **Step 2 : lancer, échec.**
- [ ] **Step 3 : `peaux.ts`**. Chaînes du pack (R = côté D, z = 1 ; L = côté G, z = −1) : `Abdomen→Torso` (bassin→torse), `Neck→Head` (cou→tete), `UpperArm.R→LowerArm.R` (epauleD→coudeD), `LowerArm.R→Fist.R` (coudeD→mainD), idem gauche, `UpperLeg.R→LowerLeg.R` (hancheD→genouD), `LowerLeg.R→Foot.R` (genouD→piedD), idem gauche ; `bassin: "Hips"`, `tete: "Head"`, `pieds: { D: "Foot.R", G: "Foot.L" }`, `eclaire: true`. Couleurs (valeurs de départ, ajustables aux captures) : peau `Skin` 0xe0ac8a pour tous ; kirk `Black` 0x1f2c4d (costume marine), `Shirt` 0xf2f2f2, `Details` 0xc0202a (cravate), `Hair` 0x3a2a1e ; elsa `Clothes` 0xffb35c, `Hair` 0xd9b56a ; mijote `Clothes` 0xf4f1ea, `Band` 0x7a3b1d ; trefle `Clothes` 0xf4f1ea, `Band` 0x2f9e4f, `Hair` 0x4a3a2e ; durif `Clothes` 0xf6f6f2, `Belt` 0xd9c27a, `Hair` 0xf2f2f2, `caches: ["Hat"]`. Vérifier les noms réels des matériaux de `Suit_Male` (`Black`, `Shirt`, `Details`…) et corriger la table si besoin.
- [ ] **Step 4 : `Peau` étendue** (`rendu-persos.ts`) :
  - chargement : `def.url` commence par `/baston/` → `chargerModeleBaston`, sinon chemins actuels (macron) ;
  - après clonage, `sk.skeleton.pose()` sur chaque `SkinnedMesh` AVANT de mémoriser `repos` (les nœuds du pack sont dans une pose d'animation, pas au repos) ;
  - matériaux : nom d'origine dans `couleurs` → cette couleur, sinon couleur d'origine ; teinte du port mêlée à 0,22 comme aujourd'hui ; `caches` → `mesh.visible = false` (un `SkinnedMesh` par matériau dans le clone) ; `eclaire` → `MeshStandardMaterial({ color, flatShading: true, roughness: 1, metalness: 0 })`, sinon `MeshBasicMaterial` actuel ; `sansHalo` dans les deux cas ;
  - pieds (`def.pieds`) : les os `Foot.*` ne sont pas enfants de `LowerLeg.*` ; après l'IK d'une jambe, placer l'os du pied à la position monde de la cible `t` (convertie dans le repère de son parent), orientation de repos ; la longueur `l2` du tibia reste mesurée de `LowerLeg` au pied au repos.
  - `rendu.ts` : ajouter à la scène du jeu une `HemisphereLight(0xffffff, 0x445566, 2.2)` et une `DirectionalLight(0xffffff, 1.5)` en (2, 4, 3) × échelle du stage, libérées avec la scène (sans effet sur les matériaux Basic et Line existants).
- [ ] **Step 5 : test du chargeur** : `chargerModeleBaston("/baston/absent.glb")` avec un `fetch`/loader simulé en échec rejette, et un `Peau` construit dessus reste `pret === false` sans exception (si `Peau` n'est pas testable sans WebGL, tester seulement le rejet et le `catch` présent).
- [ ] **Step 6 : vert** : `npx vitest run lib/baston` → PASS, `ui-baston.test.ts` compris.
- [ ] **Step 7 : commit** `feat(baston): peaux du pack Quaternius posées sur le squelette du jeu`.

### Task 4 : captures et documentation

**Files :**
- Create : `scripts/baston/captures_persos.mjs`
- Modify : `CLAUDE.md` (puce « La Baston du Midi » : Kirk, modèles du pack, `public/baston/`, script), en-tête de `rendu-persos.ts`, spec (statut « validée »)

- [ ] **Step 1 : script** sur le modèle de `scripts/baston/e2e_baston.mjs` (port libre, `next dev`, page `/api`, « myrtille », panneau de la Baston, entraînement) : pour chaque perso, lancer un entraînement avec ce perso contre lui-même (deux couleurs), par `window.__baston` : garde, jab, saut, perso tourné à gauche ; captures écrites dans un dossier temporaire puis copiées dans `docs/medias/baston-persos/`.
- [ ] **Step 2 : lancer et regarder chaque capture** : modèle plein visible, pas de figure filaire par-dessus, pieds au sol, tête droite, pas en miroir à gauche, deux clones distincts, chapeau du Wizard absent. Corriger couleurs et décalages dans `peaux.ts` jusqu'à ce que ce soit bon.
- [ ] **Step 3 : doc** (CLAUDE.md, en-têtes) puis `npx vitest run lib/baston` → PASS.
- [ ] **Step 4 : commit** `docs(baston): captures des persos et documentation`.
