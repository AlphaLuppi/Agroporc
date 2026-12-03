/**
 * Retouches des coups d'Elsa (base Link) : poses en fractions de H, repère d'Elsa. Les poses nommées viennent des familles
 * (`arme`, `frappe`, `fin`, `suite`), cf. `familles.ts`.
 */
import type { Retouche } from "../types";

const P = (x: number, y: number) => ({ x, y });

/** Frite chargée : arc bandé (louche tenue comme une flèche) pendant toute la charge, tir à la frame 62. */
const frite: Retouche = {
  retirer: ["arme", "frappe", "suite"],
  ajouter: [
    { nom: "bande", t: 1, interp: "sortie", mainG: P(0.44, 0.7), mainD: P(0.02, 0.7), buste: -0.05, tete: 0.05, vrille: -0.9 },
    { nom: "tenue", t: 59, mainG: P(0.44, 0.7), mainD: P(0.0, 0.7), vrille: -0.9 },
    { nom: "tir", t: 62, interp: "sortie", trainee: true, mainG: P(0.46, 0.7), mainD: P(0.16, 0.72), buste: 0.05, vrille: -0.6 },
    { nom: "suite", t: 72, mainG: P(0.36, 0.62), mainD: P(0.12, 0.6), vrille: -0.3 },
  ],
};

/** Cocotte-minute : la main gauche la sort de derrière le dos et la montre (elle apparaît à la frame 13). */
const cocotte: Retouche = {
  retirer: ["arme", "frappe", "suite"],
  ajouter: [
    { nom: "dos", t: 8, interp: "sortie", mainG: P(-0.26, 0.5), buste: 0.12, vrille: 0.6 },
    { nom: "montre", t: 14, interp: "entree", trainee: true, mainG: P(0.26, 0.78), buste: -0.05, vrille: -0.2, tete: -0.1 },
    { nom: "tient", t: 30, mainG: P(0.24, 0.66) },
  ],
};

/** Lancers au pied : la victime tenue des deux mains, puis le coup de pied. */
const lancerPied = (devant: boolean): Retouche => ({
  remplacer: {
    tient: { bout: P(0.12, 0), mainD: P(0.3, 0.64), mainG: P(0.28, 0.56) },
    arme: { bout: P(devant ? 0.02 : 0.06, 0.32), mainD: P(0.28, 0.66), mainG: P(0.24, 0.6), buste: devant ? -0.12 : 0.3 },
    frappe: { mainD: P(devant ? 0.1 : 0.24, 0.72), mainG: P(devant ? -0.08 : 0.18, 0.62), buste: devant ? -0.35 : 0.55 },
    suite: { bout: P(0.14, 0.04) },
  },
});

export const RETOUCHES_ELSA: Record<string, Retouche> = {
  neutralB: frite,
  neutralBAir: frite,
  downB: cocotte,
  downBAir: cocotte,
  fthrow: lancerPied(true),
  bthrow: lancerPied(false),
  // deux coups de louche par-dessus la tête : elle réarme entre les deux
  fair: {
    ajouter: [
      { nom: "rearme", t: 22, interp: "sortie", bout: P(-0.08, 1.15), buste: -0.2, tete: -0.15, etire: 1.04 },
      { nom: "frappe2", t: 28, interp: "lineaire", bout: P(0.6, 0.48), buste: 0.35, etire: 0.97 },
    ],
  },
  // coup de pied sauté : jambe tendue devant, l'autre loin derrière, bras ouverts
  nair: {
    remplacer: { frappe: { mainD: P(0.24, 0.86), mainG: P(-0.3, 0.8), piedG: P(-0.3, 0.12) } },
  },
};
