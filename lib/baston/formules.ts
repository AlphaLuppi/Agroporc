/**
 * Formules de combat de Melee, reprises par Project+ (P+), réécrites à partir de SmashWiki et des documentations communautaires
 * (jamais du code de la décompilation). Toutes pures.
 */

export interface ParamsKnockback {
  /** pourcentage de la cible APRÈS les dégâts du coup */
  p: number;
  /** dégâts du coup (après staling et charge) */
  d: number;
  poids: number;
  kbg: number;
  bkb: number;
  /** set knockback (weight dependent set knockback) : > 0 remplace pourcentage et dégâts */
  wdsk: number;
  ratio?: number;
  crouchCancel?: boolean;
}

export const KB_MAX = 2500;
export const SEUIL_TUMBLE = 80;
export const FACTEUR_HITSTUN = 0.4;
export const FACTEUR_LANCEMENT = 0.03;
/** décroissance de la vitesse de knockback par frame (u/frame) */
export const DECROISSANCE_KB = 0.051;
export const HITLAG_MAX = 20;
export const DI_MAX_DEG = 18;
export const SDI_U = 6;
export const ASDI_U = 3;
export const STALE_FILE = 9;
export const STALE_FACTEURS = [0.09, 0.08, 0.07, 0.06, 0.05, 0.04, 0.03, 0.02, 0.01] as const;
export const CHARGE_MAX_FRAMES = 60;
export const CHARGE_BONUS = 0.3667;

export function knockback(k: ParamsKnockback): number {
  const echelle = 200 / (k.poids + 100);
  let base: number;
  if (k.wdsk > 0) base = (((1 + (10 * k.wdsk) / 20) * echelle * 1.4) + 18) * (k.kbg / 100) + k.bkb;
  else base = (((k.p / 10 + (k.p * k.d) / 20) * echelle * 1.4) + 18) * (k.kbg / 100) + k.bkb;
  let kb = base * (k.ratio ?? 1);
  if (k.crouchCancel) kb *= 2 / 3;
  return Math.min(kb, KB_MAX);
}

export const hitstun = (kb: number): number => Math.floor(kb * FACTEUR_HITSTUN);
export const tumble = (kb: number): boolean => kb >= SEUIL_TUMBLE;
export const vitesseLancement = (kb: number): number => kb * FACTEUR_LANCEMENT;

export function hitlag(d: number, electrique: boolean, crouchCancel = false): number {
  let h = Math.floor((d / 3 + 3) * (electrique ? 1.5 : 1));
  if (crouchCancel) h = Math.floor(h * (2 / 3));
  return Math.min(h, HITLAG_MAX);
}

/** Angle 361 (« Sakurai ») : 45° en l'air ; au sol 0° sous 32 de KB, 44° au-delà. */
export const angleSakurai = (kb: number, auSol: boolean): number => (!auSol ? 45 : kb < 32 ? 0 : 44);

/**
 * DI : l'angle de lancement (degrés) tourne d'au plus 18° selon la composante du stick perpendiculaire à la trajectoire.
 * `sx`, `sy` : stick normalisé (−1..1, zone morte déjà appliquée).
 */
export function angleApresDI(angleDeg: number, sx: number, sy: number): number {
  if (sx === 0 && sy === 0) return angleDeg;
  const a = (angleDeg * Math.PI) / 180;
  // composante du stick sur la normale à gauche de la trajectoire
  const perp = -Math.sin(a) * sx + Math.cos(a) * sy;
  const m = Math.min(1, Math.hypot(sx, sy));
  const n = Math.hypot(sx, sy) || 1;
  return angleDeg + DI_MAX_DEG * (perp / n) * m;
}

/** Déplacement de SDI (pendant le hitlag) ou d'ASDI (dernière frame), selon le stick normalisé. */
export function pousseeSdi(sx: number, sy: number, asdi: boolean): [number, number] {
  const n = Math.hypot(sx, sy);
  if (n === 0) return [0, 0];
  const u = asdi ? ASDI_U : SDI_U;
  return [(sx / n) * u, (sy / n) * u];
}

/** Facteur de staling d'un coup : 1 moins les facteurs des positions de la file (plus récente en tête) occupées par ce coup. */
export function facteurStale(coup: string, file: readonly string[]): number {
  let f = 1;
  for (let i = 0; i < Math.min(file.length, STALE_FILE); i++) if (file[i] === coup) f -= STALE_FACTEURS[i];
  return f;
}

export const multiplicateurCharge = (frames: number): number => 1 + CHARGE_BONUS * (Math.min(Math.max(frames, 0), CHARGE_MAX_FRAMES) / CHARGE_MAX_FRAMES);

/** Shieldstun de Melee : ⌊(d × analogique + 4,45) / 2,235⌋. */
export const shieldstun = (d: number, analogique: number): number => Math.floor((d * analogique + 4.45) / 2.235);

export const SHIELD = {
  sante: 60,
  regeneration: 0.07,
  usure: 0.28,
  /** frames de powershield après l'appui numérique */
  powershield: 4,
  /** frames d'étourdissement d'un shield cassé */
  cassureStun: 400,
  /** vitesse verticale du rebond d'un shield cassé (u/frame) */
  cassureVy: 2.5,
} as const;

export const TECH = {
  fenetre: 20,
  verrou: 40,
  /** frames au sol d'un missed tech avant le relevé possible */
  sol: 26,
} as const;
