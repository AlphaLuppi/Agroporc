/**
 * Mouvement au sol et en l'air (Melee / P+) : marche, dash, dash dance, course, demi-tour, freinage, pivot, accroupi, jump squat,
 * short hop / full hop, double saut, fast-fall, dérive aérienne, airdodge, wavedash / waveland, traversée des plateformes.
 * Formules réécrites à partir de SmashWiki et des documentations communautaires. Pur, déterministe.
 *
 * Découpage : `lire` (entrées de la frame → Lecture, met à jour les compteurs de smash), `deciderMouvement` (changements d'action
 * depuis les états qui ont la main), `integrer` (physique, collisions, atterrissage). `pasMouvement` enchaîne les trois.
 */
import { BOUTON, FRAMES_SMASH, SEUIL_GACHETTE, SEUIL_SMASH, STICK_MAX, ZONE_MORTE, type EntreeFrame } from "./contrat";
import { appuye, normaliserStick, tenu } from "./entree";
import { resoudreEcb, solSous } from "./collision";
import { DECROISSANCE_KB, SHIELD } from "./formules";
import type { Stage } from "./stages";
import { AU_SOL_ACTIONNABLE, EN_AIR_ACTIONNABLE, changerAction, ecbDe, persoDe, type EtatPerso } from "./perso";
import { lagAtterrissageCoup } from "./attaques";
import { atterrirEnTumble, toucherParoi } from "./tech";
import { ATTERRISSAGE_SPECIAL, CONTINUE_AU_SOL, FLOTTE_MAX } from "./speciaux/regles";

/** Seuils et réglages du mouvement (valeurs de Melee reprises par P+ ; `estimé` = non publié, cf. MANQUES.md). */
export const MOUV = {
  /** stick bas pour s'accroupir (Melee : −0,6875) */
  seuilAccroupi: 0.6875,
  /** stick pour courir à la fin du dash */
  seuilCourse: 0.625,
  /** vitesse d'un airdodge (u/frame) et décroissance par frame */
  airdodgeVitesse: 3.1,
  airdodgeDecroissance: 0.9,
  /** frame à partir de laquelle la gravité reprend pendant l'airdodge (estimé) */
  airdodgeGravite: 30,
  /** frames de traversée d'une plateforme après un smash bas */
  traversee: 4,
  /** frames de freinage d'une course (estimé) */
  freinage: 15,
  /** landing lag d'une chute spéciale par défaut (estimé ; un spécial peut fixer le sien dans `lag`) */
  atterrissageSpecial: 30,
} as const;

export interface Lecture {
  sx: number; sy: number; cx: number; cy: number;
  /** stick horizontal de la frame précédente (turnaround B) */
  sxPrec: number;
  smashX: boolean; smashY: boolean;
  cSmashX: boolean; cSmashY: boolean;
  saut: boolean; sautTenu: boolean;
  /** shield : appui numérique (L/R) ou gâchette qui franchit le seuil ; valeur analogique 0..1 */
  shield: boolean; shieldTenu: boolean; shieldNumerique: boolean; analogique: number;
  a: boolean; aTenu: boolean; b: boolean; bTenu: boolean; z: boolean;
  croix: number;
}

export type TypeEvenementPerso =
  | "saut" | "doubleSaut" | "atterrissage" | "wavedash" | "airdodge" | "quitteSol" | "fastFall" | "traverser" | "dash" | "demiTour"
  | "pummel" | "lancer" | "liberation" | "tech" | "missedTech" | "rebord" | "lacheRebord";
export interface EvenementPerso { t: TypeEvenementPerso; port: number }

/** actions qui s'arrêtent au bord de la plateforme (on vacille au lieu de tomber) */
const BORD_ARRETE: ReadonlySet<string> = new Set(["marche", "attente", "accroupi", "roulade", "esquive", "techRoulade", "releveRoulade", "tech",
  "releve", "couche", "shield", "shieldStun", "shieldOff", "etourdi", "prise", "tenu", "lache"]);

