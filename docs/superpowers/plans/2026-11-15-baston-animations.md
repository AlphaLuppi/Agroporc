# Animations des coups de La Baston du Midi : plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** que chaque coup de chaque perso se reconnaisse à son geste (taille, coup par-dessus la tête, estoc, uppercut, fouetté, toupie, piqué…), par des familles de gestes calées sur les frames et les hitboxes, puis des retouches par coup ; un atelier de développement pour les voir et les capturer ; une vraie arme 3D dans la main des persos armés.

**Architecture :** nouveau dossier PUR `lib/baston/anim-coups/` (format des poses clés, évaluation par canal, familles, classement, retouches). `ciblesCoup` d'`anim.ts` délègue à `evaluerCoup` pour les coups classés, l'ancien chemin reste le repli. Le bout qui frappe est **accroché** aux hitboxes actives à chaque frame active (projection sur le disque le plus proche), ce qui tient le test de contact quelle que soit la famille. Atelier = page de développement `/dev/baston-atelier` (404 en production) qui rend un perso figé à une frame avec `creerRendu`. Armes : modèles construits dans le code (three), posés sur `Pose.arme`.

**Tech Stack :** TypeScript, three, Next.js 15 (page client), vitest, Playwright (captures).

**Spec :** `docs/superpowers/specs/2026-11-15-baston-animations-design.md`

## Global Constraints

- `anim.ts` et tout `lib/baston/anim-coups/` restent PURS (ni three, ni DOM, ni horloge), déterministes, une pose par frame logique ; contrats de `interpolerPose` et `creerAnimateur` inchangés (fondu `FONDU`).
- Aucun changement du moteur, des frame data, des hitboxes, du réseau ni du protocole (`VERSION_BASTON` reste 1).
- Poses écrites dans le code, aucune animation importée ni copiée (ni Nintendo, ni Mixamo, ni pack).
- Coups chargés : pose de charge tenue pendant `e.charge` (la frame `c.charge` est tenue par le moteur).
- `npx vitest run lib/baston` vert à la fin de chaque tâche.
- Premier chargement inchangé : rien de l'atelier ni des modèles d'armes n'est importé statiquement par `Agroparc3D.tsx` (garde `ui-baston.test.ts`).
- Textes et noms en français ; pas de « — » dans les textes visibles.
- Ordre imposé : familles + atelier, puis Elsa complète et **arrêt pour validation des planches par le joueur**, puis les cinq autres.

## Review Focus

1. Coup aérien joué au sol (`releveAttaque`, `rebordAttaque`) ou coup au sol joué en l'air : la famille ne doit pas planter un pied sous le sol ni faire flotter le perso ; test « pieds au-dessus du sol quand `auSol` ».
2. Coup enchaîné d'un spécial (`e.coup = "sideB:S2Hi"`, `"x:riposte"`) : `classe` doit retomber sur la classe du coup de base ou sur le repli, jamais lever ; test dans la tâche 2.
3. Charge tenue longtemps (`e.charge` = 60+, `fa` figé) : pose stable (aucune dérive frame à frame) ; test dans la tâche 2.
4. Perso tourné à gauche (`dir = -1`) : les poses sont dans le repère du perso, rien ne doit dépendre de `dir` ; test de symétrie dans la tâche 2.
5. Hitbox hors de portée du membre (hitbox « corps » à 18 u de Mijote) : l'accroche et l'allonge du bassin doivent tenir le contact sans membre étiré au-delà de l'IK ; couvert par le test « contact à chaque frame active ».

---

### Task 1 : format des poses clés et évaluation

**Files :**
- Create : `lib/baston/anim-coups/types.ts`, `lib/baston/anim-coups/evaluer.ts`
- Test : `lib/baston/anim-coups/evaluer.test.ts`

