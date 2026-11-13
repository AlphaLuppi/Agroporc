# Frame data : sources et chiffres estimés

Les tables `lib/baston/persos/<id>.ts` sont GÉNÉRÉES par `scripts/baston/generer_persos.py` (+ `completer_persos.py`, `habillage_persos.py`).
Un chiffre introuvable dans les sources est marqué dans le champ `estime` du coup ou en tête du fichier, et listé ici.

## Sources par perso

| Perso | Base P+ | Attributs | Coups | Projectiles, compléments |
|---|---|---|---|---|
| Le Tigre | Falco | tableur P+ 3.2 de la communauté (Google Sheets `1cp8_dGoGHP5SqbFjqqdygDX2QMW8lNNDeYRbSiLG4xE`) | rukaidata.com, P+/Falco | dragdown.wiki/wiki/PPlus/Falco/Data |
| Elsa | Link | idem | rukaidata.com, P+/Link | dragdown.wiki/wiki/PPlus/Link/Data |
| Le chef de La Mijote | Ganondorf | idem | rukaidata.com, P+/Ganondorf | dragdown.wiki/wiki/PPlus/Ganondorf/Data |
| Sylvain Durif | Peach | idem | rukaidata.com, P+/Peach | dragdown.wiki/wiki/PPlus/Peach/Data |
| Le chef du Bistrot Trèfle | Marth | idem | rukaidata.com, P+/Marth | dragdown.wiki/wiki/PPlus/Marth/Data |
| Macron | Captain Falcon | idem | rukaidata.com, P+/Captain_Falcon | dragdown.wiki/wiki/PPlus/Captain_Falcon/Data |

Aucun chiffre ne vient de la mémoire seule : les estimés ci-dessous sont des valeurs absentes des fiches publiques, choisies à la main.

## Estimés communs aux six persos

- **ECB** (`hauteurEcb`, `largeurEcb`) et **hurtboxes** : tailles déduites d'une hauteur de perso estimée (Tigre 13 u, Elsa 15, Mijote 17, Durif 15, Trèfle 15, Macron 15,5) ; aucune fiche publique lisible ne les donne.
- **Positions des hitboxes** : placées à la main (spec § 4.1), décalage le long du membre lu dans les scripts de rukaidata, bornées à 1,5 H au-dessus du pied et 1,8 H devant.
- **Roulade** (intangible 4 à 19, 32 frames) : valeur commune, non vérifiée par perso.
- **Invincibilité au rebord** : pas d'invincibilité à une reprise sans avoir touché le sol ni été touché (règle de P+ à confirmer, tâche 7).
- **Rebord** (`lib/baston/rebord.ts`, `REBORD`) : invincibilité 30 frames à la première prise ; prise (CliffCatch) lue sur rukaidata (21 frames, 7 pour Elsa) ; délai de 30 frames avant de reprendre un rebord lâché ; portée de saisie (demi-largeur + 6 u) ; position suspendue ; distances du relevé (4 u) et de la roulade (32 u) ; trajectoires des options (interpolées, sans animation de la base). Frames des options lues dans le tableur P+ 3.2 (« Ledge Options ») ; à partir de 100 % l'attaque du rebord garde les hitboxes de la version rapide. L'invincibilité du rebord s'arrête à l'atterrissage (ledge dash sans intangibilité résiduelle, choix du plan).

## Par perso

- **Le Tigre** : `jabRapide` (tailles des hitboxes reprises d'un coup voisin) ; `bthrow`, `uthrow` (frame de départ du lancer approchée : vitesse d'animation modifiée dans le script) ; `sideB` / `sideBAir` (rayon 5 u et position de la hitbox du bond ; dégâts et angles de Dragdown, frames = sous-action de déplacement) ; **rugissement** : vitesse 5 u/frame, durée 60 frames, âges des paliers 3 / 2 / 1 % (1 à 8, 9 à 24, 25 à 60), rayon 1,5 u.
- **Elsa** : `prise` (portée du grappin : fiche vide pour Link) ; `jabRapide`, `uthrow`, `dthrow` ; **frite** : vitesse 2 à 6 u/frame selon la charge, gravité 0,03, durée 90, rayon ; **burger** : vitesse 3,2, durée 120, âges des deux paliers, rayon ; **cocotte-minute** : mèche 180 frames, rayon d'explosion 6 u, gravité.
- **Le chef de La Mijote** : `fthrow`, `bthrow`, `uthrow` (frame de départ du lancer).
- **Sylvain Durif** : `vitesseDoubleSaut` (double saut particulier de la base, fiche à 0) ; `fthrow`, `uthrow` ; `fsmash` (frames d'activité : 4 frames après la charge, tailles des trois ustensiles) ; `sideB` / `sideBAir` (25 frames actives pendant le saut, rayon) ; `neutralB` (fenêtre de contre = intangibilité 10 à 14 de la fiche) ; **spore** : vitesse, durée, rayon ; **carotte** : vitesse de lancer, gravité, rayon, **poids des tirages** (souriante 70, endormie 15, louche 10, cousue 2, cristal 2, pierre de lune 1 : proportions approchées de la base).
- **Le chef du Bistrot Trèfle** : `fthrow`, `bthrow` ; `downB` / `downBAir` (fenêtre de parade 5 à 29).
- **Macron** : `jabRapide`, `bthrow`, `uthrow`.