const signe = (v: number): -1 | 0 | 1 => (v > 0 ? 1 : v < 0 ? -1 : 0);
const vers = (v: number, cible: number, pas: number): number => (v < cible ? Math.min(cible, v + pas) : Math.max(cible, v - pas));

function smash(cur: number, precBrut: number, compteur: number): boolean {
  if (Math.abs(cur) < SEUIL_SMASH) return false;
  const p = precBrut / STICK_MAX;
  if (Math.abs(p) >= ZONE_MORTE && Math.sign(p) !== Math.sign(cur)) return true;
  return compteur < FRAMES_SMASH;
}

const gachette = (e: EntreeFrame): number => Math.max(e.l, e.r);

/** Lit l'entrée de la frame (une seule fois par frame : met à jour les compteurs de smash du perso). */
/** `tapJump` : le stick écrasé vers le haut fait sauter (désactivé par défaut). */
export function lire(e: EtatPerso, en: EntreeFrame, prec: EntreeFrame, tapJump = false): Lecture {
  const sx = normaliserStick(en.sx), sy = normaliserStick(en.sy), cx = normaliserStick(en.cx), cy = normaliserStick(en.cy);
  const l: Lecture = {
    sx, sy, cx, cy, sxPrec: normaliserStick(prec.sx),
    smashX: smash(sx, prec.sx, e.sxN), smashY: smash(sy, prec.sy, e.syN),
    cSmashX: smash(cx, prec.cx, e.cxN), cSmashY: smash(cy, prec.cy, e.cyN),
    saut: appuye(en, prec, BOUTON.X) || appuye(en, prec, BOUTON.Y),
    sautTenu: tenu(en, BOUTON.X) || tenu(en, BOUTON.Y),
    shieldNumerique: appuye(en, prec, BOUTON.L) || appuye(en, prec, BOUTON.R),
    shield: appuye(en, prec, BOUTON.L) || appuye(en, prec, BOUTON.R) || (gachette(en) >= SEUIL_GACHETTE && gachette(prec) < SEUIL_GACHETTE),
    shieldTenu: tenu(en, BOUTON.L) || tenu(en, BOUTON.R) || gachette(en) >= SEUIL_GACHETTE,
    analogique: tenu(en, BOUTON.L) || tenu(en, BOUTON.R) ? 1 : Math.min(1, gachette(en) / 140),
    a: appuye(en, prec, BOUTON.A), aTenu: tenu(en, BOUTON.A),
    b: appuye(en, prec, BOUTON.B), bTenu: tenu(en, BOUTON.B),
    z: appuye(en, prec, BOUTON.Z),
    croix: en.b & (BOUTON.HAUT | BOUTON.BAS | BOUTON.GAUCHE | BOUTON.DROITE),
  };
  // tap jump : stick écrasé vers le haut (réglage du joueur)
  if (tapJump && l.smashY && sy > 0) l.saut = true;
  e.sxN = sx === 0 ? 0 : e.sxN + 1;
  e.syN = sy === 0 ? 0 : e.syN + 1;
  e.cxN = cx === 0 ? 0 : e.cxN + 1;
  e.cyN = cy === 0 ? 0 : e.cyN + 1;
  return l;
}

/** Démarre un jump squat (depuis le sol). */
export function demarrerSaut(e: EtatPerso, l: Lecture): void {
  changerAction(e, "jumpSquat");
  e.sautTenu = l.sautTenu || l.sy > 0;
}

/** Démarre un airdodge (direction du stick, neutre = sur place). */
export function demarrerAirdodge(e: EtatPerso, l: Lecture, ev: EvenementPerso[]): void {
  changerAction(e, "airdodge");
  e.fastFall = false;
  const n = Math.hypot(l.sx, l.sy);
  if (n === 0) { e.vx = 0; e.vy = 0; }
  else { e.vx = (l.sx / n) * MOUV.airdodgeVitesse; e.vy = (l.sy / n) * MOUV.airdodgeVitesse; }
  ev.push({ t: "airdodge", port: e.port });
}

