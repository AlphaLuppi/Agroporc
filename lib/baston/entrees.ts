/**
 * Entrées du navigateur → `EntreeFrame` quantifiée (celle qui passe sur le réseau). Clavier : directions à pleine course, `tilt` = stick à
 * 0,5, `angleWavedash` = stick à (±0,93, −0,35), l'angle de wavedash le plus long du moteur (≈ 20,6° sous l'horizontale). Manette : sticks avec une petite zone morte
 * radiale puis linéaires (pas de courbe : le moteur applique la zone morte de Melee), gâchettes analogiques (pleine course = clic
 * numérique de la GameCube). Les deux sources se cumulent. Pur : le DOM reste dans l'interface.
 */
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { quantifierGachette, quantifierStick } from "./entree";
import { lireEntreeManette, type ActionBaston, type LiaisonsBaston } from "./liaisons";

export interface ClavierBaston {
  /** `KeyboardEvent.code` des touches enfoncées (et `Souris0..2` des boutons de la souris) */
  touches: ReadonlySet<string>;
}
export interface ManetteBaston {
  axes: readonly number[];
  boutons: readonly { pressed: boolean; value: number }[];
}

export const ENTREES = {
  /** stick du clavier en demi-course */
  tilt: 0.5,
  /** angle de wavedash au clavier */
  wavedashX: 0.93,
  wavedashY: -0.35,
  /** zone morte radiale d'un stick de manette (dérive des sticks Xbox) */
  zoneMorteManette: 0.12,
  /** course d'une gâchette au-delà de laquelle elle vaut aussi un clic numérique (powershield) */
  clicGachette: 0.98,
  /** seuil d'un demi-axe pour une action à deux états */
  seuilBouton: 0.5,
} as const;

const BITS: Partial<Record<ActionBaston, number>> = {
  a: BOUTON.A, b: BOUTON.B, x: BOUTON.X, y: BOUTON.Y, z: BOUTON.Z, l: BOUTON.L, r: BOUTON.R, provocation: BOUTON.HAUT, pause: BOUTON.START,
};

const fini = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** Valeur 0..1 d'une entrée de manette (bouton : course ; demi-axe : poussée dans le bon sens). */
function valeur(m: ManetteBaston, code: string): number {
  const e = lireEntreeManette(code);
  if (!e) return 0;
  if (e.type === "bouton") {
    const b = m.boutons[e.index];
    if (!b) return 0;
    const v = Math.max(0, Math.min(1, fini(b.value)));
    return b.pressed && v === 0 ? 1 : v;
  }
  return Math.max(0, e.signe * fini(m.axes[e.index]));
}
const valeurAction = (m: ManetteBaston, codes: readonly string[]): number => codes.reduce((v, c) => Math.max(v, valeur(m, c)), 0);
const touche = (c: ClavierBaston, codes: readonly string[]): boolean => codes.some((x) => c.touches.has(x));

/** Zone morte radiale puis remise à l'échelle linéaire (direction conservée). */
function zoneMorteRadiale(x: number, y: number, z: number): [number, number] {
  const n = Math.hypot(x, y);
  if (n <= z) return [0, 0];
  const k = Math.min(1, (n - z) / (1 - z)) / n;
  return [x * k, y * k];
}

/** Stick d'une source : (x, y) dans le cercle unité, y vers le haut. */
function stickClavier(c: ClavierBaston, l: LiaisonsBaston, pre: "stick" | "c"): [number, number] {
  const t = l.touches;
  const h = touche(c, t[`${pre}Haut`]), b = touche(c, t[`${pre}Bas`]), g = touche(c, t[`${pre}Gauche`]), d = touche(c, t[`${pre}Droite`]);
  let x = (d ? 1 : 0) - (g ? 1 : 0), y = (h ? 1 : 0) - (b ? 1 : 0);
  if (pre === "stick" && touche(c, t.angleWavedash)) return [(x < 0 ? -1 : 1) * ENTREES.wavedashX, ENTREES.wavedashY];
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  if (pre === "stick" && touche(c, t.tilt)) { x *= ENTREES.tilt; y *= ENTREES.tilt; }
  return [x, y];
}
function stickManette(m: ManetteBaston, l: LiaisonsBaston, pre: "stick" | "c"): [number, number] {
  const t = l.manette;
  const x = valeurAction(m, t[`${pre}Droite`]) - valeurAction(m, t[`${pre}Gauche`]);
  const y = valeurAction(m, t[`${pre}Haut`]) - valeurAction(m, t[`${pre}Bas`]);
  return zoneMorteRadiale(x, y, ENTREES.zoneMorteManette);
}

/** Entrées du clavier et de la manette → `EntreeFrame` quantifiée. Le clavier l'emporte sur un stick qu'il pousse. */
export function entreeDepuisSources(c: ClavierBaston, m: ManetteBaston | null, l: LiaisonsBaston): EntreeFrame {
  const e = entreeNulle();
  const choisir = (pre: "stick" | "c"): [number, number] => {
    const k = stickClavier(c, l, pre);
    if (k[0] !== 0 || k[1] !== 0 || !m) return k;
    return stickManette(m, l, pre);
  };
  [e.sx, e.sy] = quantifierStick(...choisir("stick"));
  [e.cx, e.cy] = quantifierStick(...choisir("c"));
  for (const [a, bit] of Object.entries(BITS) as [ActionBaston, number][]) {
    if (touche(c, l.touches[a])) e.b |= bit;
    if (!m) continue;
    const codes = l.manette[a];
    if (a === "l" || a === "r") {
      const v = valeurAction(m, codes);
      e[a] = Math.max(e[a], quantifierGachette(v));
      if (v >= ENTREES.clicGachette) e.b |= bit;
    } else if (codes.some((code) => valeur(m, code) >= ENTREES.seuilBouton)) e.b |= bit;
  }
  // gâchette du clavier : clic numérique à pleine course
  if (e.b & BOUTON.L) e.l = Math.max(e.l, quantifierGachette(1));
  if (e.b & BOUTON.R) e.r = Math.max(e.r, quantifierGachette(1));
  return e;
}
