/**
 * Moteur des particules de saison (neige, pétales, poussière dorée, feuilles, chauves-souris).
 * PUR : ni DOM ni horloge, hasard injecté (`alea`) ; le composant
 * app/components/saisons/ParticulesSaison.tsx le fait tourner et lib/saisons/dessins.ts dessine.
 *
 * Unités : pixels CSS et secondes. Chaque particule a une profondeur `z` (0,55 à 1) : plus elle
 * est « loin », plus elle est petite, lente et peu sensible au vent, à la souris et au défilement.
 */
import type { ConfigSaison, GenreParticule } from "./config";

export interface Particule {
  genre: GenreParticule;
  /** Index du mélange (config) d'où vient la particule, et teinte tirée dans sa palette (0..1). */
  melange: number;
  teinte: number;
  x: number;
  y: number;
  /** Vitesse propre (px/s) : chute, montée ou vol, hors vent et oscillation. */
  vx: number;
  vy: number;
  /** Poussée reçue (souris, défilement), qui s'amortit. */
  px: number;
  py: number;
  z: number;
  /** Taille de base (px, déjà multipliée par z). */
  taille: number;
  angle: number;
  vAngle: number;
  /** Oscillation latérale : phase (rad), pulsation (rad/s), amplitude (px). */
  phase: number;
  omega: number;
  amplitude: number;
}

/** Ce que le monde extérieur fait subir à l'essaim à chaque image. */
export interface Entrees {
  /** Vent horizontal (px/s), nourri par les mouvements de la souris. */
  vent: number;
  /** Position du pointeur (px de la fenêtre), null s'il est hors de la page ou sur un écran tactile. */
  curseur: { x: number; y: number } | null;
  /** Pixels défilés depuis l'image précédente (positif = la page descend). */
  defilement: number;
}

export interface Essaim {
  particules: Particule[];
  largeur: number;
  hauteur: number;
  /** Temps écoulé (s) : phase des oscillations. */
  t: number;
}

/** Comportement propre à chaque genre ; toutes les vitesses sont à profondeur z = 1. */
interface Comportement {
  /** Vitesse verticale propre (px/s), tirée entre min et max ; négative = monte. */
  vy: [number, number];
  /** Vitesse horizontale propre (px/s), signe tiré au hasard si `deuxSens`. */
  vx: [number, number];
  deuxSens?: boolean;
  taille: [number, number];
  /** Oscillation latérale : amplitude (px) et fréquence (Hz). */
  amplitude: [number, number];
  frequence: [number, number];
  /** Rotation propre (rad/s), signe au hasard. */
  rotation: [number, number];
  /** Part du vent subie (1 = emportée comme l'air, 0 = insensible). */
  prise: number;
}

export const COMPORTEMENTS: Record<GenreParticule, Comportement> = {
  flocon: { vy: [26, 62], vx: [-4, 4], taille: [1.6, 4.8], amplitude: [8, 22], frequence: [0.15, 0.4], rotation: [0.1, 0.6], prise: 0.9 },
  petale: { vy: [24, 48], vx: [-6, 10], taille: [5.5, 10], amplitude: [18, 40], frequence: [0.2, 0.45], rotation: [0.8, 2.2], prise: 1 },
  poussiere: { vy: [-22, -7], vx: [-3, 3], taille: [1.1, 3.2], amplitude: [6, 16], frequence: [0.08, 0.25], rotation: [0, 0], prise: 0.6 },
  feuille: { vy: [38, 74], vx: [-8, 8], taille: [9, 17], amplitude: [26, 60], frequence: [0.18, 0.38], rotation: [1.2, 3], prise: 0.85 },
  "chauve-souris": { vy: [-6, 6], vx: [45, 105], deuxSens: true, taille: [13, 21], amplitude: [14, 34], frequence: [0.3, 0.7], rotation: [0, 0], prise: 0.35 },
};

/** Rayon (px) autour du curseur dans lequel les particules s'écartent, et force de l'écart (px/s²). */
export const RAYON_CURSEUR = 110;
const FORCE_CURSEUR = 900;
/** Amortissement des poussées (s⁻¹) et plafond de leur vitesse (px/s). */
const AMORTI = 2.2;
const POUSSEE_MAX = 260;
/** Part du défilement reportée sur la position (parallaxe légère) et en poussée. */
export const PARALLAXE_DEFILEMENT = 0.22;
const POUSSEE_DEFILEMENT = 6;
/** Marge hors écran (px) où une particule renaît. */
const MARGE = 30;

