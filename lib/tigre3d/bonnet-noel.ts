/**
 * Bonnet de Noël du tigre (saison « noel », lib/tigre3d/accessoire-saison.ts) : la forme du bonnet
 * de lib/bonnet-noel.ts ajustée à son crâne, ENTRE les oreilles, et sa matrice d'attache.
 */
import * as THREE from "three";
import { creerBonnet, type BonnetNoel, type FormeBonnet } from "../bonnet-noel";
import { squelette, type Squelette } from "./squelette";

/**
 * Hauteur du dessus du crâne (sans les oreilles), ajustée sur le maillage du GLB au repos : valable
 * sous le bonnet et juste autour (le test mesure l'écart).
 */
export function hauteurCrane(x: number, z: number): number {
  const d = (z - 0.29) * 10, x2 = x * x * 100;
  return 0.6687 + d * (0.0074 + d * (-0.0362 + d * (-0.0099 - 0.0053 * d)))
    + x2 * (-0.0186 - 0.0042 * d - 0.0424 * d * d - 0.0132 * x2);
}

export const BONNET_TIGRE: FormeBonnet = {
  // Devant les oreilles et contre leur bord intérieur.
  tour: { z: 0.288, rx: 0.088, rz: 0.1 },
  hauteur: hauteurCrane,
  rayonCorps: 0.092,
  // Monte du crâne, bascule en arrière et retombe à gauche du tigre.
  epine: [
    [0, 0.642, 0.286], [0, 0.7, 0.277], [0.008, 0.754, 0.256], [0.031, 0.793, 0.224],
    [0.069, 0.804, 0.189], [0.107, 0.784, 0.164], [0.13, 0.742, 0.152],
  ],
  crane: { c: [0, 0.53, 0.27], r: 0.135 },
  // Un peu forcée (un tigre fait ≈ 3,4 fois la taille de son modèle) : la pointe est légère mais doit se lire.
  pesanteur: 22,
  ventMax: 24,
  // La scène du tigre éclaire fort (≈ 1,8 × la teinte en plein soleil, 0,8 à l'ombre) : teintes
  // modérées, pour garder un vrai modelé au lieu d'un aplat saturé.
  rouge: new THREE.Color().setRGB(0.36, 0.008, 0.012),
  fourrure: new THREE.Color().setRGB(0.68, 0.665, 0.635),
  // Le tigre n'est pas éclairé.
  ombre: true,
};

/** Matrice locale (repère de l'os `tete`) d'un objet décrit dans le repère du modèle au repos. */
export function matriceBonnet(sq: Squelette): THREE.Matrix4 {
  const k = sq.i.tete, s = sq.racine.s;
  return new THREE.Matrix4().compose(sq.pModele[k], sq.qModele[k], new THREE.Vector3(s, s, s)).invert();
}

export const creerBonnetNoel = (): BonnetNoel => creerBonnet(BONNET_TIGRE, matriceBonnet(squelette()));