/** Changements d'action pilotés par les entrées (états qui ont la main seulement). Rend vrai si l'action a changé. */
export function deciderMouvement(e: EtatPerso, l: Lecture, stage: Stage, ev: EvenementPerso[]): boolean {
  const p = persoDe(e), A = p.attributs;
  const a = e.action;
  // reverse aerial rush : sauter pendant le demi-tour de la course part de dos, l'élan vers l'avant
  if (a === "demiTour" && l.saut) {
    e.dir = -e.dir as 1 | -1;
    demarrerSaut(e, l);
    return true;
  }
  if (AU_SOL_ACTIONNABLE.has(a)) {
    if (l.saut) { demarrerSaut(e, l); return true; }
    const s = e.sol >= 0 ? stage.sols[e.sol] : null;
    if (s?.traversable && l.smashY && l.sy <= -MOUV.seuilAccroupi) {
      e.auSol = false; e.sol = -1; e.traverser = MOUV.traversee;
      changerAction(e, "chute");
      ev.push({ t: "traverser", port: e.port });
      return true;
    }
    if (a === "dash") {
      if (l.smashX && signe(l.sx) === -e.dir) { // dash dance
        e.dir = -e.dir as 1 | -1;
        changerAction(e, "dash");
        e.vx = e.dir * A.vitesseInitDash;
        ev.push({ t: "dash", port: e.port });
        return true;
      }
      if (e.fa === 1 && l.sx === 0 && e.sp2 === 1) { changerAction(e, "pivot"); return true; }
      if (l.sx === 0 && e.fa > 0) { changerAction(e, "attente"); return true; }
      return false;
    }
    if (a === "course") {
      if (l.sy <= -MOUV.seuilAccroupi) { changerAction(e, "accroupi"); return true; }
      if (signe(l.sx) === -e.dir && Math.abs(l.sx) >= MOUV.seuilCourse) { changerAction(e, "demiTour"); ev.push({ t: "demiTour", port: e.port }); return true; }
      if (l.sx === 0) { changerAction(e, "freinage"); return true; }
      return false;
    }
    if (l.smashX && a !== "freinage") {
      const nouveau = signe(l.sx) as 1 | -1;
      e.sp2 = nouveau !== e.dir ? 1 : 0;
      e.dir = nouveau;
      changerAction(e, "dash");
      e.vx = e.dir * A.vitesseInitDash;
      ev.push({ t: "dash", port: e.port });
      return true;
    }
    if (l.sy <= -MOUV.seuilAccroupi) { if (a !== "accroupi") { changerAction(e, "accroupi"); return true; } return false; }
    if (a === "freinage") return false;
    if (l.sx !== 0) {
      if (a !== "marche") { changerAction(e, "marche"); e.dir = signe(l.sx) as 1 | -1; return true; }
      e.dir = signe(l.sx) as 1 | -1;
      return false;
    }
    if (a !== "attente" && a !== "pivot") { changerAction(e, "attente"); return true; }
    return false;
  }
  if (a === "jumpSquat") {
    if (!l.sautTenu && l.sy <= 0) e.sautTenu = false;
    if (l.shieldNumerique || l.shield) e.sp1 = 1; // airdodge en tampon (wavedash)
    return false;
  }
  if (EN_AIR_ACTIONNABLE.has(a)) {
    if (l.saut && e.sautsAir > 0) {
      e.sautsAir--;
      e.vy = A.vitesseDoubleSaut;
      e.vx = l.sx * A.vitesseSautH0 * A.multDoubleSautH;
      e.fastFall = false;
      changerAction(e, "saut");
      ev.push({ t: "doubleSaut", port: e.port });
      return true;
    }
    if (l.shieldNumerique || l.shield) { demarrerAirdodge(e, l, ev); return true; }
  }
  return false;
}

function frictionSol(e: EtatPerso, f: number): void {
  e.vx = vers(e.vx, 0, f);
}