**Interfaces :**
- Produces (types.ts) :
  - `type Instant = number | { de: "debut" | "fin" | "total" | "charge"; d?: number }` (`debut` = première frame active, `fin` = dernière, `charge` = `c.charge ?? debut`).
  - `type Interp = "lisse" | "lineaire" | "sortie" | "entree" | "rebond" | "palier"` (s'applique au segment qui ARRIVE sur la pose).
  - `type Canal = "bassin" | "buste" | "tete" | "vrille" | "bout" | "angleArme" | "mainD" | "mainG" | "piedD" | "piedG" | "etire" | "rot"`.
  - `interface PoseCle { nom?: string; t: Instant; interp?: Interp; bassin?: P2; buste?: number; tete?: number; vrille?: number; bout?: P2; angleArme?: number; mainD?: P2; mainG?: P2; piedD?: P2; piedG?: P2; etire?: number; rot?: number; trainee?: boolean }`. Positions en **fractions de H** (H = `hauteurEcb × 1,15`) dans le repère du perso ; angles en radians.
  - `type Membre = "mainD" | "mainG" | "piedD" | "piedG"`.
  - `interface ContexteCoup { id: IdPerso; coup: Coup; nom: string; H: number; auSol: boolean; arme: number /* longueur d'arme en fraction de H, 0 sans arme */; debut: number; fin: number; total: number }`.
  - `interface Famille { nom: string; membre?: (cx: ContexteCoup) => Membre; poses(cx: ContexteCoup, p: Record<string, number>): PoseCle[] }`.
  - `interface Classe { famille: string; p?: Record<string, number>; membre?: Membre }`.
  - `interface Retouche { remplacer?: Record<string, Partial<PoseCle>>; ajouter?: PoseCle[]; decaler?: Record<string, number>; retirer?: string[] }`.
- Produces (evaluer.ts) :
  - `instantDe(t: Instant, cx: ContexteCoup): number`
  - `fusionner(poses: PoseCle[], r: Retouche | undefined): PoseCle[]` (remplacer / décaler par `nom`, retirer, ajouter, tri par instant résolu stable).
  - `valeurCanal(poses: PoseCle[], canal: Canal, f: number, cx: ContexteCoup, repos: number | P2): number | P2 | undefined` : avant la première pose qui définit le canal, interpolation depuis `repos` (pose implicite à f = 0) ; après la dernière, retour à `repos` sur `[dernière, total]` en `lisse` ; `undefined` si aucune pose ne définit le canal.
  - `accrocher(bout: P2, actives: Hitbox[], marge: number): P2` : si `bout` est hors de toutes les hitboxes actives, le ramène sur le disque le plus proche, à `rayon − marge` de son centre (`marge` = 0,3 u) ; sinon inchangé.
  - `trainee(poses, f, cx): boolean` : vraie entre une pose `trainee: true` et la suivante.

- [ ] **Step 1 : tests** dans `evaluer.test.ts` :
  - `instantDe({de:"debut", d:-2})` sur un coup dont la première hitbox commence à 9 vaut 7 ; `{de:"total"}` vaut `total` ; `{de:"charge"}` sans charge vaut `debut`.
  - `valeurCanal` : deux poses `buste` 0 à f 4 et 1 à f 8 en `lineaire` → 0,5 à f 6 ; `palier` → 0 à f 7 et 1 à f 8 ; avant f 4 interpole depuis `repos` ; après f 8 revient vers `repos` et vaut `repos` à `total`.
  - `rebond` dépasse 1 puis revient (valeur max entre 1,02 et 1,2 sur le segment).
  - `fusionner` : `remplacer: {frappe: {bout:{x:0.5,y:0.5}}}` remplace le seul canal `bout` de la pose nommée `frappe` ; `decaler: {frappe: 2}` la décale de 2 frames ; `retirer: ["suite"]` la supprime ; `ajouter` insère à son instant.
  - `accrocher` : point à 10 u d'un disque de rayon 4 → à 3,7 u du centre ; point déjà dedans → inchangé ; deux disques → le plus proche.
- [ ] **Step 2 :** `npx vitest run lib/baston/anim-coups` → échoue (modules absents).
- [ ] **Step 3 :** écrire `types.ts` et `evaluer.ts` (P2 importé en `import type` d'`../anim`).
- [ ] **Step 4 :** `npx vitest run lib/baston` → vert.
- [ ] **Step 5 :** commit `feat(baston): poses clés des coups et leur évaluation (anim-coups)`.

### Task 2 : familles de gestes, classement, branchement dans anim.ts

**Files :**
- Create : `lib/baston/anim-coups/familles.ts`, `lib/baston/anim-coups/classement.ts`, `lib/baston/anim-coups/retouches/index.ts`, `lib/baston/anim-coups/coups.ts` (`evaluerCoup`)
- Modify : `lib/baston/anim.ts` (export `type Cibles`, `ciblesCoup` délègue, `sansHitbox` délègue pour les coups classés, extraction de l'allonge du bassin en `atteindre`)
- Test : `lib/baston/anim-coups/familles.test.ts`, `lib/baston/rendu-pur.test.ts` (étendu)

**Interfaces :**
- Consumes : tâche 1.
- Produces :
  - `FAMILLES: Record<string, Famille>` avec exactement ces clés : `taille` (horizontale, arc de derrière l'épaule vers l'avant), `parDessus` (de haut en bas), `estoc` (pique droit devant, armement en retrait), `uppercut` (de bas en haut, devant puis au-dessus), `balayageBas` (accroupi, ras du sol), `fouette` (coup de pied armé genou haut puis détendu), `piedSorti` (nair : jambe sortie tenue), `piedArriere` (ruade, buste penché en avant), `pique` (dair : tout le corps vers le bas, arme ou pieds sous soi), `pietinement` (pieds sous soi, alternés), `toupie` (plusieurs frappes devant / derrière, vrille qui tourne), `devantDerriere` (dsmash : devant puis derrière, deux temps), `serie` (jabRapide et usmash à plusieurs frappes : va-et-vient à chaque groupe de hitboxes), `tir` (projectile : visée, départ à `apparitions[0]`, recul), `prise` (grab, pummel, lancers : bras devant, lancer orienté selon `fthrow|bthrow|uthrow|dthrow` et `lancer.frame`), `garde` (réflecteur, contre, bombe sortie : pose de garde active tenue).
  - Paramètres communs lus par toutes les familles dans `p` : `armement` (amplitude de la préparation, 1 par défaut), `fente` (avancée du bassin, 1 par défaut), `accomp` (amplitude de la suite, 1 par défaut).
  - `CLASSEMENT: Partial<Record<IdPerso, Partial<Record<string, Classe>>>>` (clé = id du coup de base).
  - `REPLIS: Partial<Record<IdPerso, string[]>>` : coups explicitement laissés à l'ancienne animation.
  - `RETOUCHES: Partial<Record<IdPerso, Partial<Record<string, Retouche>>>>` (vide à cette tâche).
  - `classe(perso: IdPerso, coup: string): Classe | null` : lit `coupBase(coup)`, `null` si non classé.
  - `evaluerCoup(e: EtatPerso, base: Cibles, H: number): Cibles | null` dans `coups.ts` : `null` si non classé ; sinon poses de la famille fusionnées avec la retouche, canaux évalués à `e.fa`, `bout` accroché aux hitboxes actives, main sur le manche à `arme × H` de la pointe le long de `angleArme` (défaut : direction épaule → bout), bassin allongé par `atteindre`, `traine` posée pendant la frappe, charge : armement multiplié par `1 + min(1, e.charge / 60) × 0,3` et tremblement de 0,008 H.
  - `atteindre(out: Cibles, vise: P2, main: boolean, auSol: boolean, H: number, poidsFrappe: number): void` dans `anim.ts`, exporté (corps actuel des lignes 549-561).

- [ ] **Step 1 : tests** :
  - `familles.test.ts` : pour chaque famille, sur un coup synthétique (hitbox devant à 0,8 H de haut, début 8, fin 11, total 30), poses triées, instants dans `[0, total]`, au moins une pose à `debut` qui définit `bout`. `taille` : le bout à `debut − 3` est derrière l'épaule (x < 0,1 H) ; `parDessus` : bout à `debut − 2` au-dessus de la tête (y > 1 H) ; `uppercut` : y du bout croît de `debut − 2` à `fin` ; `balayageBas` : bassin.y ≤ 0,3 H à `debut` ; `pique` : bout.y < bassin.y à `debut`.
  - `rendu-pur.test.ts`, nouveau test « contact à chaque frame active » : pour tout coup CLASSÉ, à chaque frame f où une hitbox est active, `p.frappe` existe et `min(dist(b, h) − h.rayon) < 1.5` sur les hitboxes actives. Le test existant (première frame) reste tel quel pour tous les coups.
  - Nouveau test « pieds au sol » : pour tout coup classé joué au sol, `p.j.piedD.y` et `piedG.y` ≥ −0,01 à chaque frame.
  - Nouveau test « continuité » : dans un même coup, hors frames où `fa` saute, `distancePoses` entre deux frames < 0,5 H.
  - Nouveau test « classement » : tout coup de tout perso est classé ou dans `REPLIS[perso]` ; le message liste les manquants.
  - Review Focus 2 : `classe("elsa", "sideB:S2Hi")` = `classe("elsa", "sideB")` et `evaluerCoup` sur `"x:riposte"` inconnu ne lève pas.
  - Review Focus 3 : fsmash d'Elsa, `fa = c.charge`, `e.charge` de 10 à 70 : `distancePoses` entre charges successives < 0,02 H (tremblement seulement).
  - Review Focus 4 : même coup, `dir = 1` et `dir = -1` → poses identiques.
- [ ] **Step 2 :** lancer, constater l'échec.
- [ ] **Step 3 :** écrire les familles, `coups.ts`, brancher `anim.ts` ; classer à cette tâche les coups d'Elsa seulement, tous les autres persos entiers dans `REPLIS`. Classement d'Elsa : jab1 `taille`, jab2 `taille` (`p.armement` 0,6, revers), jab3 `estoc`, jabRapide `serie`, ftilt `estoc`, utilt `uppercut`, dtilt `balayageBas`, dash `estoc` (`fente` 1,5), fsmash `parDessus`, fsmash2 `uppercut`, usmash `serie`, dsmash `devantDerriere`, nair `piedSorti`, fair `parDessus`, bair `piedArriere`, uair `uppercut`, dair `pique`, grab / dashGrab / pummel / *throw `prise`, getupAttaque `devantDerriere`, ledgeAttaque `balayageBas`, neutralB / neutralBAir / sideB / sideBAir / downB / downBAir `tir`, upB / upBAir `toupie`, provocation dans `REPLIS.elsa`.
- [ ] **Step 4 :** `npx vitest run lib/baston` → vert.
- [ ] **Step 5 :** commit `feat(baston): familles de gestes des coups, Elsa classée`.

### Task 3 : atelier d'animation et planches de captures

**Files :**
- Create : `app/dev/baston-atelier/page.tsx` (serveur : `notFound()` en production, sinon rend le client), `app/dev/baston-atelier/AtelierBaston.tsx` (client), `lib/baston/atelier.ts` (PUR : `etatAtelier`, `framesCles`), `lib/baston/atelier.test.ts`, `scripts/baston/captures_coups.mjs`
- Modify : `lib/baston/rendu.ts` (option `creerRendu(canvas, m, reduit, opts?: { filaire?: number[] })`), `lib/baston/rendu-persos.ts` (`creerFigure(…, filaireSeul?: boolean)` : pas de peau)

**Interfaces :**
- Produces :
  - `etatAtelier(perso: IdPerso, coup: string, frame: number, opts?: { charge?: number; air?: boolean }): { monde: MondeBaston; poses: Map<number, Pose> }` : monde à deux persos identiques (port 0 avec peau à x = −14, port 1 filaire seul à x = +14), même coup, même frame ; poses obtenues en rejouant un animateur neuf de f = 0 à `frame` (les fondus restent ceux du jeu). `air` par défaut : vrai pour les aériens et les `*Air`.
  - `framesCles(c: Coup): number[]` : 6 frames au plus, triées, distinctes : 0, armement (`debut − framesDetente(debut) − 1` borné à 0), `debut − 1`, `debut`, milieu des frames actives, `fin + 3` borné à `total`. Coup sans hitbox : 0, `apparitions[0] ?? lancer.frame ?? total/3`, ses voisines, `total − 1`.
  - Crochet `window.__bastonAtelier` (hors production) : `charger(perso, coup, opts?)`, `frame(n)`, `etat(): { perso, coup, frame, total, debut, fin, famille: string | null, retouche: boolean }`, `coups(perso): string[]`, `planche(frames?: number[]): Promise<string>` (PNG en data URL : une vignette 480×300 par frame, deux par ligne, numéro de frame et nom du coup écrits dessus, composées dans un canvas 2D).
  - UI : sélecteurs perso / coup, curseur de frame, lecture lente (1, 1/4, 1/10), cases « hitboxes » (cochée par défaut) et « en l'air », nom de la famille et « retouché » affichés. Tokens `--ag-*`.
  - `captures_coups.mjs [perso] [coup…]` : `next dev` sur un port libre (ou `E2E_URL`), une planche par coup écrite dans un dossier temporaire puis copiée dans `docs/medias/baston-coups/<perso>/<coup>.png` (`E2E_OUT` pour changer).
- [ ] **Step 1 : tests** `atelier.test.ts` : `framesCles` du ftilt d'Elsa = `[0, 8?, 13, 14, 15|16, 20]` vérifié à partir de ses données (début 14, fin 17) ; au plus 6, triées, dans `[0, total]` ; `etatAtelier("elsa","ftilt",14)` : `poses.get(0)` égale `poses.get(1)` et hitboxes actives non vides. `ui-baston.test.ts` : `Agroparc3D.tsx` n'importe ni `atelier` ni la page.
- [ ] **Step 2 :** échec constaté.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** `npx vitest run lib/baston` vert ; `node scripts/baston/captures_coups.mjs elsa ftilt` produit `docs/medias/baston-coups/elsa/ftilt.png` (lu à l'œil).
- [ ] **Step 5 :** commit `feat(baston): atelier d'animation des coups et planches de captures`.

### Task 4 : vraies armes en main (louche, couteau, cocotte)

**Files :**
- Create : `lib/baston/armes-modeles.ts` (three), `lib/baston/armes-modeles.test.ts`
- Modify : `lib/baston/rendu-persos.ts` (bloc `if (p.arme)` : le trait filaire ne reste que sans peau ; le modèle d'arme est toujours posé)

**Interfaces :**
- Produces : `creerModeleArme(nom: "louche" | "couteau" | "cocotte"): THREE.Group` : géométries construites dans le code, poignée à l'origine, axe +x, longueur totale 1 (mise à l'échelle par `ArmeTenue.longueur`), `MeshStandardMaterial` `flatShading` (inox 0xc9d1d6 métal 0,8 rugosité 0,35 ; manches bois 0x7a4a2a ou noir 0x222222 ; fonte de la cocotte 0x2b2b2e, couvercle rouge 0xb3261e), hors halo par `sansHalo`. Louche : manche cylindrique fin + crochet, cuilleron en demi-sphère ouverte vers le haut au bout. Couteau de chef : manche à 3 rivets, mitre, lame plate triangulaire à dos droit (ShapeGeometry extrudée de 0,02). Cocotte : tenue par une anse latérale, corps cylindrique, couvercle et bouton ; `longueur` = de la main au bord opposé.
  - Posée dans `creerFigure` : position `(a.x, a.y, 0,09 H)`, rotation z = `a.angle`, échelle `a.longueur` ; teinte de flash comme la peau.
- [ ] **Step 1 : tests** : pour chaque arme, boîte englobante : `min.x` ∈ [−0,08 ; 0,02], `max.x` ∈ [0,97 ; 1,03] ; au moins un mesh ; matériaux à `flatShading`. `rendu-peau.test.ts` ou nouveau test : `creerFigure("elsa", …)` contient un groupe d'arme et le pose à l'angle de `p.arme`.
- [ ] **Step 2 :** échec constaté.
- [ ] **Step 3 :** implémenter.
- [ ] **Step 4 :** vert ; planche `captures_coups.mjs elsa fsmash` relue.
- [ ] **Step 5 :** commit `feat(baston): vraie louche, couteau et cocotte en main`.

### Task 5 : Elsa complète (retouches) puis validation

**Files :**
- Create : `lib/baston/anim-coups/retouches/elsa.ts`
- Modify : `lib/baston/anim-coups/retouches/index.ts`, `classement.ts` (provocation hors `REPLIS` si une famille convient, sinon y reste)

- [ ] **Step 1 :** planches de tous les coups d'Elsa (`node scripts/baston/captures_coups.mjs elsa`), relecture coup par coup.
- [ ] **Step 2 :** retouches (poses nommées des familles remplacées / ajoutées) là où le geste ne se lit pas. Repères visés : jab1 taille basse de la louche, jab2 revers, jab3 coup de louche droit ; fsmash par-dessus la tête à deux mains ; fsmash2 remontée qui finit louche en l'air ; usmash trois piques au-dessus ; dsmash devant puis derrière, accroupie ; nair jambe tendue sur le côté, l'autre repliée ; bair double ruade ; uair louche tendue au-dessus, corps tendu ; dair louche plantée sous soi, jambes repliées ; upB tourbillon louche tendue à l'horizontale ; neutralB arc tendu (frite) ; sideB lancer de côté ; downB sort la cocotte-minute de derrière le dos.
- [ ] **Step 3 :** `npx vitest run lib/baston` vert, planches régénérées dans `docs/medias/baston-coups/elsa/`.
- [ ] **Step 4 :** commit `feat(baston): coups d'Elsa retouchés` puis **arrêt : montrer les planches au joueur et attendre sa validation** ; ses retours sont traités ici avant la tâche 6.

### Task 6 : les cinq autres persos

**Files :**
- Create : `lib/baston/anim-coups/retouches/{kirk,mijote,durif,trefle,macron}.ts`
- Modify : `classement.ts` (vider `REPLIS` sauf exceptions justifiées en commentaire), `retouches/index.ts`

- [ ] **Step 1 :** pour chaque perso dans l'ordre Macron, Trèfle, Mijote, Kirk, Durif : classement de tous ses coups (lu sur ses hitboxes : os, positions, groupes), planches, retouches, `npx vitest run lib/baston` vert, commit `feat(baston): coups de <perso> classés et retouchés`.
- [ ] **Step 2 :** le test « classement » n'autorise plus que les replis listés (provocations au besoin).

### Task 7 : documentation

**Files :** `CLAUDE.md` (section « La Baston du Midi » : `anim-coups/`, atelier `/dev/baston-atelier`, `window.__bastonAtelier`, `captures_coups.mjs`, armes), spec (statut).

- [ ] **Step 1 :** rédiger ; `npx vitest run lib/baston` et `npx tsc --noEmit` verts.
- [ ] **Step 2 :** commit `docs(baston): animations des coups, atelier et armes`.
