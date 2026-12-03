/**
 * Panneaux publicitaires du stade de Rocket Muche (PUR) : quatre panneaux LED plaqués sur les murs latéraux, à mi-hauteur, face au
 * terrain. Repère local du stade (x : largeur, z : longueur). Décor seul : la physique (champ de distance du stade) ne les voit pas.
 */
import { ANNONCES, INDEX_DUEL, type PlacementPub } from "../agroparc3d/pubs";
import { STADE } from "./contrat";

const LARGEUR = 20;
const HAUTEUR = 10;
const BAS = 6;
const Z = 16;
/** décollement du mur, contre le scintillement de profondeur */
const DECOLLEMENT = 0.06;

const annonce = (cle: string) => ANNONCES.findIndex((a) => a.cle === cle);

export function placementsStade(): PlacementPub[] {
  const W = STADE.demiLargeur - DECOLLEMENT;
  const pose = (idx: number, cote: 1 | -1, z: number): PlacementPub => ({
    annonce: idx, batiment: -1, x: cote * W, z, y: BAS, angle: cote > 0 ? -Math.PI / 2 : Math.PI / 2, largeur: LARGEUR, hauteur: HAUTEUR,
  });
  return [
    pose(INDEX_DUEL, 1, -Z),
    pose(annonce("truck_muche"), 1, Z),
    pose(annonce("bistrot_trefle"), -1, Z),
    pose(annonce("dubble"), -1, -Z),
  ];
}