/** Dérive aérienne de Melee : accélération vers la vitesse visée par le stick, friction sinon. */
function deriveAir(e: EtatPerso, sx: number): void {
  const A = persoDe(e).attributs;
  if (sx !== 0) {
    const cible = sx * A.vitesseAirMax;
    const acc = sx * A.mobiliteAir + signe(sx) * A.mobiliteAirB;
    if ((cible > 0 && e.vx < cible) || (cible < 0 && e.vx > cible)) e.vx = cible > 0 ? Math.min(cible, e.vx + acc) : Math.max(cible, e.vx + acc);
    else e.vx = vers(e.vx, cible, A.frictionAir);
  } else e.vx = vers(e.vx, 0, A.frictionAir);
}

/** Décroissance de la vitesse de knockback le long de sa direction. */
export function decroitreKb(e: EtatPerso): void {
  const n = Math.hypot(e.kbx, e.kby);
  if (n === 0) return;
  const m = Math.max(0, n - DECROISSANCE_KB);
  e.kbx = (e.kbx / n) * m;
  e.kby = (e.kby / n) * m;
}

/** Atterrit : choix de l'action d'atterrissage selon l'action en l'air. */
export function atterrir(e: EtatPerso, solIndex: number, ev: EvenementPerso[], sx = 0): void {
  const A = persoDe(e).attributs;
  const a = e.action;
  e.auSol = true; e.sol = solIndex; e.vy = 0; e.kby = 0; e.fastFall = false;
  e.sautsAir = A.sautsAir; e.speciauxAir = 0; e.prisesRebord = 0; e.traverser = 0;
  e.flotte = FLOTTE_MAX; e.enFlotte = false; e.capeChute = 0;
  // l'invincibilité du rebord ne survit pas à l'atterrissage (ledge dash sans intangibilité résiduelle, plan tâche 7)
  e.intangible = 0;
  if (a === "tumble") {
    atterrirEnTumble(e, sx);
    ev.push({ t: e.action === "couche" ? "missedTech" : "tech", port: e.port });
    return;
  }
  if (a === "hitstun" || a === "tenu" || a === "lache") return;
  if (a === "shieldCasse") { changerAction(e, "etourdi"); e.lag = SHIELD.cassureStun; e.vx = 0; return; }
  if (a === "airdodge") {
    e.vy = 0;
    changerAction(e, "wavedash");
    e.lag = A.wavedashLag;
    ev.push({ t: "wavedash", port: e.port });
    return;
  }
  const sp = a === "coup" ? persoDe(e).coups[e.coup.split(":")[0] as "jab1"]?.special : undefined;
  if (a === "coup" && sp && CONTINUE_AU_SOL.has(sp)) { e.vy = 0; return; }
  if (a === "coup" && sp && ATTERRISSAGE_SPECIAL[sp] !== undefined) {
    e.coup = "";
    changerAction(e, "atterrissageSpecial");
    e.lag = ATTERRISSAGE_SPECIAL[sp]; e.vx = 0;
    ev.push({ t: "atterrissage", port: e.port });
    return;
  }
  if (a === "coup") {
    // L-cancel automatique : landing lag L-cancelé de P+, sans aucun bouton
    const lag = lagAtterrissageCoup(e) ?? A.landingLagVide;
    e.coup = "";
    changerAction(e, "atterrissage");
    e.lag = lag;
  } else if (a === "chuteSpeciale") {
    const lag = e.lag > 0 ? e.lag : MOUV.atterrissageSpecial;
    changerAction(e, "atterrissageSpecial");
    e.lag = lag; e.vx = 0;
  } else {
    changerAction(e, "atterrissage");
    e.lag = A.landingLagVide;
  }
  ev.push({ t: "atterrissage", port: e.port });
}

/** Physique de la frame : vitesses propres, gravité, collisions, atterrissage, sortie du sol. */
/**
 * Lévitation de la base Peach : saut tenu en descendant, hauteur figée jusqu'à 150 frames, une fois par saut (relâcher y met fin).
 * Rend vrai si le perso lévite cette frame.
 */
