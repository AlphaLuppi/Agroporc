/**
 * Classement des coups dans les familles de gestes (PUR). Clé = identifiant du coup de base. Un coup absent garde l'ancienne
 * animation générique d'`anim.ts` ; il doit alors figurer dans `REPLIS` (le test de classement le vérifie).
 */
import { coupBase } from "../attaques";
import type { IdPerso } from "../persos/types";
import type { Classe } from "./types";

const C = (famille: string, p?: Record<string, number>, membre?: Classe["membre"]): Classe => ({ famille, ...(p ? { p } : {}), ...(membre ? { membre } : {}) });

export const CLASSEMENT: Partial<Record<IdPerso, Partial<Record<string, Classe>>>> = {
  elsa: {
    jab1: C("taille"), jab2: C("taille", { armement: 0.6 }), jab3: C("estoc"), jabRapide: C("serie"),
    ftilt: C("estoc"), utilt: C("uppercut"), dtilt: C("balayageBas"), dash: C("estoc", { fente: 1.5 }),
    fsmash: C("parDessus"), fsmash2: C("uppercut"), usmash: C("serie"), dsmash: C("devantDerriere"),
    nair: C("piedSorti"), fair: C("parDessus"), bair: C("piedArriere"), uair: C("uppercut"), dair: C("pique"),
    grab: C("prise"), dashGrab: C("prise"), pummel: C("prise"), fthrow: C("prise", undefined, "piedD"), bthrow: C("prise", undefined, "piedD"), uthrow: C("prise"), dthrow: C("prise"),
    getupAttaque: C("devantDerriere"), ledgeAttaque: C("balayageBas"),
    neutralB: C("tir"), neutralBAir: C("tir"), sideB: C("tir"), sideBAir: C("tir"), downB: C("tir"), downBAir: C("tir"),
    upB: C("toupie"), upBAir: C("toupie"),
  },
};

const TOUS = (): string[] => ["*"];
/** Coups laissés à l'ancienne animation. `*` : tout le perso (pas encore classé). */
export const REPLIS: Partial<Record<IdPerso, string[]>> = {
  elsa: ["provocation"],
  kirk: TOUS(), mijote: TOUS(), durif: TOUS(), trefle: TOUS(), macron: TOUS(),
};

/** Classe d'un coup (`sideB:S2Hi` → celle de `sideB`), `null` s'il n'est pas classé. */
export function classe(perso: IdPerso, coup: string): Classe | null {
  return CLASSEMENT[perso]?.[coupBase(coup)] ?? null;
}
