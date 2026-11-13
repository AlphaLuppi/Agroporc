/**
 * Spéciaux de Sylvain Durif (base Peach) : halo cosmique (contre, pluie de spores), plongeon du Grand Monarque, cape blanche
 * (montée puis chute ralentie), carottes bio arrachées au sol (tirages rares avec le hasard du monde). La lévitation est dans
 * `mouvement.ts` (`flotter`). Pur.
 */
import { enchainerCoup } from "../attaques";
import { creerProjectile } from "../projectiles";
import { creerObjet, tirer as tirage } from "../objets";
import { PERSOS } from "../persos";
import { chuteSpeciale, decoller, devant, type Comportement } from "./commun";

/**
 * Estimés : spores (nombre, frame, écarts), élan du plongeon, montée et chute de la cape, frame où la carotte sort du sol.
 */
export const ESTIME_DURIF = {
  spores: [0, 0.35, -0.35, 0.7], sporesFrame: 6, plongeonX: 2.4, plongeonY: 1.4, plongeonAirY: 0.6,
  cape: 3, capeChute: 0.7, carotte: 9,
} as const;

/** Halo cosmique : un coup dans la fenêtre déclenche la riposte (pluie de spores devant). */
const toad: Comportement = {
  frame(e, _l, f, _c, ctx) {
    if (!e.coup.endsWith(":riposte")) {
      if (!e.auSol) { e.vy = Math.max(e.vy - 0.02, -0.4); e.vx *= 0.9; return { dirige: true }; }
      return;
    }
    if (f === ESTIME_DURIF.sporesFrame) {
      const p = devant(e, 7, 0.5);
      for (const vy of ESTIME_DURIF.spores) creerProjectile(ctx.ar, e, "spore", p.x, p.y + vy * 6, e.dir * 1, vy * 0.2);
    }
  },
  contrer(vic, att) {
    vic.dir = att.x >= vic.x ? 1 : -1;
    enchainerCoup(vic, `${vic.coup}:riposte`);
  },
};

/** Plongeon du Grand Monarque : élan des frames 23 à 53 en arc vers l'avant. */
const bomber: Comportement = {
  frame(e, _l, f, c) {
    const debut = c.hitboxes[0]?.debut ?? 23;
    if (f < debut) { if (!e.auSol) { e.vx *= 0.9; e.vy = 0; return { dirige: true }; } e.vx = 0; return; }
    if (f === debut) { e.vx = e.dir * ESTIME_DURIF.plongeonX; e.vy = e.auSol ? ESTIME_DURIF.plongeonY : ESTIME_DURIF.plongeonAirY; decoller(e); }
    if (f < debut + 31) { e.vx = e.dir * ESTIME_DURIF.plongeonX; }
  },
};

/** Cape blanche : montée, puis chute spéciale ralentie (cape ouverte). */
const parasol: Comportement = {
  frame(e, _l, f) {
    if (f === 1) { e.vy = ESTIME_DURIF.cape; decoller(e); }
  },
  fin(e, c) {
    if (e.fa < c.total) return false;
    chuteSpeciale(e, ESTIME_DURIF.capeChute);
    if (e.auSol) { e.coup = ""; e.capeChute = 0; e.action = "attente"; e.fa = 0; }
    return true;
  },
};

/** Carotte bio arrachée : au sol seulement, tirage pondéré avec le hasard du monde. */
const navet: Comportement = {
  frame(e, _l, f, _c, ctx) {
    if (f !== ESTIME_DURIF.carotte || !e.auSol || e.objet >= 0) return;
    const def = PERSOS[e.perso].projectiles.find((p) => p.id === "carotte")!;
    creerObjet(ctx.ar, e, "carotte", tirage(def.tirages!.map((t) => t.poids), ctx.ar.rng.suivant()));
  },
};

export const SPECIAUX_DURIF: Record<string, Comportement> = { toad, bomber, parasol, navet };
