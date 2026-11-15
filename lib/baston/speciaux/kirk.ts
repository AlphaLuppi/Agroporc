/**
 * Spéciaux de Charlie Kirk (base Falco) : rugissement laser, griffe réflecteur (jump cancel, maintien, sur place en l'air), bond griffu,
 * saut enflammé à 8 directions. Frames : tables du perso (rukaidata) ; vitesses estimées (MANQUES.md). Pur.
 */
import { demarrerSaut, deciderMouvement } from "../mouvement";
import { changerAction, type EtatPerso } from "../perso";
import { defProjectile } from "../projectiles";
import { chuteSpeciale, decoller, finRemontee, huitDirections, tirer, type Comportement } from "./commun";

/** Estimés : vitesse du bond griffu (frames 17 à 20) et sa décroissance, vitesse du saut enflammé, relâche de la griffe. */
export const ESTIME_TIGRE = { bond: 15, bondFrein: 0.7, feu: 4.2, griffeRelache: 10, griffeChute: 0.05 } as const;

const laser: Comportement = {
  frame(e, l, f, c, ctx) {
    const apps = c.apparitions ?? [];
    // première apparition toujours, les suivantes si B est tenu (boucle du laser)
    if (apps.includes(f) && (f === apps[0] || l.bTenu)) tirer(ctx, e, "rugissement", defProjectile(e.perso, "rugissement")!.vitesse, 8);
  },
};

/** Griffe réflecteur (shine) : hitbox frame 1, réflecteur tant qu'elle est sortie, maintien B, jump cancel dès la frame 4. */
const shine: Comportement = {
  frame(e, l, f, c, ctx) {
    if (f >= 4 && l.saut) {
      e.coup = "";
      if (e.auSol) { demarrerSaut(e, l); return; }
      changerAction(e, "chute");
      if (!deciderMouvement(e, l, ctx.stage, ctx.ev)) changerAction(e, "chute");
      return;
    }
    const enAir = !e.auSol;
    if (enAir) { e.vx *= 0.9; e.vy = f <= c.total ? 0 : Math.max(-1, e.vy - ESTIME_TIGRE.griffeChute); }
    // maintien tant que B est tenu, puis relâche
    if (e.sp2 === 0 && f >= c.total) {
      if (l.bTenu) return { tenir: true, dirige: enAir };
      e.sp2 = 1;
    }
    if (e.sp2 === 1) {
      if (++e.sp1 >= ESTIME_TIGRE.griffeRelache) { e.coup = ""; changerAction(e, e.auSol ? "attente" : "chute"); return; }
      return { tenir: true, dirige: enAir };
    }
    return { dirige: enAir };
  },
};

/** Bond griffu (phantasm) : immobile jusqu'à la frame 16, bond des frames 17 à 20, freinage, chute spéciale en l'air. */
const phantasm: Comportement = {
  frame(e, _l, f) {
    if (f <= 16) { e.vx = e.auSol ? 0 : e.vx * 0.8; e.vy = 0; }
    else if (f <= 20) { e.vx = e.dir * ESTIME_TIGRE.bond; e.vy = 0; }
    else { e.vx *= ESTIME_TIGRE.bondFrein; e.vy = 0; }
    return { dirige: true };
  },
  fin: finRemontee,
};

/** Saut enflammé (firebird) : charge (frames 1 à 43, petites flammes), départ à la frame 44 dans l'une des 8 directions. */
const firebird: Comportement = {
  frame(e, l, f) {
    if (f < 44) {
      e.vx *= 0.85;
      e.vy = e.auSol ? 0 : Math.max(-0.6, e.vy * 0.85 - 0.02);
      return { dirige: true };
    }
    if (f === 44) {
      const a = huitDirections(l.sx, l.sy, Math.PI / 2);
      e.vx = Math.cos(a) * ESTIME_TIGRE.feu;
      e.vy = Math.sin(a) * ESTIME_TIGRE.feu;
      if (Math.abs(e.vx) > 1e-9) e.dir = e.vx > 0 ? 1 : -1;
      if (e.vy > 0) decoller(e);
    }
    return { dirige: true };
  },
  fin(e, c) {
    if (e.fa < c.total) return false;
    if (e.auSol) { e.coup = ""; changerAction(e, "attente"); } else chuteSpeciale(e);
    return true;
  },
};

export const SPECIAUX_KIRK: Record<string, Comportement> = { laser, shine, phantasm, firebird };

/** Zone de réflexion d'un perso (la griffe, tant qu'elle est sortie). */
export const reflecteurActif = (e: EtatPerso): boolean => e.action === "coup" && (e.coup === "downB" || e.coup === "downBAir");
