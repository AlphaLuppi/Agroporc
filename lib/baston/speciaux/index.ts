/**
 * Registre des spéciaux (nom `special` des tables → comportement) et branchements dans la frame du moteur : B-reverse et wavebounce
 * génériques, frame du spécial, fin, prises spéciales tenues, réflecteurs. Pur.
 */
import { coupDe } from "../attaques";
import type { EvenementCombat } from "../combat";
import type { Lecture } from "../mouvement";
import { persoDe, type EtatPerso } from "../perso";
import { reflechir, type Arsenal } from "../projectiles";
import type { Coup } from "../persos/types";
import { B_REVERSE, FENETRE_B_REVERSE, REFLECTEURS } from "./regles";
import type { Comportement, CtxSpecial, ResultatSpecial } from "./commun";
import { SPECIAUX_TIGRE } from "./tigre";
import { SPECIAUX_ELSA } from "./elsa";
import { SPECIAUX_MIJOTE } from "./mijote";
import { SPECIAUX_DURIF } from "./durif";
import { SPECIAUX_TREFLE } from "./trefle";
import { SPECIAUX_MACRON } from "./macron";

export type { CtxSpecial } from "./commun";

export const SPECIAUX: Readonly<Record<string, Comportement>> = {
  ...SPECIAUX_TIGRE, ...SPECIAUX_ELSA, ...SPECIAUX_MIJOTE, ...SPECIAUX_DURIF, ...SPECIAUX_TREFLE, ...SPECIAUX_MACRON,
};

const signe = (v: number): -1 | 0 | 1 => (v > 0 ? 1 : v < 0 ? -1 : 0);

export function comportementDe(e: EtatPerso): { c: Coup; k: Comportement } | null {
  if (e.action !== "coup") return null;
  const c = coupDe(e);
  if (!c?.special) return null;
  const k = SPECIAUX[c.special];
  return k ? { c, k } : null;
}

/** Frame d'un spécial (avant la physique) : B-reverse puis comportement du perso. */
export function pasSpecial(e: EtatPerso, l: Lecture, ctx: CtxSpecial): ResultatSpecial {
  const f = e.fa + 1;
  // B-reverse (et wavebounce après un turnaround B) : stick écrasé vers l'arrière dans les premières frames
  if (B_REVERSE.has(e.coup) && !e.bRev && f <= FENETRE_B_REVERSE && l.smashX && signe(l.sx) === -e.dir) {
    e.dir = -e.dir as 1 | -1;
    e.vx = -e.vx;
    e.bRev = true;
  }
  const s = comportementDe(e);
  return s?.k.frame?.(e, l, f, s.c, ctx) ?? {};
}

/** Fin du spécial après l'avance de `fa` : rend vrai si le spécial l'a gérée. */
export function finirSpecial(e: EtatPerso): boolean {
  const s = comportementDe(e);
  return !!s?.k.fin?.(e, s.c);
}

export function saisieSpeciale(att: EtatPerso, vic: EtatPerso): void {
  comportementDe(att)?.k.saisir?.(att, vic);
}

export function contreSpecial(vic: EtatPerso, att: EtatPerso, ctx: CtxSpecial): void {
  comportementDe(vic)?.k.contrer?.(vic, att, ctx);
}

/** Prises spéciales tenues : lancers et plaquages, après la résolution des coups et des prises. */
export function pasPrisesSpeciales(persos: readonly EtatPerso[], ev: EvenementCombat[]): void {
  const par = new Map(persos.map((e) => [e.port, e]));
  for (const a of [...persos].sort((x, y) => x.port - y.port)) {
    const s = comportementDe(a);
    if (!s?.k.tenir || a.tient < 0) continue;
    const v = par.get(a.tient);
    if (v) s.k.tenir(a, v, ev);
  }
}

/** Le preneur tient-il sa victime par une prise spéciale ? */
export const tientParSpecial = (a: EtatPerso): boolean => a.tient >= 0 && !!comportementDe(a)?.k.tenir && a.sp2 === 1;

/** Réflecteurs : un projectile d'un autre qui entre dans la zone d'un réflecteur actif repart vers son lanceur. */
export function reflecteurs(persos: readonly EtatPerso[], ar: Arsenal): void {
  for (const e of [...persos].sort((x, y) => x.port - y.port)) {
    const s = comportementDe(e);
    const r = s?.c.special ? REFLECTEURS[s.c.special] : undefined;
    if (!r || e.hitlag > 0) continue;
    const cy = e.y + persoDe(e).attributs.hauteurEcb * 0.5;
    for (const p of ar.projectiles) {
      if (p.port === e.port || p.fini || Math.hypot(p.x - e.x, p.y - cy) > r) continue;
      reflechir(p, e);
    }
  }
}
