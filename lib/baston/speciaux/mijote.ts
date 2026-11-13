/**
 * Spéciaux du chef de La Mijote (base Ganondorf) : coup de cocotte en fonte (warlock punch), plongeon sur le client (prise de feu :
 * détection des frames 16 à 31, plaquage au sol), remontée en sauce (prise en montant puis projection), coup de pied pesant.
 * Ces deux prises et celles de Macron partagent `priseMontante` et `plaquage`. Pur.
 */
import { changerAction, persoDe, type EtatPerso } from "../perso";
import { frapperDirect } from "../combat";
import type { Coup, Hitbox } from "../persos/types";
import { chuteSpeciale, decoller, finRemontee, TENU_SPECIAL, type Comportement } from "./commun";

/** Estimés : vitesses (u/frame) des élans, frames de la prise (Catch, rukaidata : 17) et du lancer (Throw : 60, IASA 52). */
export const ESTIME_MIJOTE = {
  plongeon: 2.6, plongeonApres: 1.2, plongeonChute: 3.2,
  remontee: 2, remonteeRebond: 2,
  pied: 2.5, piedAirX: 2.4, piedAirY: -3.6,
  priseTenue: 17, priseLancer: 52, finSansPrise: 60,
} as const;

/** Saisit `vic` : le preneur la tient (on ne s'en libère pas en mashant). */
export function saisirSpecial(att: EtatPerso, vic: EtatPerso): void {
  att.sp2 = 1; att.sp1 = 0; att.tient = vic.port; att.vx = 0; att.vy = 0;
  vic.coup = ""; changerAction(vic, "tenu"); vic.tenuPar = att.port;
  vic.vx = vic.vy = vic.kbx = vic.kby = 0; vic.hitstun = 0; vic.mash = 0; vic.sp1 = 0; vic.sp2 = TENU_SPECIAL;
}

const derniere = (c: Coup): Hitbox => c.hitboxes[c.hitboxes.length - 1];
const detection = (c: Coup, debut: number): Hitbox => c.hitboxes.find((h) => h.debut >= debut) ?? c.hitboxes[0];

/**
 * Prise montante (remontée en sauce, saisie qui grimpe) : montée et détection ; à la prise, tenue 17 frames puis projection
 * (dégâts de la détection ajoutés, coup final de la table) ; le preneur rebondit et garde la main ; à vide, chute spéciale.
 */
export function priseMontante(debut: number, montee: number, rebond: number, finale: (c: Coup) => Hitbox): Comportement {
  return {
    frame(e, l, f) {
      if (e.sp2 === 1) { e.sp1++; e.vx = 0; e.vy = 0; return { dirige: true, tenir: true }; }
      if (f >= debut && f <= debut + 20) {
        decoller(e);
        e.vy = montee; e.vx = e.dir * 0.3 + l.sx * 0.8;
        return { dirige: true };
      }
    },
    tenir(att, vic, ev) {
      if (att.sp2 !== 1) return;
      const c = persoDe(att).coups[att.coup as "upB"];
      if (att.sp1 === ESTIME_MIJOTE.priseTenue) {
        vic.pourcent = Math.min(999, vic.pourcent + detection(c, debut).degats);
        frapperDirect(att, vic, finale(c), ev);
        att.vy = rebond;
      }
      if (att.sp1 >= ESTIME_MIJOTE.priseTenue + ESTIME_MIJOTE.priseLancer) { att.coup = ""; att.sp2 = 0; changerAction(att, att.auSol ? "attente" : "chute"); }
    },
    saisir: saisirSpecial,
    fin(e, c) {
      if (e.sp2 === 1) return true;
      return finRemontee(e, c);
    },
  };
}

/** Plongeon sur le client (prise de feu) : élan, prise, plaquage au sol (couché) ; en l'air, chute avec la victime. */
const flameChoke: Comportement = {
  frame(e, _l, f) {
    if (e.sp2 === 1) {
      if (!e.auSol) { e.vx = 0; e.vy = -ESTIME_MIJOTE.plongeonChute; return { dirige: true }; }
      e.vx = f <= 75 ? e.dir * ESTIME_MIJOTE.plongeonApres : 0;
      return { dirige: true };
    }
    if (f >= 16 && f <= 31) { e.vx = e.dir * ESTIME_MIJOTE.plongeon; if (!e.auSol) e.vy = 0; return { dirige: true }; }
    if (f > 31) { e.vx *= 0.8; if (!e.auSol) e.vy = Math.max(e.vy - 0.1, -2); return { dirige: true }; }
    if (!e.auSol) { e.vy = 0; return { dirige: true }; }
  },
  saisir(att, vic) {
    saisirSpecial(att, vic);
    att.fa = 60; // segment de la prise (SpecialS : 40 frames)
  },
  tenir(att, vic, ev) {
    if (att.sp2 !== 1 || vic.tenuPar !== att.port) return;
    const c = persoDe(att).coups[att.coup as "sideB"];
    const plaquer = att.auSol ? att.fa >= 90 : false;
    if (plaquer) {
      vic.y = att.y; vic.auSol = true; vic.sol = att.sol;
      frapperDirect(att, vic, { ...derniere(c), degats: detection(c, 16).degats + derniere(c).degats }, ev, true);
    } else if (!att.auSol && att.fa >= 76) frapperDirect(att, vic, derniere(c), ev);
  },
  fin(e, c) {
    const fin = e.sp2 === 1 ? c.total : ESTIME_MIJOTE.finSansPrise;
    if (e.fa < fin) return true;
    e.coup = ""; e.tient = -1; e.sp2 = 0;
    if (e.auSol) changerAction(e, "attente"); else chuteSpeciale(e);
    return true;
  },
};

/** Coup de pied pesant (wizard's foot) : élan au sol des frames 14 à 34 ; en l'air, plongeon en diagonale des frames 15 à 29. */
export function coupDePied(debutSol: number, finSol: number, vSol: number, debutAir: number, vx: number, vy: number): Comportement {
  return {
    frame(e, _l, f) {
      if (e.auSol) {
        if (f >= debutSol && f <= finSol) { e.vx = e.dir * vSol; return { dirige: true }; }
        return;
      }
      if (f < debutAir) { e.vx *= 0.9; e.vy = Math.max(e.vy - 0.05, -0.5); return { dirige: true }; }
      e.vx = e.dir * vx; e.vy = vy;
      return { dirige: true };
    },
  };
}

export const SPECIAUX_MIJOTE: Record<string, Comportement> = {
  flameChoke,
  darkDive: priseMontante(10, ESTIME_MIJOTE.remontee, ESTIME_MIJOTE.remonteeRebond, derniere),
  wizardFoot: coupDePied(14, 34, ESTIME_MIJOTE.pied, 15, ESTIME_MIJOTE.piedAirX, ESTIME_MIJOTE.piedAirY),
};