function flotter(e: EtatPerso, l: Lecture): boolean {
  if (persoDe(e).base !== "Peach") return false;
  const peut = e.action === "chute" || e.action === "saut" || (e.action === "coup" && ["nair", "fair", "bair", "uair", "dair"].includes(e.coup));
  if (peut && l.sautTenu && e.flotte > 0 && (e.enFlotte || e.vy <= 0)) {
    e.enFlotte = true; e.flotte--; e.vy = 0; e.fastFall = false;
    return true;
  }
  if (e.enFlotte) { e.enFlotte = false; e.flotte = 0; }
  return false;
}

/**
 * Physique de la frame. `dirige` : un spécial a fixé les vitesses (ni friction, ni dérive, ni gravité).
 */
export function integrer(e: EtatPerso, l: Lecture, stage: Stage, ev: EvenementPerso[], dirige = false): void {
  const p = persoDe(e), A = p.attributs;
  if (e.traverser > 0) e.traverser--;

  if (e.action === "jumpSquat" && e.fa >= A.jumpSquat) {
    // décollage
    e.auSol = false; e.sol = -1;
    e.vy = e.sautTenu ? A.vitesseSaut0Long : A.vitesseSaut0Court;
    const vx = e.vx * A.multElanSaut + l.sx * A.vitesseSautH0;
    e.vx = Math.max(-A.vitesseSautHMax, Math.min(A.vitesseSautHMax, vx));
    changerAction(e, "saut");
    ev.push({ t: "saut", port: e.port });
    if (e.sp1 === 1 || l.shieldNumerique || l.shield) {
      // le saut a déjà soulevé le perso de sa vitesse de départ : sans composante vers le bas, l'airdodge reste en l'air
      e.y += e.vy;
      e.sp1 = 0;
      demarrerAirdodge(e, l, ev);
    }
  }

  if (e.auSol && e.kby > 0) { e.auSol = false; e.sol = -1; }
  if (e.auSol) {
    if (!dirige) switch (e.action) {
      case "marche": {
        const cible = e.dir * A.vitesseMarcheMax * Math.abs(l.sx);
        if (e.fa === 0 && Math.abs(e.vx) < A.vitesseMarcheInit) e.vx = e.dir * A.vitesseMarcheInit * Math.abs(l.sx);
        e.vx = Math.abs(e.vx) < Math.abs(cible) ? vers(e.vx, cible, A.accelMarche) : vers(e.vx, cible, A.friction);
        break;
      }
      case "dash": case "course": {
        if (e.action === "dash" && e.fa === 0) break;
        const cible = e.dir * A.vitesseCourse * Math.max(Math.abs(l.sx), e.action === "dash" ? 1 : 0);
        const acc = A.accelCourseA + A.accelCourseB * Math.abs(l.sx);
        e.vx = Math.abs(e.vx) < Math.abs(cible) && signe(e.vx) !== -e.dir ? vers(e.vx, cible, acc) : vers(e.vx, cible, A.friction);
        break;
      }
      case "demiTour":
        frictionSol(e, A.friction * 2);
        break;
      case "roulade": case "techRoulade": case "releveRoulade":
        break; // vitesse fixée par l'action
      default:
        frictionSol(e, A.friction);
    }
    const dx = e.vx + e.kbx;
    let nx = e.x + dx;
    const sol = e.sol >= 0 ? stage.sols[e.sol] : solSous({ x: e.x, y: e.y }, stage, false);
    // la marche s'arrête au bord (on vacille), tout le reste en tombe
    if (sol && BORD_ARRETE.has(e.action) && e.kbx === 0) {
      if (nx > sol.x2) { nx = sol.x2; e.vx = 0; }
      if (nx < sol.x1) { nx = sol.x1; e.vx = 0; }
    }
    e.x = nx;
    decroitreKb(e);
    const ici = solSous({ x: e.x, y: e.y }, stage, false);
    if (!ici) {
      e.auSol = false; e.sol = -1;
      // edge cancel : un atterrissage (landing lag) ou un coup au sol qui glisse hors du bord passe en chute, landing lag annulé
      if (e.action !== "hitstun" && e.action !== "tumble" && e.action !== "rebond") { changerAction(e, "chute"); e.coup = ""; e.lag = 0; }
      ev.push({ t: "quitteSol", port: e.port });
    } else e.sol = stage.sols.indexOf(ici);
  } else {
    const leve = !dirige && flotter(e, l);
    if (!dirige && !leve && (EN_AIR_ACTIONNABLE.has(e.action) || e.action === "chuteSpeciale" || e.action === "coup")) {
      deriveAir(e, e.action === "chuteSpeciale" ? l.sx * 0.6 : l.sx);
      if (EN_AIR_ACTIONNABLE.has(e.action) || e.action === "coup") {
        if (l.smashY && l.sy < 0 && e.vy <= 0 && !e.fastFall) { e.fastFall = true; ev.push({ t: "fastFall", port: e.port }); }
      }
      if (e.fastFall) e.vy = -A.chuteRapide;
    }
    const ecb = ecbDe(p);
    const r = resoudreEcb({ x: e.x, y: e.y }, { x: e.vx + e.kbx, y: e.vy + e.kby }, ecb, stage, e.traverser > 0);
    e.x = r.pos.x; e.y = r.pos.y;
    if (r.mur !== 0) { if (e.action === "tumble") toucherParoi(e, false); else { e.vx = 0; e.kbx = 0; } }
    if (r.plafond) { if (e.action === "tumble") toucherParoi(e, true); else { e.vy = Math.min(0, e.vy); e.kby = Math.min(0, e.kby); } }
    decroitreKb(e);
    if (r.auSol && r.sol) {
      atterrir(e, stage.sols.indexOf(r.sol), ev, l.sx);
      return;
    }
    // gravité
    if (dirige || leve) { if (leve) deriveAir(e, l.sx); }
    else if (e.action === "airdodge") {
      e.vx *= MOUV.airdodgeDecroissance;
      if (e.fa < MOUV.airdodgeGravite) e.vy *= MOUV.airdodgeDecroissance;
      else e.vy = Math.max(e.vy - A.gravite, -A.chuteMax);
    } else if (e.fastFall) e.vy = -A.chuteRapide;
    else e.vy = Math.max(e.vy - A.gravite, -(e.action === "chuteSpeciale" && e.capeChute > 0 ? e.capeChute : A.chuteMax));
  }
}

