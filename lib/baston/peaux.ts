/**
 * Peaux des persos (données PURES, sans three) : quel modèle 3D, quels os visés sur le squelette de `anim.ts`, quelles couleurs.
 * Macron garde le modèle du site (Sketchfab, Mixamo) ; les cinq autres sont des modèles low poly du pack CC0 « Ultimate Animated
 * Character Pack » de Quaternius (public/baston/, préparés par scripts/baston/preparer_modeles.sh). Le pack a un squelette commun dont
 * les pieds (`Foot.L/R`) sont des cibles d'IK rattachées à la racine et non à la jambe : `pieds` les nomme pour que `rendu-persos.ts`
 * les place au bout du tibia. Couleurs par nom de matériau (le pack livre la peau noire, à remplacer). Testé par `peaux.test.ts`.
 */
import type { Joint } from "./anim";
import type { IdPerso } from "./persos/types";

/** Chaînes d'os visées sur le squelette de `anim.ts` : os du GLB, son enfant, joints de départ et d'arrivée, côté (1 devant, −1 derrière). */
export interface Chaine { os: string; enfant: string; de: Joint; vers: Joint; z: number }
export interface DefPeau {
  url: string; bassin: string; tete: string;
  /** os allongés le long de leur axe (et leurs descendants avec eux) */
  etire?: Record<string, number>;
  /** modèle quadrupède dressé (échine à la place du buste) */
  debout?: { arriere: string[]; avant: string[]; pattes: string[] };
  chaines: Chaine[];
  /** os des pieds hors de la chaîne de la jambe (pack Quaternius) : placés au bout du tibia après l'IK */
  pieds?: { D: string; G: string };
  /** couleur (sRGB) par nom de matériau ; les autres gardent la leur */
  couleurs?: Record<string, number>;
  /** matériaux masqués (chapeau du Wizard) */
  caches?: string[];
  /** matériau éclairé à facettes (low poly) au lieu d'un aplat sans éclairage */
  eclaire?: boolean;
}

export const CHAINE = (os: string, enfant: string, de: Joint, vers: Joint, z = 0): Chaine => ({ os, enfant, de, vers, z });

/** Squelette commun du pack Quaternius (côté R = droit = devant). */
const CHAINES_PACK: Chaine[] = [
  CHAINE("Abdomen", "Torso", "bassin", "torse"), CHAINE("Neck", "Head", "cou", "tete"),
  CHAINE("UpperArm.R", "LowerArm.R", "epauleD", "coudeD", 1), CHAINE("LowerArm.R", "Fist.R", "coudeD", "mainD", 1),
  CHAINE("UpperArm.L", "LowerArm.L", "epauleG", "coudeG", -1), CHAINE("LowerArm.L", "Fist.L", "coudeG", "mainG", -1),
  CHAINE("UpperLeg.R", "LowerLeg.R", "hancheD", "genouD", 1), CHAINE("LowerLeg.R", "Foot.R", "genouD", "piedD", 1),
  CHAINE("UpperLeg.L", "LowerLeg.L", "hancheG", "genouG", -1), CHAINE("LowerLeg.L", "Foot.L", "genouG", "piedG", -1),
];
const PEAU_CLAIRE = 0xe0ac8a;
const pack = (id: IdPerso, couleurs: Record<string, number>, caches?: string[]): DefPeau => ({
  url: `/baston/${id}.glb`, bassin: "Hips", tete: "Head", chaines: CHAINES_PACK, pieds: { D: "Foot.R", G: "Foot.L" },
  couleurs: { Skin: PEAU_CLAIRE, ...couleurs }, ...(caches ? { caches } : {}), eclaire: true,
});

export const PEAUX: Partial<Record<IdPerso, DefPeau>> = {
  macron: {
    url: "/macron/macron.glb", bassin: "Hips", tete: "Head",
    chaines: [
      CHAINE("Spine", "Spine2", "bassin", "torse"), CHAINE("Neck", "Head", "cou", "tete"),
      CHAINE("RightArm", "RightForeArm", "epauleD", "coudeD", 1), CHAINE("RightForeArm", "RightHand", "coudeD", "mainD", 1),
      CHAINE("LeftArm", "LeftForeArm", "epauleG", "coudeG", -1), CHAINE("LeftForeArm", "LeftHand", "coudeG", "mainG", -1),
      CHAINE("RightUpLeg", "RightLeg", "hancheD", "genouD", 1), CHAINE("RightLeg", "RightFoot", "genouD", "piedD", 1),
      CHAINE("LeftUpLeg", "LeftLeg", "hancheG", "genouG", -1), CHAINE("LeftLeg", "LeftFoot", "genouG", "piedG", -1),
    ],
  },
  // costume marine, chemise blanche, cravate rouge, cheveux bruns foncés
  kirk: pack("kirk", { Black: 0x1f2c4d, Shirt: 0xf2f2f2, Details: 0xc0202a, Belt: 0x1a1a1a, Hair: 0x3a2a1e }),
  // tenue ambre du Truck Muche
  elsa: pack("elsa", { Clothes: 0xffb35c, DarkClothes: 0x8a5a2a, Hair: 0xd9b56a }),
  mijote: pack("mijote", { Clothes: 0xf4f1ea, Band: 0x7a3b1d, DarkClothes: 0x3a3a3a }),
  // liseré vert du Trèfle
  trefle: pack("trefle", { Clothes: 0xf4f1ea, Band: 0x2f9e4f, DarkClothes: 0x2f3a33, Hair: 0x4a3a2e }),
  // tout en blanc, sans chapeau
  durif: pack("durif", { Clothes: 0xf6f6f2, Belt: 0xd9c27a, Gold: 0xd9c27a, Hair: 0xf2f2f2 }, ["Hat"]),
};