const entre = (alea: () => number, [a, b]: readonly [number, number]) => a + (b - a) * alea();

/** Écran « mobile » : étroit ou tactile ; il garde moins de particules. */
export function estMobile(largeur: number, tactile: boolean): boolean {
  return tactile || largeur < 768;
}

/**
 * Nombre de particules pour un écran : densité × surface, plafonné à `max`, et sur mobile à 60 %
 * de la densité et à la moitié du plafond. Au moins 4 (une saison se voit toujours un peu).
 */
export function nombreParticules(largeur: number, hauteur: number, cfg: ConfigSaison["particules"], mobile: boolean): number {
  const brut = (largeur * hauteur / 1e6) * cfg.densite * (mobile ? 0.6 : 1);
  const plafond = mobile ? Math.ceil(cfg.max / 2) : cfg.max;
  return Math.max(4, Math.min(plafond, Math.round(brut)));
}

/** Tire le mélange d'une nouvelle particule selon les parts de la config. */
function tirerMelange(melange: ConfigSaison["particules"]["melange"], alea: () => number): number {
  const total = melange.reduce((s, m) => s + m.part, 0);
  let r = alea() * total;
  for (let i = 0; i < melange.length; i++) {
    r -= melange[i].part;
    if (r < 0) return i;
  }
  return melange.length - 1;
}

/** Une particule neuve ; `partout` : n'importe où à l'écran (création), sinon à son bord d'entrée. */
export function creerParticule(
  cfg: ConfigSaison["particules"], largeur: number, hauteur: number, alea: () => number, partout: boolean,
): Particule {
  const melange = tirerMelange(cfg.melange, alea);
  const genre = cfg.melange[melange].genre;
  const c = COMPORTEMENTS[genre];
  const z = 0.55 + 0.45 * alea();
  const signe = alea() < 0.5 ? -1 : 1;
  const vx = entre(alea, c.vx) * (c.deuxSens ? signe : 1) * z;
  const vy = entre(alea, c.vy) * z;
  const p: Particule = {
    genre, melange, teinte: alea(),
    x: alea() * largeur, y: alea() * hauteur,
    vx, vy, px: 0, py: 0, z,
    taille: entre(alea, c.taille) * z,
    angle: alea() * Math.PI * 2,
    vAngle: entre(alea, c.rotation) * (alea() < 0.5 ? -1 : 1),
    phase: alea() * Math.PI * 2,
    omega: entre(alea, c.frequence) * Math.PI * 2,
    amplitude: entre(alea, c.amplitude) * z,
  };
  if (!partout) placerAuBord(p, largeur, hauteur, alea);
  return p;
}

/** Remet une particule sortie à son bord d'entrée : en haut si elle tombe, en bas si elle monte, sur le côté si elle vole. */
function placerAuBord(p: Particule, largeur: number, hauteur: number, alea: () => number) {
  p.px = 0; p.py = 0;
  if (p.genre === "chauve-souris") {
    p.x = p.vx > 0 ? -MARGE : largeur + MARGE;
    p.y = hauteur * (0.08 + 0.7 * alea());
    return;
  }
  p.x = alea() * largeur;
  p.y = p.vy >= 0 ? -MARGE * (0.3 + alea()) : hauteur + MARGE * (0.3 + alea());
}

export function creerEssaim(
  cfg: ConfigSaison["particules"], largeur: number, hauteur: number, nombre: number, alea: () => number,
): Essaim {
  return {
    particules: Array.from({ length: nombre }, () => creerParticule(cfg, largeur, hauteur, alea, true)),
    largeur, hauteur, t: 0,
  };
}

/** Nouvelle taille d'écran : positions remises à l'échelle, particules ajoutées ou retirées pour viser `nombre`. */
export function redimensionner(
  e: Essaim, cfg: ConfigSaison["particules"], largeur: number, hauteur: number, nombre: number, alea: () => number,
): void {
  const kx = e.largeur > 0 ? largeur / e.largeur : 1, ky = e.hauteur > 0 ? hauteur / e.hauteur : 1;
  for (const p of e.particules) { p.x *= kx; p.y *= ky; }
  e.largeur = largeur;
  e.hauteur = hauteur;
  if (e.particules.length > nombre) e.particules.length = nombre;
  while (e.particules.length < nombre) e.particules.push(creerParticule(cfg, largeur, hauteur, alea, true));
}

/**
 * Avance l'essaim de `dt` secondes : vitesse propre + oscillation + vent, écart autour du curseur,
 * parallaxe du défilement, puis renaissance au bord des particules sorties.
 */
