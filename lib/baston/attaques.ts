/**
 * Lancement et déroulé des coups depuis les entrées : jabs (et leurs enchaînements), tilts, smashes (A + stick écrasé ou C-stick) et leur
 * charge, attaque en course, aériens (A ou C-stick), spéciaux (B), IASA, autocancel, L-cancel automatique à l'atterrissage. Pur.
 */
import { multiplicateurCharge } from "./formules";
import type { Lecture } from "./mouvement";
import { AU_SOL_ACTIONNABLE, EN_AIR_ACTIONNABLE, changerAction, persoDe, type EtatPerso } from "./perso";
import { AERIENS, type Coup, type Hitbox, type IdCoup } from "./persos/types";
import { B_REVERSE, CHARGE_SPECIALE, DETECTION } from "./speciaux/regles";

/** frames d'un rebond après un clank (estimé) */
export const REBOND_FRAMES = 15;

const signe = (v: number): -1 | 0 | 1 => (v > 0 ? 1 : v < 0 ? -1 : 0);

/**
 * Coup en cours. `e.coup` vaut l'identifiant du coup, ou `base:suite` pour un coup enchaîné d'un spécial (`sideB:S2Hi`) et
 * `base:riposte` pour la riposte d'une parade.
 */
export function coupDe(e: EtatPerso): Coup | undefined {
  if (!e.coup) return undefined;
  const i = e.coup.indexOf(":");
  const c = (persoDe(e).coups as Record<string, Coup | undefined>)[i < 0 ? e.coup : e.coup.slice(0, i)];
  if (i < 0 || !c) return c;
  const suite = e.coup.slice(i + 1);
  return suite === "riposte" ? c.contre?.riposte : c.suites?.[suite];
}

/** Identifiant du coup de base (sans la suite). */
export const coupBase = (id: string): string => (id.includes(":") ? id.slice(0, id.indexOf(":")) : id);

export const estAerien = (id: string): boolean => (AERIENS as readonly string[]).includes(id);

/** Passe à une suite du même coup (enchaînement, riposte) : nouvelle instance, frames repartent de zéro. */
export function enchainerCoup(e: EtatPerso, id: string): void {
  changerAction(e, "coup");
  e.coup = id;
  e.instance++;
  e.touches = "";
}

/** Lance un coup : action "coup", nouvelle instance (les touches repartent de zéro). */
export function lancerCoup(e: EtatPerso, id: IdCoup, dir?: 1 | -1): void {
  if (dir) e.dir = dir;
  changerAction(e, "coup");
  e.coup = id;
  e.charge = 0;
  e.instance++;
  e.touches = "";
  e.sp1 = 0; e.sp2 = 0; e.bRev = false;
}

/** Le coup en cours est-il interruptible (IASA atteint) ? */
export function iasaAtteint(e: EtatPerso): boolean {
  const c = coupDe(e);
  return !!c && c.iasa !== undefined && e.fa + 1 >= c.iasa;
}

/** Choix du spécial selon le stick (B). */
function special(l: Lecture, air: boolean): { id: IdCoup; dir?: 1 | -1 } {
  const ax = Math.abs(l.sx), ay = Math.abs(l.sy);
  const suffixe = air ? "Air" : "";
  // B haut prioritaire en diagonale : dès ~30° au-dessus de l'horizontale (up + côté + B sort le B haut)
  if (l.sy > 0 && ay >= ax * 0.6) return { id: ("upB" + suffixe) as IdCoup };
  if (ay > ax && l.sy < 0) return { id: ("downB" + suffixe) as IdCoup };
  if (ax > 0) return { id: ("sideB" + suffixe) as IdCoup, dir: signe(l.sx) as 1 | -1 };
  return { id: ("neutralB" + suffixe) as IdCoup };
}

/** Lance un spécial ; neutre et bas : se retourne si le stick est vers l'arrière (turnaround B, base du wavebounce). */
function lancerSpecial(e: EtatPerso, l: Lecture, air: boolean): void {
  const s = special(l, air);
  const vx = e.vx;
  lancerCoup(e, s.id, s.dir);
  e.vx = vx;
  // turnaround B : stick vers l'arrière à la frame précédente, revenu au neutre à l'appui
  if (B_REVERSE.has(s.id) && (signe(l.sx) === -e.dir || (l.sx === 0 && signe(l.sxPrec) === -e.dir))) e.dir = -e.dir as 1 | -1;
}

