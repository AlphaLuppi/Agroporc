# La Baston du Midi : modèles 3D des persos

Statut : validée et livrée (2026-11-15). Écart : le chef du Trèfle n'a pas de toque (cheveux et liseré vert), les accessoires filaires disparaissent sous un modèle plein. Prime sur la partie rendu de `2026-11-13-baston-du-midi-design.md` là où elles divergent.

## Pourquoi

Quatre persos sur six (Elsa, chef de La Mijote, chef du Trèfle, Sylvain Durif) ne sont que des figures filaires, et ça ne plaît pas. Le Tigre est remplacé par Charlie Kirk (id interne compris), dans le même style que les autres.

## Objectifs

- Cinq persos en modèles low poly du pack CC0 « Ultimate Animated Character Pack » de Quaternius (nov. 2019, glTF, squelette commun de 23 os, couleurs unies par matériau, aucune texture).
- Macron garde son modèle Sketchfab actuel.
- Le Tigre devient Charlie Kirk : caricature neutre (aucune allusion à sa mort), même jeu de coups (base Falco), mêmes frame data.

## Non-objectifs

- Aucun changement du moteur, des frame data, du réseau ni du protocole (`VERSION_BASTON` reste 1).
- Les animations du pack ne sont pas utilisées : la pose vient toujours de `anim.ts`.
- Le Tigre 3D du reste du site (thème Tigre, arène, zombies) et le Macron de l'easter egg ne changent pas.

## Choix des modèles

| Perso (id interne) | Modèle du pack | Retouches |
|---|---|---|
| `kirk` (ex `tigre`) | `Suit_Male` | cheveux bruns foncés courts, costume bleu marine, chemise blanche, cravate rouge ; plus d'oreilles ni de queue |
| `elsa` | `Chef_Female` | tenue teintée ambre, louche et tablier à ressort gardés |
| `mijote` | `Chef_Hat` | toque et moustache du modèle, plus massif, cocotte gardée |
| `trefle` | `Chef_Male` | toque et couteau gardés, liseré vert |
| `durif` | `Wizard` | chapeau masqué, robe, cheveux et barbe blancs, halo gardé |

Peau : le pack la livre noire (`Skin`, à remplacer) ; chaque perso reçoit une teinte de peau. Les couleurs se règlent par nom de matériau, comme pour la teinte joueur actuelle.

## Approches considérées

1. Pack Quaternius (retenu) : gratuit, CC0, cohérent entre les persos, léger.
2. Corps du Macron pour tous : rien à télécharger, mais clones identiques.
3. Modèles Sketchfab réalistes un par un : fidèle mais long, licences à suivre, pas de Durif garanti.

## Conception

- `scripts/baston/preparer_modeles.sh` (à la main, hors ligne) : convertit les cinq `.gltf` du pack en `.glb`, retire les animations, allège (`gltf-transform`, comme `scripts/tigre/optimiser_glb.sh`) → `public/baston/<id>.glb`, crédits CC0 dans `public/baston/CREDITS.txt`.
- `rendu-persos.ts` : nouvelle définition de peau « humanoïde du pack » (table os Quaternius → joints de `anim.ts` : `Hips`, `Torso`, `Neck`, `Head`, `UpperArm/LowerArm/Fist`, `UpperLeg/LowerLeg/Foot` .L/.R), posée par le même mécanisme que la peau de Macron (visée des os, IK des membres, échelle sur la hauteur). Recoloration par matériau à la création du clone, matériaux masqués (chapeau du Wizard). La figure filaire reste en secours tant que le GLB n'est pas chargé ou s'il échoue.
- Le Tigre perd sa peau GLB tigre et ses accessoires oreilles / queue ; `etire` retiré pour ce perso.
- Charlie Kirk : l'id interne `tigre` devient `kirk` partout (`IdPerso`, `ID_PERSOS`, `PERSOS`, `persos/tigre.ts` → `persos/kirk.ts` et `TIGRE` → `KIRK`, `fiches.ts`, `lobby.ts`, `anim.ts` (`STYLES`), `effets-modele.ts`, `jeu.ts`, `rendu-persos.ts`, `serialisation.ts`, `speciaux/`, scripts `generer_persos.py` et `habillage_persos.py`, tests). Nom affiché, sous-titre et réplique de victoire réécrits. Un réglage mémorisé qui contient encore `tigre` retombe sur le perso par défaut (normalisation existante, à vérifier). `VERSION_BASTON` reste 1 : la branche n'est pas encore déployée, serveur et client partent ensemble.
- Chargement à la demande (`import()` + cache partagé comme les autres GLB) : premier chargement du site inchangé (`ui-baston.test.ts`).

## Tests

- Test de livraison : chaque `public/baston/*.glb` existe, poids ≤ 400 Ko, squelette contient les os attendus.
- Test pur de la table os → joints sur les vrais fichiers.
- Captures des six persos en jeu (pose de garde, coup, saut) par un script headless, vérifiées à l'œil.

## Laissé au constructeur

- Teintes exactes, échelle par perso (le chef de La Mijote plus massif), décalages des accessoires gardés.
