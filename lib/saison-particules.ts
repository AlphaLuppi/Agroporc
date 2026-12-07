/**
 * Moteur de particules des saisons : logique PURE (création, mouvement, recyclage, nombre), sans
 * DOM ni canvas. Le composant app/components/SaisonAmbiance.tsx s'occupe du rendu 2D et appelle
 * `avancer` à chaque image. Testé dans lib/saison-particules.test.ts.
 *
 * Repère : x vers la droite, y vers le BAS (comme un canvas). Une particule « tombe » quand vy > 0,
 * « monte » quand vy < 0 (poussière dorée de l'été).
 */
import type { GenreParticule, ParamsParticules } from "./saison-config";

/** Rayon d'influence du curseur (px) et poussée appliquée aux particules qui s'en approchent. */
export const RAYON_SOURIS = 110;
const POUSSEE_SOURIS = 520;

/** Une particule en vol. `vitOsc` / `ampOsc` / `phase` pilotent le balancement ; `prof` = parallaxe (0 = loin, 1 = près). */
export interface Particule {
  genre: GenreParticule;
  x: number;
  y: number;
  vy: number;
  r: number;
  rot: number;
  rotV: number;
  phase: number;
  vitOsc: number;
  ampOsc: number;
  prof: number;
  teinte: string;
}

/**
 * Nombre de particules selon la surface de l'écran, avec moins sur mobile. Base calée sur une
 * référence 1280×800, bornée pour ne jamais noyer un petit écran ni surcharger un grand.
 */
export function nombreParticules(w: number, h: number, densite: number, mobile: boolean): number {
  const ref = (w * h) / (1280 * 800);
  const base = mobile ? 34 : 90;
  const max = mobile ? 60 : 180;
  return Math.max(12, Math.min(max, Math.round(base * ref * densite)));
}

/** Tire un nombre dans [a, b] avec le générateur fourni (Math.random en vrai, déterministe en test). */
function entre(a: number, b: number, alea: () => number): number {
  return a + (b - a) * alea();
}

/**
 * Crée une particule. `repartie` = true : position de départ répartie sur tout l'écran (premier
 * remplissage) ; false : juste au bord d'où elle entre (recyclage), pour ne pas « apparaître » au milieu.
 */
export function creerParticule(
  w: number,
  h: number,
  params: ParamsParticules,
  teintes: string[],
  alea: () => number,
  repartie: boolean,
): Particule {
  // Genre : principal, ou secondaire minoritaire (halloween : quelques feuilles).
  const sec = params.secondaire;
  const estSec = sec != null && alea() < sec.part;
  const genre = estSec ? sec!.genre : params.genre;
  const [tmin, tmax] = estSec ? sec!.taille : params.taille;
  const r = entre(tmin, tmax, alea);
  const prof = entre(0.35, 1, alea); // les plus « proches » tombent plus vite et plus gros
  const vy = entre(params.vitesseY[0], params.vitesseY[1], alea) * (0.6 + 0.6 * prof);
  const marge = r + 12;
  // Point de départ : réparti partout, ou au bord d'entrée (en haut si ça tombe, en bas si ça monte).
  const y = repartie ? entre(-marge, h + marge, alea) : vy >= 0 ? -marge : h + marge;
  return {
    genre,
    x: entre(0, w, alea),
    y,
    vy,
    r,
    rot: entre(0, Math.PI * 2, alea),
    rotV: params.rotation === 0 ? 0 : entre(-params.rotation, params.rotation, alea),
    phase: entre(0, Math.PI * 2, alea),
    vitOsc: (Math.PI * 2) / entre(params.periode[0], params.periode[1], alea),
    ampOsc: params.oscillation * (0.5 + 0.5 * prof),
    prof,
    teinte: teintes[Math.floor(alea() * teintes.length)] ?? teintes[0],
  };
}

/** Contexte d'une image : taille de la vue, vent de la souris, position du curseur, poussée du défilement. */
export interface ContexteAvance {
  w: number;
  h: number;
  /** Vent horizontal (px/s) induit par le déplacement de la souris. */
  ventX: number;
  /** Position du curseur et s'il est actif (sur la page) : les particules s'en écartent. */
  souris: { x: number; y: number; actif: boolean };
  /** Poussée verticale (px/s) induite par le défilement, qui s'estompe toute seule côté composant. */
  defilement: number;
  alea: () => number;
}

/**
 * Avance une particule d'un pas `dt` (s) : chute/montée, balancement, vent, évitement du curseur,
 * rotation, puis recyclage quand elle sort de l'écran. Mute la particule (pas d'allocation).
 */
export function avancer(p: Particule, dt: number, c: ContexteAvance): void {
  p.phase += dt * p.vitOsc;
  // Balancement horizontal + vent (plus fort sur les particules « proches ») + défilement.
  const parallaxe = 0.4 + 0.6 * p.prof;
  let dx = (Math.cos(p.phase) * p.ampOsc * p.vitOsc + c.ventX * parallaxe) * dt;
  let dy = (p.vy + c.defilement * parallaxe) * dt;

  // Évitement du curseur : poussée radiale qui décroît avec la distance.
  if (c.souris.actif) {
    const ex = p.x - c.souris.x;
    const ey = p.y - c.souris.y;
    const d2 = ex * ex + ey * ey;
    if (d2 < RAYON_SOURIS * RAYON_SOURIS) {
      const d = Math.sqrt(d2) || 1;
      const f = (1 - d / RAYON_SOURIS) * POUSSEE_SOURIS * dt;
      dx += (ex / d) * f;
      dy += (ey / d) * f;
    }
  }

  p.x += dx;
  p.y += dy;
  p.rot += p.rotV * dt;

  // Recyclage : sortie par le bas/haut → réapparition au bord d'entrée ; débordement latéral → bouclage.
  const marge = p.r + 14;
  if (p.vy >= 0 && p.y - marge > c.h) {
    p.y = -marge;
    p.x = c.alea() * c.w;
  } else if (p.vy < 0 && p.y + marge < 0) {
    p.y = c.h + marge;
    p.x = c.alea() * c.w;
  }
  if (p.x < -marge) p.x = c.w + marge;
  else if (p.x > c.w + marge) p.x = -marge;
}