/** Aérien selon une direction (stick ou C-stick) et l'orientation. */
function aerien(x: number, y: number, dir: 1 | -1): IdCoup {
  if (x === 0 && y === 0) return "nair";
  if (Math.abs(y) >= Math.abs(x)) return y > 0 ? "uair" : "dair";
  return signe(x) === dir ? "fair" : "bair";
}

/**
 * Lance un coup si les entrées le demandent depuis un état qui a la main. Rend vrai si un coup part.
 * Jab : A sans direction ; tilt : A + stick non écrasé ; smash : A + stick écrasé, ou C-stick au sol ; attaque en course : A en dash / course.
 */
export function deciderAttaque(e: EtatPerso, l: Lecture): boolean {
  const p = persoDe(e);
  const a = e.action;
  const enCoupInterruptible = a === "coup" && iasaAtteint(e);
  const solActionnable = (e.auSol && (AU_SOL_ACTIONNABLE.has(a) || enCoupInterruptible)) || a === "jumpSquat";
  const airActionnable = !e.auSol && (EN_AIR_ACTIONNABLE.has(a) || (a === "tumble" && e.hitstun === 0) || enCoupInterruptible);

  // enchaînement des jabs : A pendant le jab, après ses hitboxes
  if (a === "coup" && l.a && (e.coup === "jab1" || e.coup === "jab2")) {
    const c = coupDe(e)!;
    const fin = Math.max(0, ...c.hitboxes.map((h) => h.fin));
    if (e.fa + 1 > fin) {
      const suivant: IdCoup | undefined = e.coup === "jab1" ? (p.coups.jab2 ? "jab2" : undefined) : p.coups.jab3 ? "jab3" : p.coups.jabRapide ? "jabRapide" : undefined;
      if (suivant) { lancerCoup(e, suivant); return true; }
    }
  }

  if (solActionnable) {
    // up smash depuis le jump squat (C-stick haut ou A + haut écrasé)
    const cSmash = l.cSmashX || l.cSmashY;
    if (l.b && a !== "jumpSquat") {
      lancerSpecial(e, l, false);
      return true;
    }
    if (cSmash && e.auSol) {
      if (Math.abs(l.cy) > Math.abs(l.cx)) lancerCoup(e, l.cy > 0 ? "usmash" : "dsmash");
      else lancerCoup(e, "fsmash", signe(l.cx) as 1 | -1);
      return true;
    }
    if (l.z && a !== "jumpSquat") {
      lancerCoup(e, a === "dash" || a === "course" ? "dashGrab" : "grab");
      return true;
    }
    if (!l.a) return false;
    if (a === "jumpSquat") {
      if (l.smashY && l.sy > 0) { lancerCoup(e, "usmash"); return true; }
      return false;
    }
    if (a === "dash" || a === "course") {
      if (l.smashY && l.sy > 0) { lancerCoup(e, "usmash"); return true; }
      lancerCoup(e, "dash");
      return true;
    }
    const ax = Math.abs(l.sx), ay = Math.abs(l.sy);
    if (l.smashY && ay >= ax && ay > 0) { lancerCoup(e, l.sy > 0 ? "usmash" : "dsmash"); return true; }
    if (l.smashX && ax > ay) { lancerCoup(e, "fsmash", signe(l.sx) as 1 | -1); return true; }
    if (ay >= ax && ay > 0) { lancerCoup(e, l.sy > 0 ? "utilt" : "dtilt"); return true; }
    if (ax > 0) { lancerCoup(e, "ftilt", signe(l.sx) as 1 | -1); return true; }
    lancerCoup(e, "jab1");
    return true;
  }

  if (airActionnable) {
    if (l.b) {
      lancerSpecial(e, l, true);
      return true;
    }
    // grappin (chaîne du passe-plat) : Z en l'air
    if (l.z && p.coups.grab.special === "grappin") {
      lancerCoup(e, "grab");
      return true;
    }
    if (l.cSmashX || l.cSmashY) {
      lancerCoup(e, aerien(l.cx, l.cy, e.dir));
      return true;
    }
    if (l.a) {
      lancerCoup(e, aerien(l.sx, l.sy, e.dir));
      return true;
    }
  }
  return false;
}

