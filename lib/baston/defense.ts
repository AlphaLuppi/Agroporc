/**
 * Défense (Melee / P+) : shield analogique (L / R numériques ou gâchette), usure et régénération, shield drop sur plateforme traversable,
 * powershield (4 premières frames d'un shield numérique : projectile réfléchi, aucun dégât au shield), shieldstun, shield push,
 * shield break, et options depuis le shield : roulade, esquive (intangibilité de la base), saut, prise. Pur.
 */
import { SHIELD, shieldstun as calculShieldstun } from "./formules";
import { demarrerSaut, type EvenementPerso, type Lecture } from "./mouvement";
import { changerAction, persoDe, type EtatPerso } from "./perso";
import type { Stage } from "./stages";
import { lancerCoup } from "./attaques";

export const DEFENSE = {
  /** frames de relâchement du shield (Melee : 15) */
  relache: 15,
  /** distance parcourue par une roulade (estimé) */
  distanceRoulade: 32,
  /** frames d'étourdissement d'un shield cassé */
  etourdi: SHIELD.cassureStun,
  /** shield push : vitesse = (dégâts × 0,195 + 1) × facteur analogique × 0,6 (estimé, d'après la doc de Melee) */
  poussee: (d: number, analog: number) => (d * 0.195 + 1) * 0.6 * analog,
} as const;

const SHIELD_ACTIONS = new Set(["shield", "shieldStun"]);
export const enShield = (e: EtatPerso): boolean => SHIELD_ACTIONS.has(e.action);

/** Powershield : shield numérique levé depuis moins de 4 frames. */
export const powershield = (e: EtatPerso): boolean => e.action === "shield" && e.sp1 === 1 && e.fa < SHIELD.powershield;

/** Centre et rayon de la bulle de shield (le rayon diminue avec la santé). */
export function bulleShield(e: EtatPerso): { x: number; y: number; r: number } {
  const A = persoDe(e).attributs;
  return { x: e.x, y: e.y + A.hauteurEcb * 0.55, r: A.tailleShield * (0.3 + 0.7 * Math.max(0, e.shield) / SHIELD.sante) };
}

/** Régénération du shield hors shield (chaque frame). */
export function regenererShield(e: EtatPerso): void {
  if (!enShield(e) && e.action !== "shieldCasse" && e.action !== "etourdi") e.shield = Math.min(SHIELD.sante, e.shield + SHIELD.regeneration);
}

/**
 * Décisions défensives depuis les états qui ont la main au sol et depuis le shield. Rend vrai si l'action a changé.
 * Depuis le shield : A = prise, saut, roulade (stick écrasé de côté), esquive (stick écrasé vers le bas), shield drop sur plateforme.
 */
export function deciderDefense(e: EtatPerso, l: Lecture, stage: Stage, ev: EvenementPerso[], actionnableSol: boolean): boolean {
  if (actionnableSol && l.shieldTenu && !l.a) {
    changerAction(e, "shield");
    e.sp1 = l.shieldNumerique ? 1 : 0;
    e.coup = "";
    return true;
  }
  if (e.action !== "shield") return false;
  if (l.saut) { demarrerSaut(e, l); return true; }
  if (l.a || l.z) { lancerCoup(e, "grab"); return true; }
  const sol = e.sol >= 0 ? stage.sols[e.sol] : null;
  if (l.smashY && l.sy < 0) {
    if (sol?.traversable) {
      e.auSol = false; e.sol = -1; e.traverser = 4;
      changerAction(e, "chute");
      ev.push({ t: "traverser", port: e.port });
      return true;
    }
    changerAction(e, "esquive");
    return true;
  }
  if (l.smashX) {
    changerAction(e, "roulade");
    e.sp2 = l.sx > 0 ? 1 : -1; // sens de la roulade
    return true;
  }
  if (!l.shieldTenu) { changerAction(e, "shieldOff"); e.lag = DEFENSE.relache; return true; }
  return false;
}

/**
 * Actions défensives : `fin` faux = début de frame (vitesses, usure, intangibilité selon la frame `fa + 1`) ;
 * `fin` vrai = fin de frame après l'avance de `fa` (fin des actions temporisées).
 */
export function pasDefense(e: EtatPerso, l: Lecture, fin: boolean): void {
  const A = persoDe(e).attributs;
  const f = e.fa + 1;
  switch (e.action) {
    case "shield":
      if (fin) return;
      e.sp2 = l.analogique; // facteur analogique lu par toucherShield
      e.shield -= SHIELD.usure * Math.max(0.3, l.analogique);
      e.vx = 0;
      if (e.shield <= 0) casserShield(e);
      return;
    case "shieldStun":
      if (fin && e.fa >= e.lag) {
        const tenu = l.shieldTenu;
        changerAction(e, tenu ? "shield" : "shieldOff");
        e.sp1 = 0;
        if (!tenu) e.lag = DEFENSE.relache;
      }
      return;
    case "roulade": {
      const { intangible, total } = A.roulade;
      if (!fin) {
        e.intangible = f >= intangible[0] && f <= intangible[1] ? 1 : 0;
        e.vx = f <= total - 8 ? (e.sp2 * DEFENSE.distanceRoulade) / (total - 8) : 0;
      } else if (e.fa >= total) { e.dir = -e.sp2 as 1 | -1; e.intangible = 0; e.vx = 0; changerAction(e, "attente"); }
      return;
    }
    case "esquive": {
      const { intangible, total } = A.esquive;
      if (!fin) { e.intangible = f >= intangible[0] && f <= intangible[1] ? 1 : 0; e.vx = 0; }
      else if (e.fa >= total) { e.intangible = 0; changerAction(e, "attente"); }
      return;
    }
    case "shieldOff":
      if (fin && e.fa >= e.lag) { e.lag = 0; changerAction(e, "attente"); }
      return;
    case "etourdi":
      if (!fin) e.vx = 0;
      else if (e.fa >= e.lag) { e.lag = 0; e.shield = SHIELD.sante * 0.375; changerAction(e, "attente"); }
      return;
  }
}

/** Actions gérées par `pasDefense`. */
export const ACTIONS_DEFENSE: ReadonlySet<string> = new Set(["shield", "shieldStun", "roulade", "esquive", "shieldOff", "etourdi"]);

/** Shield cassé : projeté vers le haut, puis étourdi à l'atterrissage. */
export function casserShield(e: EtatPerso): void {
  e.shield = 0;
  e.auSol = false; e.sol = -1;
  e.vy = SHIELD.cassureVy; e.vx = 0;
  changerAction(e, "shieldCasse");
}

/** Un coup touche un shield : dégâts au shield (sauf powershield), shieldstun, shield push. Rend vrai si le shield casse. */
export function toucherShield(e: EtatPerso, degats: number, cote: number): boolean {
  const ps = powershield(e);
  const analog = Math.max(0.3, e.action === "shield" ? e.sp2 || 1 : 1);
  if (!ps) e.shield -= degats * analog;
  e.vx = 0;
  e.kbx = cote * DEFENSE.poussee(degats, analog);
  if (e.shield <= 0) { casserShield(e); return true; }
  const sp1 = e.sp1, sp2 = e.sp2;
  changerAction(e, "shieldStun");
  e.sp1 = sp1; e.sp2 = sp2;
  e.lag = calculShieldstun(degats, analog);
  return false;
}
