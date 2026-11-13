/**
 * Socle des spéciaux : contexte, comportement d'un spécial, outils partagés (apparition d'un projectile, chute spéciale, B-reverse,
 * quitter le sol). Les modules des persos (`tigre.ts`, `elsa.ts`…) déclarent leurs comportements par nom de `special` (tables des
 * persos). Vitesses non publiées : `ESTIME_*`, listées dans persos/MANQUES.md. Pur.
 */
import type { EvenementCombat } from "../combat";
import type { EvenementPerso, Lecture } from "../mouvement";
import { changerAction, persoDe, type EtatPerso } from "../perso";
import { creerProjectile, type Arsenal } from "../projectiles";
import type { Coup } from "../persos/types";
import type { Stage } from "../stages";
import { MOUV } from "../mouvement";

export interface CtxSpecial {
  ar: Arsenal;
  stage: Stage;
  ev: EvenementPerso[];
}

/** Ce que le spécial demande au moteur pour la frame. */
export interface ResultatSpecial {
  /** vitesses fixées par le spécial : ni friction, ni dérive, ni gravité */
  dirige?: boolean;
  /** la frame est tenue (charge, maintien) : `fa` n'avance pas */
  tenir?: boolean;
}

export interface Comportement {
  /**
   * Frame du spécial, avant la physique. `f` = frame jouée (`fa + 1`). Peut changer l'action (jump cancel) : le moteur la
   * traite alors comme une action ordinaire.
   */
  frame?(e: EtatPerso, l: Lecture, f: number, c: Coup, ctx: CtxSpecial): ResultatSpecial | void;
  /** Fin du coup, après l'avance de `fa` : rend vrai si le spécial gère lui-même la fin (ou la retarde). */
  fin?(e: EtatPerso, c: Coup): boolean;
  /** Une hitbox de détection a touché `vic` (prise spéciale, élan de l'uppercut). */
  saisir?(att: EtatPerso, vic: EtatPerso): void;
  /** Le perso tient `vic` (prise spéciale) : lancer, plaquage, après la résolution. */
  tenir?(att: EtatPerso, vic: EtatPerso, ev: EvenementCombat[]): void;
  /** Un coup tombe dans la fenêtre de contre. */
  contrer?(vic: EtatPerso, att: EtatPerso, ctx: CtxSpecial): void;
}

/** Marque du pris d'une prise spéciale (on ne s'en libère pas en mashant) : rangée dans `sp2` du pris. */
export const TENU_SPECIAL = 7;

/** Quitte le sol (le spécial part vers le haut). */
export function decoller(e: EtatPerso): void {
  if (e.auSol) { e.auSol = false; e.sol = -1; }
}

/** Passe en chute spéciale (sans défense jusqu'au sol), avec le landing lag de la base (LandingFallSpecial). */
export function chuteSpeciale(e: EtatPerso, cape = 0): void {
  e.coup = "";
  changerAction(e, "chuteSpeciale");
  e.lag = MOUV.atterrissageSpecial;
  e.capeChute = cape;
}

/** Fin ordinaire d'un spécial de remontée : chute spéciale en l'air, attente au sol. */
export function finRemontee(e: EtatPerso, c: Coup): boolean {
  if (e.fa < c.total) return false;
  if (e.auSol) { e.coup = ""; changerAction(e, "attente"); }
  else chuteSpeciale(e);
  return true;
}

/** Point de départ d'un projectile : devant le perso, à mi-hauteur. */
export function devant(e: EtatPerso, dx: number, hy = 0.6): { x: number; y: number } {
  const A = persoDe(e).attributs;
  return { x: e.x + e.dir * dx, y: e.y + A.hauteurEcb * hy };
}

export function tirer(ctx: CtxSpecial, e: EtatPerso, type: string, v: number, dx = 6, vy = 0, mult = 1): void {
  const p = devant(e, dx);
  creerProjectile(ctx.ar, e, type, p.x, p.y, e.dir * v, vy, mult);
}

/** Direction du stick arrondie à l'une des 8 directions (neutre : `defaut`), en radians. */
export function huitDirections(sx: number, sy: number, defaut: number): number {
  if (sx === 0 && sy === 0) return defaut;
  const a = Math.atan2(sy, sx);
  return Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
}