/**
 * Charge d'un smash : tenue sur la frame `charge` tant que A (ou le C-stick) est tenu, 60 frames au plus.
 * Rend vrai si la frame est tenue (le coup n'avance pas).
 */
export function tenirCharge(e: EtatPerso, l: Lecture): boolean {
  const c = coupDe(e);
  if (!c || c.charge === undefined) return false;
  const tenuA = l.aTenu || l.cx !== 0 || l.cy !== 0;
  if (e.fa + 1 === c.charge && tenuA && e.charge < 60) {
    e.charge++;
    return true;
  }
  return false;
}

/** Fin du coup : retour à l'attente au sol, à la chute en l'air. Appelé après l'avance de la frame. */
export function finirCoup(e: EtatPerso): void {
  const c = coupDe(e);
  if (!c) return;
  if (e.fa >= c.total) {
    e.coup = "";
    changerAction(e, e.auSol ? "attente" : "chute");
  }
}

/** Landing lag d'un aérien qui atterrit : L-cancel automatique, autocancel. */
export function lagAtterrissageCoup(e: EtatPerso): number | null {
  const c = coupDe(e);
  if (!c) return null;
  const A = persoDe(e).attributs;
  if (estAerien(c.id)) {
    const f = e.fa + 1;
    if ((c.autoCancel ?? []).some(([a, b]) => f >= a && f <= b)) return A.landingLagVide;
    return c.landingLag ?? A.landingLagVide;
  }
  return A.landingLagVide;
}

/** Une hitbox active, placée dans le monde. */
export interface HitboxMonde {
  port: number;
  h: Hitbox;
  x: number; y: number;
  /** multiplicateur de dégâts (charge) */
  mult: number;
  /** dégâts en plus au shield (coup chargé) */
  bonusShield?: number;
  /** hitbox de détection d'une prise spéciale : elle saisit au lieu de frapper */
  detection?: boolean;
}

/**
 * Hitboxes actives du coup, placées selon la position et l'orientation du perso. Lues APRÈS le pas du perso : la frame jouée est `fa`.
 */
export function hitboxesActives(e: EtatPerso): HitboxMonde[] {
  if (e.action !== "coup" || e.gele) return [];
  const c = coupDe(e);
  if (!c) return [];
  const f = e.fa;
  let mult = c.charge !== undefined ? multiplicateurCharge(e.charge) : 1;
  let bonusShield = 0;
  const cs = c.special ? CHARGE_SPECIALE[c.special] : undefined;
  if (cs) { const k = Math.min(1, e.charge / cs.max); mult = 1 + cs.degats * k; bonusShield = cs.shield * k; }
  const det = c.special && !e.coup.includes(":") ? DETECTION[c.special] : undefined;
  const enDetection = !!det && e.sp2 === 0 && f >= det.debut && f <= det.fin;
  const out: HitboxMonde[] = [];
  if (enDetection && det.synth) {
    const s = det.synth;
    const h: Hitbox = { id: 0, debut: det.debut, fin: det.fin, os: "mainD", x: s.x, y: s.y, rayon: s.rayon, degats: 0, angle: 361, bkb: 0, kbg: 0, wdsk: 0, effet: "normal", sansClank: true };
    return [{ port: e.port, h, x: e.x + s.x * e.dir, y: e.y + s.y, mult: 1, detection: true }];
  }
  for (const h of c.hitboxes) {
    if (f < h.debut || f > h.fin) continue;
    out.push({ port: e.port, h, x: e.x + h.x * e.dir, y: e.y + h.y, mult, bonusShield, detection: enDetection || undefined });
  }
  return out;
}

/** Le perso est-il intangible à la frame jouée (compteur, ou fenêtre d'intangibilité du coup, frame `fa` après le pas) ? */
export function estIntangible(e: EtatPerso): boolean {
  if (e.intangible > 0 || e.invincible > 0) return true;
  if (e.action === "coup") {
    const c = coupDe(e);
    const f = e.fa;
    if (c?.intangible?.some(([a, b]) => f >= a && f <= b)) return true;
  }
  return false;
}
