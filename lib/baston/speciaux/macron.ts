/**
 * Spéciaux de Macron (base Captain Falcon) : Macron Punch (B-reverse générique), Uppercut Jupiter (raptor boost : élan, détection
 * des frames 15 à 35, puis uppercut ; à vide fin à la frame 80), saisie qui grimpe (falcon dive), glissade en costume (falcon kick).
 * Pur.
 */
import { changerAction } from "../perso";
import { chuteSpeciale, type Comportement } from "./commun";
import { coupDePied, priseMontante } from "./mijote";

/** Estimés : élan de l'uppercut, montée de la saisie et rebond, glissade au sol et en l'air. */
export const ESTIME_MACRON = { elan: 2.2, saisie: 2.4, rebond: 2.5, glissade: 3, glissadeAirX: 2.8, glissadeAirY: -3 } as const;

/** Fin d'élan à vide de l'uppercut (SpecialSStart : 80 frames). */
const FIN_ELAN = 80;

const raptorBoost: Comportement = {
  frame(e, _l, f) {
    if (e.sp2 === 1) { e.vx *= 0.5; if (!e.auSol) e.vy = 0; return { dirige: true }; }
    if (f >= 10 && f <= 35) { e.vx = e.dir * ESTIME_MACRON.elan; if (!e.auSol) e.vy = 0; return { dirige: true }; }
    if (f > 35) { e.vx *= 0.85; return { dirige: e.auSol }; }
    if (!e.auSol) { e.vy = 0; e.vx *= 0.9; return { dirige: true }; }
  },
  saisir(att) {
    att.sp2 = 1;
    att.fa = FIN_ELAN; // segment de l'uppercut (SpecialS)
    att.vx = 0;
  },
  fin(e, c) {
    const fin = e.sp2 === 1 ? c.total : FIN_ELAN;
    if (e.fa < fin) return true;
    e.coup = ""; e.sp2 = 0;
    if (e.auSol) changerAction(e, "attente"); else chuteSpeciale(e);
    return true;
  },
};

export const SPECIAUX_MACRON: Record<string, Comportement> = {
  raptorBoost,
  falconDive: priseMontante(13, ESTIME_MACRON.saisie, ESTIME_MACRON.rebond, (c) => c.hitboxes[c.hitboxes.length - 1]),
  falconKick: coupDePied(15, 33, ESTIME_MACRON.glissade, 16, ESTIME_MACRON.glissadeAirX, ESTIME_MACRON.glissadeAirY),
};
