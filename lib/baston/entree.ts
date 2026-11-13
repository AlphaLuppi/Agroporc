/** Lecture des entrées quantifiées : zone morte, quantification, smash, fronts des boutons. */
import { FRAMES_SMASH, SEUIL_SMASH, STICK_MAX, ZONE_MORTE, type EntreeFrame } from "./contrat";

/** Valeur d'un axe entier (−80..80) normalisée −1..1, zone morte de Melee appliquée. */
export function normaliserStick(v: number): number {
  const n = Math.max(-1, Math.min(1, v / STICK_MAX));
  return Math.abs(n) < ZONE_MORTE ? 0 : n;
}

/** Stick flottant (−1..1) → entiers −80..80, borné au cercle unité, angle préservé. */
export function quantifierStick(x: number, y: number): [number, number] {
  const n = Math.hypot(x, y);
  const k = n > 1 ? 1 / n : 1;
  const q = (v: number) => Math.max(-STICK_MAX, Math.min(STICK_MAX, Math.trunc(v * k * STICK_MAX))) | 0;
  return [q(x), q(y)];
}

/** Gâchette flottante 0..1 → entier 0..140. */
export const quantifierGachette = (v: number): number => Math.max(0, Math.min(140, Math.round(v * 140)));

/**
 * Smash input sur l'axe donné (historique, la plus récente en dernier) : la valeur courante dépasse 0,8 et, au plus `FRAMES_SMASH` frames
 * plus tôt, le stick était dans la zone morte (sur cet axe).
 */
export function estSmash(hist: readonly EntreeFrame[], axe: "x" | "y"): boolean {
  const k = axe === "x" ? "sx" : "sy";
  const n = hist.length;
  if (n < 2) return false;
  const cur = hist[n - 1][k] / STICK_MAX;
  if (Math.abs(cur) < SEUIL_SMASH) return false;
  for (let i = 1; i <= FRAMES_SMASH && n - 1 - i >= 0; i++) {
    const v = hist[n - 1 - i][k] / STICK_MAX;
    if (Math.abs(v) < ZONE_MORTE) return true;
    if (Math.sign(v) !== Math.sign(cur)) return true;
  }
  return false;
}

export const tenu = (e: EntreeFrame, bouton: number): boolean => (e.b & bouton) !== 0;
export const appuye = (e: EntreeFrame, prec: EntreeFrame, bouton: number): boolean => tenu(e, bouton) && !tenu(prec, bouton);
export const relache = (e: EntreeFrame, prec: EntreeFrame, bouton: number): boolean => !tenu(e, bouton) && tenu(prec, bouton);
