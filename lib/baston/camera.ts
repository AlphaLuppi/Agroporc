/**
 * Caméra de La Baston du Midi (PUR) : comme Melee, elle cadre tous les persos vivants (marges autour du corps), zoom borné, et la suit
 * par un ressort critique. Le jeu est 2D : la caméra regarde le plan z = 0 depuis `distance` (u) sur l'axe z.
 */
import type { P2 } from "./anim";
import type { Stage } from "./stages";

export const CAMERA = {
  /** champ vertical (degrés) */
  fov: 30,
  distanceMin: 140,
  distanceMax: 520,
  /** marges autour des persos (u) : côtés, bas, haut (la tête et le pourcentage au-dessus) */
  marge: { x: 24, bas: 14, haut: 34 },
  /** raideur du suivi (1/s) */
  raideur: 6,
} as const;

export interface Cadre { x: number; y: number; distance: number }

const demiHauteur = (d: number) => d * Math.tan((CAMERA.fov * Math.PI) / 360);

/** Cadre qui contient tous les points (pieds des vivants) avec leurs marges ; distance bornée, centre gardé dans les blast zones. */
export function cadrer(points: readonly P2[], stage: Stage, aspect: number): Cadre {
  const pts = points.length ? points : [{ x: 0, y: 0 }];
  let x1 = Infinity, x2 = -Infinity, y1 = Infinity, y2 = -Infinity;
  for (const p of pts) { x1 = Math.min(x1, p.x); x2 = Math.max(x2, p.x); y1 = Math.min(y1, p.y); y2 = Math.max(y2, p.y); }
  x1 -= CAMERA.marge.x; x2 += CAMERA.marge.x; y1 -= CAMERA.marge.bas; y2 += CAMERA.marge.haut;
  const t = demiHauteur(1);
  const d = Math.max((y2 - y1) / 2 / t, (x2 - x1) / 2 / (t * aspect));
  const distance = Math.max(CAMERA.distanceMin, Math.min(CAMERA.distanceMax, d));
  const b = stage.blast;
  return {
    x: Math.max(b.g, Math.min(b.d, (x1 + x2) / 2)),
    y: Math.max(b.b, Math.min(b.h, (y1 + y2) / 2)),
    distance,
  };
}

/** Tous les points sont-ils dans le champ du cadre ? */
export function contientTout(c: Cadre, points: readonly P2[], aspect: number): boolean {
  const hh = demiHauteur(c.distance), hw = hh * aspect;
  return points.every((p) => Math.abs(p.x - c.x) <= hw + 1e-6 && Math.abs(p.y - c.y) <= hh + 1e-6);
}

/** Suit la cible par un ressort critique (sans dépassement). `v` : vitesses, modifiées en place. */
export function suivre(cur: Cadre, cible: Cadre, v: Cadre, dt: number): Cadre {
  const w = CAMERA.raideur;
  const pas = (x: number, c: number, k: keyof Cadre) => {
    const ecart = x - c;
    const tmp = (v[k] + w * ecart) * dt;
    v[k] = (v[k] - w * tmp) * Math.exp(-w * dt);
    return c + (ecart + tmp) * Math.exp(-w * dt);
  };
  return { x: pas(cur.x, cible.x, "x"), y: pas(cur.y, cible.y, "y"), distance: pas(cur.distance, cible.distance, "distance") };
}
