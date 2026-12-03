/** Retouches des coups de Macron (base Captain Falcon), poses en fractions de H. */
import type { Retouche } from "../types";

const P = (x: number, y: number) => ({ x, y });

/** Macron Punch : long élan, poing tiré loin derrière, buste tourné, puis le coup part d'un bloc. */
const punch: Retouche = {
  ajouter: [
    { nom: "elan", t: 12, interp: "sortie", bout: P(-0.1, 0.62), vrille: -0.5, buste: 0.05 },
    { nom: "tire", t: 44, interp: "lisse", bout: P(-0.38, 0.72), vrille: -1, buste: -0.22, tete: 0.1, mainG: P(0.3, 0.66), bassin: P(-0.08, 0.38), piedD: P(0.26, 0), piedG: P(-0.22, 0) },
  ],
  remplacer: { arme: { t: 50, bout: P(-0.32, 0.7), vrille: -1 } },
};

export const RETOUCHES_MACRON: Record<string, Retouche> = { neutralB: punch, neutralBAir: punch };