export function avancer(e: Essaim, dt: number, entrees: Entrees, alea: () => number): void {
  e.t += dt;
  const { largeur: w, hauteur: h } = e;
  const amorti = Math.exp(-AMORTI * dt);
  const c2 = RAYON_CURSEUR * RAYON_CURSEUR;
  for (const p of e.particules) {
    const c = COMPORTEMENTS[p.genre];
    // Écart autour du curseur : poussée radiale, plus forte au centre, pondérée par la profondeur.
    if (entrees.curseur) {
      const dx = p.x - entrees.curseur.x, dy = p.y - entrees.curseur.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < c2 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const f = (1 - d / RAYON_CURSEUR) * FORCE_CURSEUR * p.z * dt;
        p.px += (dx / d) * f;
        p.py += (dy / d) * f;
      }
    }
    // Défilement : la page monte, les particules suivent un peu (parallaxe) et reçoivent une pichenette.
    if (entrees.defilement !== 0) {
      p.y -= entrees.defilement * PARALLAXE_DEFILEMENT * p.z;
      p.py -= entrees.defilement * POUSSEE_DEFILEMENT * p.z;
      // … et tourne un peu plus vite un instant (la rotation revient ensuite à sa vitesse propre).
      p.vAngle += Math.min(1.5, Math.abs(entrees.defilement) * 0.01) * (p.vAngle >= 0 ? 1 : -1);
    }
    const n = Math.hypot(p.px, p.py);
    if (n > POUSSEE_MAX) { p.px *= POUSSEE_MAX / n; p.py *= POUSSEE_MAX / n; }
    // Oscillation latérale : dérivée d'un sinus d'amplitude `amplitude` (px).
    const oscillation = Math.cos(p.phase + e.t * p.omega) * p.amplitude * p.omega;
    p.x += (p.vx + oscillation + entrees.vent * c.prise * p.z + p.px) * dt;
    p.y += (p.vy + p.py) * dt;
    p.px *= amorti;
    p.py *= amorti;
    // La rotation propre revient à sa valeur de départ après une pichenette du défilement.
    p.angle += p.vAngle * dt;
    if (c.rotation[1] > 0) {
      const base = Math.max(c.rotation[0], Math.min(c.rotation[1], Math.abs(p.vAngle)));
      p.vAngle = Math.sign(p.vAngle || 1) * (base + (Math.abs(p.vAngle) - base) * amorti);
    }
    // Sorties : renaissance au bord d'entrée ; sur les côtés, on repasse de l'autre côté.
    if (p.genre === "chauve-souris") {
      if ((p.vx > 0 && p.x > w + MARGE) || (p.vx < 0 && p.x < -MARGE) || p.y < -MARGE * 3 || p.y > h + MARGE * 3) {
        placerAuBord(p, w, h, alea);
      }
      continue;
    }
    if (p.x < -MARGE) p.x += w + 2 * MARGE;
    else if (p.x > w + MARGE) p.x -= w + 2 * MARGE;
    if ((p.vy >= 0 && p.y > h + MARGE) || (p.vy < 0 && p.y < -MARGE)) placerAuBord(p, w, h, alea);
    // Remontée par le défilement (ou poussée) très au-delà de son bord d'entrée : elle y est replacée.
    else if (p.vy >= 0 && p.y < -MARGE * 4) p.y = -MARGE;
    else if (p.vy < 0 && p.y > h + MARGE * 4) p.y = h + MARGE;
  }
}

/** Vent nourri par la souris : suit une part de la vitesse horizontale du pointeur, retombe en ~1 s. */
export const VENT = {
  /** Part de la vitesse du pointeur (px/s) transmise au vent. */
  part: 0.18,
  /** Vent maximal (px/s). */
  max: 160,
  /** Retour au calme (s⁻¹). */
  retour: 1.1,
} as const;

/** Nouveau vent après `dt` s, le pointeur ayant parcouru `dxPointeur` px pendant ce temps. */
export function majVent(vent: number, dxPointeur: number, dt: number): number {
  if (dt <= 0) return vent;
  const cible = Math.max(-VENT.max, Math.min(VENT.max, (dxPointeur / dt) * VENT.part));
  // Le pointeur pousse vite (vers la cible), le calme revient lentement (vers 0).
  const k = dxPointeur !== 0 ? 1 - Math.exp(-6 * dt) : 0;
  const v = vent + (cible - vent) * k;
  return v * Math.exp(-VENT.retour * dt);
}

/** Générateur déterministe (mulberry32), pour les tests et la vidéo de démonstration. */
export function aleaGraine(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
