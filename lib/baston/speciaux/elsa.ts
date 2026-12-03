/**
 * Spéciaux d'Elsa (base Link) : frite chargée (arc), burger boomerang (un seul à la fois), cocotte-minute sortie dans la main,
 * tourbillon de louche, chaîne du passe-plat (grappin au sol, tether au rebord en l'air : `rebord.ts`). Pur.
 */
import { defProjectile } from "../projectiles";
import { creerObjet } from "../objets";
import { decoller, finRemontee, tirer, type Comportement } from "./commun";

/**
 * Estimés : charge maximale de la frite (frames), gain de dégâts à pleine charge, frame d'apparition de la frite après le relâché
 * (dans le segment de fin de 30 frames), frame où la cocotte apparaît dans la main, élan du tourbillon en l'air.
 */
export const ESTIME_ELSA = { chargeMax: 60, degatsCharge: 1.4, debutFin: 60, tirFrite: 62, cocotte: 13, tourbillon: 2.2 } as const;

/** Frite chargée : on tient la frame 1 tant que B est tenu (60 frames au plus), puis segment de tir (NEnd, 30 frames). */
const fleche: Comportement = {
  frame(e, l, f, _c, ctx) {
    if (e.sp2 === 0) {
      if (l.bTenu && e.charge < ESTIME_ELSA.chargeMax) { e.charge++; return { tenir: true }; }
      e.sp2 = 1;
      e.fa = ESTIME_ELSA.debutFin - 1;
      return;
    }
    if (f === ESTIME_ELSA.tirFrite) {
      const d = defProjectile(e.perso, "frite")!;
      const k = Math.min(1, e.charge / ESTIME_ELSA.chargeMax);
      tirer(ctx, e, "frite", d.vitesse + ((d.vitesseMax ?? d.vitesse) - d.vitesse) * k, 6, 0, 1 + ESTIME_ELSA.degatsCharge * k);
    }
  },
};

/** Burger boomerang : un seul en jeu par Elsa. */
const boomerang: Comportement = {
  frame(e, _l, f, c, ctx) {
    if (!(c.apparitions ?? [5]).includes(f)) return;
    const dehors = ctx.ar.projectiles.some((p) => p.port === e.port && p.type === "burger" && p.perso === e.perso)
      || ctx.ar.objets.some((o) => o.port === e.port && o.type === "burger" && o.perso === e.perso);
    if (!dehors) tirer(ctx, e, "burger", defProjectile(e.perso, "burger")!.vitesse, 6);
  },
};

/** Cocotte-minute : apparaît dans la main (mèche allumée), à lancer comme un objet. */
const bombe: Comportement = {
  frame(e, _l, f, _c, ctx) {
    if (f === ESTIME_ELSA.cocotte && e.objet < 0) creerObjet(ctx.ar, e, "cocotte");
  },
};

/** Tourbillon de louche : sur place au sol, élan vers le haut en l'air puis chute spéciale. */
const tourbillon: Comportement = {
  frame(e, _l, f) {
    if (f === 1 && !e.auSol && e.speciauxAir === 0) { e.vy = ESTIME_ELSA.tourbillon; e.speciauxAir = 1; decoller(e); }
  },
  fin: finRemontee,
};

export const SPECIAUX_ELSA: Record<string, Comportement> = { fleche, boomerang, bombe, tourbillon };