/** Fin de frame : avance la frame d'action puis termine les actions temporisées (atterrissage, wavedash, dash, demi-tour…). */
export function avancerAction(e: EtatPerso): void {
  const A = persoDe(e).attributs;
  e.fa++;
  switch (e.action) {
    case "atterrissage": case "atterrissageSpecial": case "wavedash":
      if (e.fa >= e.lag) { e.lag = 0; changerAction(e, "attente"); }
      break;
    case "dash":
      if (e.fa >= A.dureeDash) changerAction(e, "course");
      break;
    case "demiTour":
      if (e.fa >= A.framesDemiTour) { e.dir = -e.dir as 1 | -1; changerAction(e, "course"); }
      break;
    case "freinage":
      if (e.fa >= MOUV.freinage) changerAction(e, "attente");
      break;
    case "pivot":
      changerAction(e, "attente");
      break;
    case "airdodge":
      if (e.fa >= A.airdodge.total) changerAction(e, "chuteSpeciale");
      break;
    case "saut":
      if (e.vy < 0) e.action = "chute";
      break;
  }
}

/** Une frame de mouvement complète (sans coups). */
export function pasMouvement(e: EtatPerso, en: EntreeFrame, prec: EntreeFrame, stage: Stage, tapJump = false): EvenementPerso[] {
  const ev: EvenementPerso[] = [];
  const l = lire(e, en, prec, tapJump);
  deciderMouvement(e, l, stage, ev);
  integrer(e, l, stage, ev);
  avancerAction(e);
  return ev;
}
