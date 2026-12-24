/**
 * Bonnet de Noël du coureur « macron » (saison « noel », tous thèmes) : la forme du bonnet de
 * lib/bonnet-noel.ts ajustée à sa tête, cheveux compris, et sa matrice d'attache.
 */
import * as THREE from "three";
import { creerBonnet, type BonnetNoel, type FormeBonnet } from "../bonnet-noel";
import type { Squelette } from "./squelette";

export const BONNET_MACRON: FormeBonnet = {
  // Autour des cheveux, juste au-dessus des oreilles.
  tour: { z: 0.011, rx: 0.088, rz: 0.1 },
  // À la racine des cheveux devant, plus bas sur la nuque.
  hauteur: (_x, z) => 1.727 + 0.2 * z,
  rayonCorps: 0.098,
  // Monte de la tête et retombe droit derrière : même silhouette qu'il coure à gauche ou à droite.
  epine: [
    [0, 1.735, 0.01], [0, 1.795, 0.002], [0.002, 1.848, -0.022], [0.006, 1.882, -0.064],
    [0.012, 1.882, -0.115], [0.018, 1.853, -0.157], [0.022, 1.807, -0.18],
  ],
  crane: { c: [0, 1.71, 0], r: 0.105 },
  // Même souplesse que sur le tigre, à taille humaine.
  pesanteur: 7,
  ventMax: 9,
  // Rendu avec tone mapping ACES : teintes plus franches que sur le tigre.
  rouge: new THREE.Color().setRGB(0.55, 0.01, 0.014),
  fourrure: new THREE.Color().setRGB(0.82, 0.81, 0.78),
  ombre: false,
};

/** Matrice locale (repère de l'os `tete`) d'un objet décrit dans le repère du modèle au repos. */
export function matriceBonnet(sq: Squelette): THREE.Matrix4 {
  const k = sq.i.tete;
  return new THREE.Matrix4().compose(sq.pM[k], sq.qM[k], new THREE.Vector3(1, 1, 1)).invert();
}

export const creerBonnetNoel = (sq: Squelette): BonnetNoel => creerBonnet(BONNET_MACRON, matriceBonnet(sq));
