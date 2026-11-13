/**
 * Collision des persos avec le stage. L'ECB (environment collision box) est réduite à une boîte centrée sur x, des pieds (y) jusqu'à y + haut :
 * le point bas sert à l'atterrissage (comme le point bas du losange de Melee), la boîte aux murs et plafonds du bloc plein de la plateforme
 * principale. Pur.
 */
import type { Vec2 } from "./contrat";
import type { Rebord, Sol, Stage } from "./stages";

export interface Ecb { haut: number; bas: number; demiLargeur: number }

export interface ResultatCollision {
  pos: Vec2;
  auSol: boolean;
  sol: Sol | null;
  /** 0 : aucun ; sinon côté du perso par rapport au mur touché (+1 : le perso est à droite du mur) */
  mur: -1 | 0 | 1;
  plafond: boolean;
}

const EPS = 1e-6;

/**
 * Déplace le point (pieds) de `pos` de `vel` en résolvant sols, murs et plafonds.
 * `traverser` : le perso demande à passer à travers les plateformes traversables (stick bas, ou ne les a pas encore quittées).
 */
export function resoudreEcb(pos: Vec2, vel: Vec2, ecb: Ecb, stage: Stage, traverser: boolean): ResultatCollision {
  let nx = pos.x + vel.x;
  let ny = pos.y + vel.y;
  let mur: -1 | 0 | 1 = 0;
  let plafond = false;

  // murs et plafonds des blocs pleins
  for (const s of stage.sols) {
    if (s.traversable || s.epaisseur <= 0) continue;
    const haut = s.y, bas = s.y - s.epaisseur;
    // plafond : le centre est sous le bloc et la tête y entre en montant
    if (nx >= s.x1 && nx <= s.x2 && pos.y + ecb.haut <= bas + EPS && ny + ecb.haut > bas) {
      ny = bas - ecb.haut;
      plafond = true;
    }
    const chevaucheV = ny < haut - EPS && ny + ecb.haut > bas;
    const etaitDehors = pos.x < s.x1 - EPS || pos.x > s.x2 + EPS;
    if (chevaucheV && etaitDehors && nx > s.x1 - ecb.demiLargeur && nx < s.x2 + ecb.demiLargeur) {
      if (pos.x > s.x2) { nx = s.x2 + ecb.demiLargeur; mur = 1; }
      else { nx = s.x1 - ecb.demiLargeur; mur = -1; }
    }
  }

  // atterrissage : le plus haut sol franchi par le point bas en descendant
  let sol: Sol | null = null;
  if (vel.y <= 0) {
    for (const s of stage.sols) {
      if (s.traversable && traverser) continue;
      if (nx < s.x1 || nx > s.x2) continue;
      if (pos.y >= s.y - EPS && ny <= s.y + EPS && (!sol || s.y > sol.y)) sol = s;
    }
  }
  if (sol) ny = sol.y;
  return { pos: { x: nx, y: ny }, auSol: sol !== null, sol, mur, plafond };
}

/** Le perso est-il sorti des blast zones ? */
export const horsBlast = (p: Vec2, stage: Stage): boolean => p.x < stage.blast.g || p.x > stage.blast.d || p.y > stage.blast.h || p.y < stage.blast.b;

/**
 * Rebord saisissable : le perso regarde le rebord (`direction` = −côté), est à moins de `portee` horizontalement et le rebord est au-dessus
 * de ses pieds d'au plus `hauteur` (jusqu'à 4 u sous ses pieds).
 */
export function rebordProche(p: Vec2, direction: -1 | 1, stage: Stage, portee: number, hauteur: number): Rebord | null {
  for (const rb of stage.rebords) {
    if (direction !== -rb.cote) continue;
    if (Math.abs(p.x - rb.x) > portee) continue;
    if ((rb.cote === 1 && p.x < rb.x) || (rb.cote === -1 && p.x > rb.x)) continue;
    const dy = rb.y - p.y;
    if (dy >= -4 && dy <= hauteur) return rb;
  }
  return null;
}

/** Sol sous un point (pour savoir si un perso au sol en marchant est encore sur quelque chose). */
export function solSous(p: Vec2, stage: Stage, traverser: boolean): Sol | null {
  for (const s of stage.sols) {
    if (s.traversable && traverser) continue;
    if (p.x >= s.x1 - EPS && p.x <= s.x2 + EPS && Math.abs(p.y - s.y) < 1e-3) return s;
  }
  return null;
}
