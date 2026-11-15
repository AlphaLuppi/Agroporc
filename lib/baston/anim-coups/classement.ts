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
  // base Falco, mains nues : coups de pied rapides, laser, phantasm, firebird, shine
  kirk: {
    jab1: C("estoc"), jab2: C("estoc"), jabRapide: C("serie"),
    ftilt: C("fouette"), utilt: C("uppercut", undefined, "piedD"), dtilt: C("balayageBas"), dash: C("fouette", { fente: 1.4 }),
    fsmash: C("fouette", { armement: 1.3 }), usmash: C("uppercut", undefined, "piedD"), dsmash: C("balayageBas", undefined, "piedD"),
    nair: C("piedSorti"), fair: C("serie", undefined, "piedD"), bair: C("piedArriere"), uair: C("uppercut", undefined, "piedD"), dair: C("pique", undefined, "piedD"),
    grab: C("prise"), dashGrab: C("prise"), pummel: C("prise"), fthrow: C("prise"), bthrow: C("prise"), uthrow: C("prise"), dthrow: C("prise"),
    getupAttaque: C("devantDerriere"), ledgeAttaque: C("balayageBas", undefined, "piedD"),
    neutralB: C("tir"), neutralBAir: C("tir"), sideB: C("estoc", { fente: 1.6 }), sideBAir: C("estoc", { fente: 1.6 }),
    upB: C("serie"), upBAir: C("serie"), downB: C("estoc", { armement: 0.3 }), downBAir: C("estoc", { armement: 0.3 }),
  },
  // base Ganondorf, cocotte en main : coups lourds, poings et bottes
  mijote: {
    jab1: C("estoc", { fente: 1.6 }), ftilt: C("fouette"), utilt: C("uppercut", undefined, "piedD"), dtilt: C("balayageBas", undefined, "piedD"),
    dash: C("estoc", { fente: 1.6 }), fsmash: C("parDessus", { armement: 1.3 }), usmash: C("uppercut", undefined, "piedD"), dsmash: C("devantDerriere", undefined, "piedD"),
    nair: C("piedSorti"), fair: C("parDessus"), bair: C("piedArriere", undefined, "mainD"), uair: C("uppercut", undefined, "piedD"), dair: C("pietinement"),
    grab: C("prise"), dashGrab: C("prise"), pummel: C("prise"), fthrow: C("prise"), bthrow: C("prise"), uthrow: C("prise"), dthrow: C("prise"),
    getupAttaque: C("devantDerriere", undefined, "piedD"), ledgeAttaque: C("balayageBas"),
    neutralB: C("estoc", { armement: 1.6 }), neutralBAir: C("estoc", { armement: 1.6 }), sideB: C("estoc", { fente: 1.6 }), sideBAir: C("estoc", { fente: 1.6 }),
    upB: C("uppercut"), upBAir: C("uppercut"), downB: C("fouette"), downBAir: C("fouette"),
  },
  // base Peach, mains nues : gifles, coups de pied, couronne, navets
  durif: {
    jab1: C("estoc"), jab2: C("estoc"), ftilt: C("fouette"), utilt: C("uppercut"), dtilt: C("balayageBas"), dash: C("estoc", { fente: 1.4 }),
    fsmash: C("taille", { armement: 1.2 }), usmash: C("uppercut"), dsmash: C("devantDerriere", { tourne: 1 }, "piedD"),
    nair: C("serie"), fair: C("parDessus"), bair: C("piedArriere", undefined, "piedD"), uair: C("uppercut", undefined, "piedD"), dair: C("pietinement"),
    grab: C("prise"), dashGrab: C("prise"), pummel: C("prise"), fthrow: C("prise"), bthrow: C("prise"), uthrow: C("prise"), dthrow: C("prise"),
    getupAttaque: C("devantDerriere", undefined, "piedD"), ledgeAttaque: C("balayageBas"),
    neutralB: C("garde"), neutralBAir: C("garde"), sideB: C("estoc", { fente: 1.6 }), sideBAir: C("estoc", { fente: 1.6 }),
    upB: C("uppercut"), upBAir: C("uppercut"), downB: C("tir"), downBAir: C("tir"),
  },
  // base Marth, couteau de chef : tailles, estocs, moulinet
  trefle: {
    jab1: C("taille"), jab2: C("taille", { armement: 0.6 }), ftilt: C("taille"), utilt: C("uppercut"), dtilt: C("estoc"), dash: C("taille", { fente: 1.4 }),
    fsmash: C("parDessus", { armement: 1.2 }), usmash: C("estoc"), dsmash: C("devantDerriere"),
    nair: C("toupie", { periode: 9 }), fair: C("taille"), bair: C("piedArriere", undefined, "mainD"), uair: C("uppercut"), dair: C("pique"),
    grab: C("prise"), dashGrab: C("prise"), pummel: C("prise"), fthrow: C("prise"), bthrow: C("prise"), uthrow: C("prise"), dthrow: C("prise"),
    getupAttaque: C("devantDerriere"), ledgeAttaque: C("balayageBas"),
    neutralB: C("estoc", { armement: 1.4 }), neutralBAir: C("estoc", { armement: 1.4 }), sideB: C("taille", { armement: 0.6 }), sideBAir: C("taille", { armement: 0.6 }),
    upB: C("uppercut"), upBAir: C("uppercut"), downB: C("garde"), downBAir: C("garde"),
  },
  // base Captain Falcon, mains nues : poings, genoux, Macron Punch
  macron: {
    jab1: C("estoc"), jab2: C("estoc"), jab3: C("fouette"), jabRapide: C("serie"),
    ftilt: C("fouette"), utilt: C("uppercut", undefined, "piedD"), dtilt: C("balayageBas"), dash: C("estoc", { fente: 1.4 }),
    fsmash: C("estoc", { armement: 1.3 }), usmash: C("uppercut", undefined, "piedD"), dsmash: C("devantDerriere", undefined, "piedD"),
    nair: C("piedSorti"), fair: C("fouette"), bair: C("piedArriere", undefined, "mainD"), uair: C("uppercut", undefined, "piedD"), dair: C("pietinement"),
    grab: C("prise"), dashGrab: C("prise"), pummel: C("prise"), fthrow: C("prise"), bthrow: C("prise"), uthrow: C("prise"), dthrow: C("prise"),
    getupAttaque: C("devantDerriere", undefined, "piedD"), ledgeAttaque: C("balayageBas", undefined, "piedD"),
    neutralB: C("estoc", { armement: 1.7 }), neutralBAir: C("estoc", { armement: 1.7 }), sideB: C("uppercut"), sideBAir: C("uppercut"),
    upB: C("uppercut"), upBAir: C("uppercut"), downB: C("fouette"), downBAir: C("fouette"),
  },
};

/** Coups laissés à l'ancienne animation : les provocations, propres à chaque perso dans `anim.ts` (`sansHitbox`). */
export const REPLIS: Partial<Record<IdPerso, string[]>> = {
  kirk: ["provocation"], elsa: ["provocation"], mijote: ["provocation"], durif: ["provocation"], trefle: ["provocation"], macron: ["provocation"],
};

/** Classe d'un coup (`sideB:S2Hi` → celle de `sideB`), `null` s'il n'est pas classé. */
export function classe(perso: IdPerso, coup: string): Classe | null {
  return CLASSEMENT[perso]?.[coupBase(coup)] ?? null;
}
