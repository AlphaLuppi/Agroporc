/**
 * Les trois stages de La Baston du Midi : tracés ORIGINAUX dans la plage des stages légaux de P+ (longueur de la plateforme principale,
 * hauteurs des plateformes, blast zones). Aucun tracé de Nintendo recopié. Unités de Melee, y vers le haut, sol principal à y = 0.
 */
import type { Vec2 } from "./contrat";

export type IdStage = "toit" | "parking" | "truck";
export const ID_STAGES: readonly IdStage[] = ["toit", "parking", "truck"];

/** Sol horizontal : de x1 à x2 à la hauteur y. Traversable = plateforme flottante (on passe à travers en montant, stick bas pour descendre). */
export interface Sol { x1: number; x2: number; y: number; traversable: boolean; /** épaisseur pleine sous le sol (0 si traversable) */ epaisseur: number }
/** Rebord saisissable : position du coin et côté (−1 bord gauche, +1 bord droit). */
export interface Rebord { x: number; y: number; cote: -1 | 1 }
export interface Blast { g: number; d: number; h: number; b: number }

export interface Stage {
  id: IdStage;
  nom: string;
  sols: Sol[];
  rebords: Rebord[];
  blast: Blast;
  /** 6 points d'apparition (ordre : ports 1 et 2 face à face, puis les suivants) */
  apparitions: Vec2[];
  /** 6 positions des plateformes de respawn, au-dessus de la scène */
  respawns: Vec2[];
}

function principal(demi: number, epaisseur: number): Sol {
  return { x1: -demi, x2: demi, y: 0, traversable: false, epaisseur };
}
const plate = (x1: number, x2: number, y: number): Sol => ({ x1, x2, y, traversable: true, epaisseur: 0 });
const rebords = (demi: number): Rebord[] => [{ x: -demi, y: 0, cote: -1 }, { x: demi, y: 0, cote: 1 }];
const points = (xs: number[], y: number): Vec2[] => xs.map((x) => ({ x, y }));

export const STAGES: Readonly<Record<IdStage, Stage>> = {
  toit: {
    id: "toit",
    nom: "Toit du Pôle R&D",
    sols: [principal(72, 30), plate(-58, -22, 28), plate(22, 58, 28), plate(-19, 19, 56)],
    rebords: rebords(72),
    blast: { g: -230, d: 230, h: 190, b: -115 },
    apparitions: points([-40, 40, -60, 60, -14, 14], 0),
    respawns: points([-40, 40, -64, 64, -16, 16], 76),
  },
  parking: {
    id: "parking",
    nom: "Parking Sud",
    sols: [principal(80, 24)],
    rebords: rebords(80),
    blast: { g: -240, d: 240, h: 180, b: -125 },
    apparitions: points([-44, 44, -66, 66, -16, 16], 0),
    respawns: points([-44, 44, -66, 66, -16, 16], 70),
  },
  truck: {
    id: "truck",
    nom: "Truck Muche",
    sols: [principal(66, 28), plate(-50, -18, 24), plate(18, 50, 24)],
    rebords: rebords(66),
    blast: { g: -220, d: 220, h: 195, b: -110 },
    apparitions: points([-36, 36, -54, 54, -12, 12], 0),
    respawns: points([-36, 36, -56, 56, -12, 12], 72),
  },
};
