/**
 * Animation des persos (PUR, sans three) : une pose 2D par perso et par frame logique, lue sur l'état du moteur, jamais l'inverse.
 * Squelette commun (bassin, torse, cou, tête, épaules, coudes, mains, hanches, genoux, pieds) en unités de Melee dans le repère du perso
 * (x vers l'avant, y vers le haut, origine aux pieds).
 *  - Coups en quatre temps, guidés par les hitboxes : armement (le corps se charge à l'opposé), détente (2 à 5 frames, le membre arrive
 *    sur la hitbox à sa première frame active), accompagnement (l'arme continue son arc, le membre retombe), retour. Les armes balaient
 *    un arc autour de l'épaule, poings et pieds partent en ligne. Le bassin, le buste, les épaules, la tête et le membre libre suivent.
 *  - Une pose par état : montée, sommet et chute du saut, esquives, bouclier, coup reçu orienté par l'éjection, culbute dont la vitesse
 *    suit celle de l'éjection, au sol, relevés, rebord, prises, étourdissement, provocations.
 *  - Une garde, une démarche et un rebond propres à chaque perso (`STYLES`).
 *  - Écrasement et étirement (appel, décollage, chute, réception), tête à ressort, arme qui traîne derrière la main.
 * Cinématique inverse à deux os pour bras et jambes ; pieds plantés pendant la course (aucun glissement) ; fondus de 6 frames entre deux
 * actions (plus courts avant un coup rapide : le membre est toujours sur la hitbox à l'heure) ; main sur l'arme. `Pose.frappe` donne au
 * rendu le segment qui frappe (traînées). Le rendu interpole entre deux poses à la fréquence de l'écran.
 */
import { coupDe } from "./attaques";
import { persoDe, type EtatPerso } from "./perso";
import type { Hitbox, IdPerso } from "./persos/types";
import { evaluerCoup } from "./anim-coups/coups";
import { framesDetente } from "./anim-coups/outils";

export { framesDetente };

export const JOINTS = [
  "bassin", "torse", "cou", "tete", "epauleD", "epauleG", "coudeD", "coudeG", "mainD", "mainG",
  "hancheD", "hancheG", "genouD", "genouG", "piedD", "piedG",
] as const;
export type Joint = (typeof JOINTS)[number];
export interface P2 { x: number; y: number }
export interface ArmeTenue { x: number; y: number; angle: number; longueur: number }
/** Segment qui frappe (du milieu du membre à son bout, ou de la main à la pointe de l'arme) pendant la détente et l'accompagnement. */
export interface Frappe { a: P2; b: P2; arme: boolean }
/** `tour` : rotation du corps entier autour de la verticale passant par les pieds (rad), pour les coups qui tournent sur eux-mêmes. */
export interface Pose { j: Record<Joint, P2>; arme: ArmeTenue | null; frappe?: Frappe | null; tour?: number }

/** Arme tenue en main droite, longueur en fraction de la hauteur du perso. */
export const ARMES: Partial<Record<IdPerso, { nom: string; longueur: number }>> = {
  elsa: { nom: "louche", longueur: 0.36 },
  trefle: { nom: "couteau", longueur: 0.42 },
  mijote: { nom: "cocotte", longueur: 0.32 },
};

/**
 * Taille affichée de chaque perso par rapport à sa hauteur d'ECB (pose et modèle) : les modèles low poly du pack, à grosse tête,
 * paraissaient plus grands que Macron (modèle réaliste) ; ils sont réduits, Macron garde sa taille. Rendu seulement : ECB, hurtboxes
 * et hitboxes ne changent pas (le corps va chercher ses hitboxes par l'allonge, cf. `atteindre`).
 */
export const TAILLE_AFFICHEE: Record<IdPerso, number> = { kirk: 0.84, elsa: 0.84, mijote: 0.84, durif: 0.84, trefle: 0.84, macron: 1 };
/** Hauteur de la pose d'un perso (unités de Melee). */
export const hauteurPose = (perso: IdPerso, hauteurEcb: number): number => hauteurEcb * 1.15 * TAILLE_AFFICHEE[perso];

/** Frames d'un fondu entre deux actions. */
export const FONDU = 6;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpP = (a: P2, b: P2, t: number): P2 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const lisse = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };

/** IK à deux os : position du coude / genou et de l'extrémité (tirée vers la cible, bornée à la portée). `pli` : +1 / −1. */
export function ik(o: P2, cible: P2, l1: number, l2: number, pli: 1 | -1): { milieu: P2; bout: P2 } {
  let dx = cible.x - o.x, dy = cible.y - o.y;
  let d = Math.hypot(dx, dy);
  const max = (l1 + l2) * 0.999, min = Math.abs(l1 - l2) + 1e-6;
  if (d < 1e-9) { dx = 0; dy = -1; d = 1e-9; }
  const dc = Math.max(min, Math.min(max, d));
  const ux = dx / d, uy = dy / d;
  const bout = { x: o.x + ux * dc, y: o.y + uy * dc };
  const a = (l1 * l1 - l2 * l2 + dc * dc) / (2 * dc);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const milieu = { x: o.x + ux * a - uy * h * pli, y: o.y + uy * a + ux * h * pli };
  return { milieu, bout };
}

/** Écart maximal entre deux poses (pour les tests de continuité). */
export function distancePoses(a: Pose, b: Pose): number {
  let m = 0;
  for (const k of JOINTS) m = Math.max(m, Math.hypot(a.j[k].x - b.j[k].x, a.j[k].y - b.j[k].y));
  return m;
}

type Membre = "mainD" | "mainG" | "piedD" | "piedG";

/** Cibles d'une pose avant l'IK. */
export interface Cibles {
  bassin: P2;
  /** inclinaison du buste (rad, positif vers l'avant) et de la tête en plus */
  buste: number; tete: number;
  /** rotation des épaules et des hanches autour de la verticale, −1..1 (l'épaule droite avance) */
  vrille: number;
  mainD: P2; mainG: P2; piedD: P2; piedG: P2;
  /** rotation du corps entier autour de son milieu */
  rot: number;
  /** étirement vertical (1 : aucun) */
  etire: number;
  /** pointe de l'arme imposée */
  arme?: P2;
  /** membre (ou arme) qui laisse une traînée */
  traine?: Membre | "arme";
  /** tour du corps sur lui-même (rad) */
  tour?: number;
}

/** Garde, démarche et rebond de chaque perso (fractions de la hauteur). */
interface Style {
  mD: [number, number]; mG: [number, number];
  buste: number; ecart: number; bassin: number;
  /** rebond de l'attente : amplitude et pulsation */
  amp: number; freq: number;
  /** buste en course, balancier des bras */
  course: number; bras: number;
  /** angle de l'arme au repos (rad, 0 : vers l'avant) */
  arme?: number;
}
export const STYLES: Record<IdPerso, Style> = {
  // sautille sur ses pattes, griffes devant
  kirk: { mD: [0.2, 0.5], mG: [0.1, 0.45], buste: 0.2, ecart: 0.12, bassin: 0.42, amp: 0.022, freq: 0.24, course: 0.5, bras: 0.14 },
  // louche basse, main libre en garde
  elsa: { mD: [0.17, 0.4], mG: [0.14, 0.52], buste: 0.08, ecart: 0.11, bassin: 0.45, amp: 0.008, freq: 0.08, course: 0.3, bras: 0.16, arme: 0.9 },
  // lourd, campé, la cocotte pend
  mijote: { mD: [0.14, 0.34], mG: [-0.1, 0.4], buste: 0.14, ecart: 0.17, bassin: 0.41, amp: 0.013, freq: 0.05, course: 0.22, bras: 0.1, arme: -1.35 },
  // droit, bras ouverts, flotte presque
  durif: { mD: [0.17, 0.55], mG: [-0.17, 0.55], buste: 0, ecart: 0.06, bassin: 0.47, amp: 0.016, freq: 0.045, course: 0.12, bras: 0.05 },
  // escrimeur : lame devant, main libre en arrière
  trefle: { mD: [0.25, 0.5], mG: [-0.13, 0.4], buste: 0.1, ecart: 0.16, bassin: 0.43, amp: 0.007, freq: 0.09, course: 0.36, bras: 0.12, arme: 0.45 },
  // boxeur en costume
  macron: { mD: [0.2, 0.53], mG: [0.11, 0.57], buste: 0.14, ecart: 0.13, bassin: 0.43, amp: 0.012, freq: 0.13, course: 0.38, bras: 0.2 },
};

const LOCO = new Set(["marche", "dash", "course"]);
const borne = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const sortie = (t: number) => { const u = borne(t, 0, 1); return 1 - (1 - u) * (1 - u); };

/** Groupe d'une action pour les fondus (la locomotion ne fond pas : les pieds restent plantés). */
const groupe = (e: EtatPerso): string => (e.action === "coup" || e.action === "lancer" ? `coup:${e.coup}` : LOCO.has(e.action) ? "loco" : e.action);

/** Contexte d'une pose : hauteur, style, vitesse dans le repère du perso, rotation libre de la culbute. */
interface Ctx { H: number; st: Style; lx: number; ly: number; rot: number; demi: number }

function melanger(a: Cibles, b: Cibles, t: number): Cibles {
  const u = borne(t, 0, 1);
  return {
    bassin: lerpP(a.bassin, b.bassin, u), buste: lerp(a.buste, b.buste, u), tete: lerp(a.tete, b.tete, u), vrille: lerp(a.vrille, b.vrille, u),
    mainD: lerpP(a.mainD, b.mainD, u), mainG: lerpP(a.mainG, b.mainG, u), piedD: lerpP(a.piedD, b.piedD, u), piedG: lerpP(a.piedG, b.piedG, u),
    rot: lerp(a.rot, b.rot, u), etire: lerp(a.etire, b.etire, u), arme: u > 0.5 ? b.arme : a.arme, traine: u > 0.5 ? b.traine : a.traine,
  };
}

function repos(x: Ctx): Cibles {
  const { H, st } = x;
  return {
    bassin: { x: 0, y: st.bassin * H }, buste: st.buste, tete: 0, vrille: 0,
    mainD: { x: st.mD[0] * H, y: st.mD[1] * H }, mainG: { x: st.mG[0] * H, y: st.mG[1] * H },
    piedD: { x: st.ecart * H, y: 0 }, piedG: { x: -st.ecart * H, y: 0 }, rot: 0, etire: 1,
  };
}

/** Attente : le perso respire et rebondit à sa façon. */
function attente(e: EtatPerso, x: Ctx): Cibles {
  const { H, st } = x;
  const b = repos(x);
  const o = Math.sin(e.fa * st.freq), o2 = Math.sin(e.fa * st.freq * 0.5 + 1);
  b.bassin.y += o * st.amp * H;
  b.bassin.x += o2 * st.amp * 0.4 * H;
  b.buste += o2 * 0.02;
  b.mainD.y += Math.sin(e.fa * st.freq - 0.8) * st.amp * 1.4 * H;
  b.mainG.y += Math.sin(e.fa * st.freq - 1.3) * st.amp * 1.4 * H;
  if (e.perso === "durif") { b.mainD.y += o2 * 0.02 * H; b.mainG.y -= o2 * 0.02 * H; }
  return b;
}

/** Pied pendant la locomotion : appui planté (recule exactement de l'avance du perso), puis pas en l'air. */
function piedMarche(s: number, decalage: number, L: number, H: number, leve: number): P2 {
  const f = ((s + decalage) % 1 + 1) % 1;
  if (f < 0.5) return { x: 0.25 * L - f * L, y: 0 };
  const u = (f - 0.5) / 0.5;
  return { x: -0.25 * L + (f - 0.5) * L, y: Math.sin(u * Math.PI) * leve * H };
}

function locomotion(e: EtatPerso, x: Ctx): Cibles {
  const { H, st } = x;
  const b = repos(x);
  const marche = e.action === "marche";
  const L = marche ? 0.5 * H : 0.95 * H;
  const s = (e.x * e.dir) / L;
  b.piedD = piedMarche(s, 0, L, H, marche ? 0.1 : 0.2);
  b.piedG = piedMarche(s, 0.5, L, H, marche ? 0.1 : 0.2);
  const ph = (((s % 1) + 1) % 1) * Math.PI * 2;
  const bal = Math.sin(ph);
  const amp = (marche ? 0.6 : 1) * st.bras * H;
  // bras opposés aux jambes, coude plié : la main qui avance monte
  b.mainD = { x: 0.06 * H - bal * amp, y: (marche ? 0.44 : 0.48) * H - bal * amp * 0.45 };
  b.mainG = { x: 0.06 * H + bal * amp, y: (marche ? 0.44 : 0.48) * H + bal * amp * 0.45 };
  if (e.perso === "durif") { b.mainD = { x: 0.2 * H, y: 0.56 * H + bal * 0.02 * H }; b.mainG = { x: -0.14 * H, y: 0.56 * H - bal * 0.02 * H }; }
  b.buste = marche ? st.buste + 0.05 : e.action === "dash" ? st.course + 0.12 : st.course;
  b.tete = marche ? 0 : -b.buste * 0.5;
  b.vrille = -bal * 0.5;
  // bassin assez bas pour que la jambe atteigne toujours le pied d'appui (sinon l'IK le tire et il glisse), deux rebonds par foulée
  b.bassin.y = (marche ? 0.425 : 0.375) * H + Math.cos(ph * 2) * (marche ? 0.008 : 0.016) * H;
  return b;
}

/** Freinage, demi-tour, pivot : le corps part en arrière, le pied avant bloque. */
function freinage(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  const k = e.action === "freinage" ? 1 : 0.7;
  b.bassin = { x: -0.07 * H * k, y: 0.36 * H };
  b.buste = -0.22 * k; b.tete = 0.2;
  b.piedD = { x: 0.3 * H, y: 0 }; b.piedG = { x: -0.08 * H, y: 0 };
  b.mainD = { x: 0.26 * H, y: 0.6 * H }; b.mainG = { x: -0.2 * H, y: 0.55 * H };
  return b;
}

function accroupi(x: Ctx, k = 1): Cibles {
  const { H } = x;
  const b = repos(x);
  return melanger(b, { ...b, bassin: { x: -0.02 * H, y: 0.26 * H }, buste: 0.42, tete: -0.3, mainD: { x: 0.2 * H, y: 0.26 * H }, mainG: { x: 0.1 * H, y: 0.22 * H } }, k);
}

/** En l'air : étiré à la montée, groupé au sommet, bras levés à la descente. */
function aerien(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  const A = persoDe(e).attributs;
  const v = borne(x.ly / Math.max(0.5, A.vitesseSaut0Long), -1, 1);
  const monte: Cibles = {
    ...b, bassin: { x: 0, y: 0.5 * H }, buste: 0.12, tete: -0.15,
    mainD: { x: 0.16 * H, y: 0.95 * H }, mainG: { x: -0.16 * H, y: 0.46 * H },
    piedD: { x: 0.1 * H, y: 0.2 * H }, piedG: { x: -0.1 * H, y: 0.02 * H },
  };
  const sommet: Cibles = {
    ...b, bassin: { x: 0, y: 0.5 * H }, buste: 0.25, tete: -0.1,
    mainD: { x: 0.22 * H, y: 0.66 * H }, mainG: { x: -0.2 * H, y: 0.66 * H },
    piedD: { x: 0.14 * H, y: 0.26 * H }, piedG: { x: -0.04 * H, y: 0.2 * H },
  };
  const tombe: Cibles = {
    ...b, bassin: { x: 0, y: 0.5 * H }, buste: 0.02, tete: 0.15,
    mainD: { x: 0.24 * H, y: 0.88 * H }, mainG: { x: -0.24 * H, y: 0.84 * H },
    piedD: { x: 0.1 * H, y: 0.06 * H }, piedG: { x: -0.06 * H, y: 0.12 * H },
  };
  const c = v > 0 ? melanger(sommet, monte, lisse(v)) : melanger(sommet, tombe, lisse(-v));
  // le corps penche dans le sens de la dérive
  c.buste += borne(x.lx * 0.08, -0.25, 0.25);
  if (e.action === "saut" && e.fa < 8) c.etire = 1 + 0.16 * (1 - e.fa / 8);
  else c.etire = 1 + Math.min(0.1, Math.abs(x.ly) * 0.03);
  if (e.fastFall) { c.mainD.y = 0.98 * H; c.mainG.y = 0.94 * H; c.mainD.x = 0.1 * H; c.mainG.x = -0.1 * H; }
  if (e.enFlotte) {
    // lévitation : jambes jointes, bras ouverts, le corps ondule
    const o = Math.sin(e.fa * 0.12) * 0.015 * H;
    return { ...c, etire: 1, buste: 0, tete: -0.2, bassin: { x: 0, y: 0.5 * H + o }, piedD: { x: 0.03 * H, y: 0.02 * H }, piedG: { x: -0.02 * H, y: 0.04 * H }, mainD: { x: 0.3 * H, y: 0.74 * H - o }, mainG: { x: -0.3 * H, y: 0.74 * H - o } };
  }
  if (e.action === "chuteSpeciale") {
    // chute sans défense : membres mous au-dessus du corps
    const o = Math.sin(e.fa * 0.35) * 0.03 * H;
    return { ...c, etire: 1, buste: -0.2, tete: 0.3, mainD: { x: 0.16 * H + o, y: 0.98 * H }, mainG: { x: -0.22 * H - o, y: 0.94 * H }, piedD: { x: 0.14 * H, y: 0.14 * H + o }, piedG: { x: -0.12 * H, y: 0.2 * H - o } };
  }
  return c;
}

function boule(e: EtatPerso, x: Ctx, rot: number): Cibles {
  const { H } = x;
  const b = repos(x);
  return {
    ...b, bassin: { x: 0, y: 0.38 * H }, buste: 0.9, tete: -0.6, rot,
    mainD: { x: 0.2 * H, y: 0.34 * H }, mainG: { x: 0.14 * H, y: 0.3 * H }, piedD: { x: 0.16 * H, y: 0.2 * H }, piedG: { x: 0.1 * H, y: 0.17 * H },
  };
}

function couche(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  // raté de tech : le corps rebondit une fois
  const saut = e.action === "couche" && e.fa < 12 ? Math.sin((e.fa / 12) * Math.PI) * 0.1 * H : 0;
  return {
    ...b, bassin: { x: 0.05 * H, y: 0.07 * H + saut }, buste: -1.46, tete: 0.25,
    mainD: { x: -0.2 * H, y: 0.04 * H + saut * 1.5 }, mainG: { x: -0.42 * H, y: 0.05 * H + saut * 0.5 },
    piedD: { x: 0.5 * H, y: 0.02 * H + saut * 1.4 }, piedG: { x: 0.44 * H, y: 0.03 * H + saut * 0.6 },
  };
}

/** Coup reçu : le bassin part, la tête et les membres restent en arrière de l'éjection. */
function touche(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  let dx = e.kbx * e.dir, dy = e.kby;
  if (e.hitlag > 0 && e.kbAttente > 0) { const a = (e.angleAttente * Math.PI) / 180; dx = Math.cos(a) * e.dir; dy = Math.sin(a); }
  const n = Math.hypot(dx, dy);
  if (n < 1e-6) { dx = -1; dy = 0.2; } else { dx /= n; dy /= n; }
  const tx = -dx, ty = -dy;
  const c: Cibles = {
    ...b, buste: borne(tx * 0.6, -0.6, 0.6), tete: borne(tx * 0.5, -0.5, 0.5),
    mainD: { x: (tx * 0.3 + 0.05) * H, y: (0.72 + ty * 0.2) * H }, mainG: { x: (tx * 0.34 - 0.05) * H, y: (0.66 + ty * 0.2) * H },
  };
  if (!e.auSol) {
    c.bassin = { x: 0, y: 0.5 * H };
    c.piedD = { x: (tx * 0.24 + 0.07) * H, y: (0.14 + ty * 0.1) * H }; c.piedG = { x: (tx * 0.28 - 0.05) * H, y: (0.2 + ty * 0.1) * H };
  } else c.bassin = { x: dx * 0.06 * H, y: 0.4 * H };
  // gel du coup : la victime tremble
  if (e.hitlag > 0) c.bassin = { x: c.bassin.x + (e.hitlag % 2 === 0 ? 1 : -1) * 0.03 * H, y: c.bassin.y };
  return c;
}

function culbute(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  const o = Math.sin(e.fa * 0.33), o2 = Math.cos(e.fa * 0.27);
  return {
    ...b, bassin: { x: 0, y: 0.5 * H }, buste: -0.3 + o * 0.12, tete: 0.3, rot: x.rot,
    mainD: { x: (0.24 + o * 0.08) * H, y: (0.92 + o2 * 0.05) * H }, mainG: { x: (-0.3 - o2 * 0.06) * H, y: (0.78 + o * 0.06) * H },
    piedD: { x: (0.2 + o2 * 0.06) * H, y: (0.14 + o * 0.05) * H }, piedG: { x: (-0.16 - o * 0.06) * H, y: (0.24 + o2 * 0.05) * H },
  };
}

function garde(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  const c: Cibles = { ...b, bassin: { x: -0.02 * H, y: 0.37 * H }, buste: 0.24, tete: -0.15, mainD: { x: 0.26 * H, y: 0.56 * H }, mainG: { x: 0.2 * H, y: 0.46 * H }, vrille: 0.3 };
  if (e.action === "shieldStun") {
    const k = (e.fa % 2 === 0 ? 1 : -1) * 0.012 * H;
    c.bassin = { x: -0.07 * H + k, y: 0.35 * H }; c.buste = 0.05; c.mainD = { x: 0.2 * H, y: 0.6 * H };
  }
  return c;
}

function etourdi(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  const o = Math.sin(e.fa * 0.09), o2 = Math.cos(e.fa * 0.09);
  return {
    ...b, bassin: { x: o * 0.05 * H, y: 0.4 * H }, buste: o * 0.28, tete: o2 * 0.45,
    mainD: { x: (0.08 + o * 0.06) * H, y: 0.3 * H }, mainG: { x: (-0.08 + o * 0.06) * H, y: 0.3 * H },
  };
}

function auRebord(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const b = repos(x);
  const A = persoDe(e).attributs;
  const bord = { x: x.demi, y: A.hauteurEcb * 0.9 };
  const o = Math.sin(e.fa * 0.07) * 0.04 * H;
  const pend: Cibles = {
    ...b, bassin: { x: bord.x - 0.16 * H + o * 0.3, y: bord.y - 0.6 * H }, buste: 0.1, tete: -0.35,
    mainD: { x: bord.x + 0.02 * H, y: bord.y + 0.02 * H }, mainG: { x: bord.x - 0.03 * H, y: bord.y + 0.02 * H },
    piedD: { x: bord.x - 0.12 * H + o, y: bord.y - 1.05 * H }, piedG: { x: bord.x - 0.2 * H + o * 1.3, y: bord.y - 1.0 * H },
  };
  if (e.action === "rebord") return pend;
  if (e.action === "rebordSaut") return melanger(pend, aerien(e, x), lisse(e.fa / 8));
  if (e.action === "rebordRoulade") return melanger(pend, boule(e, x, -e.fa * 0.3), lisse(e.fa / 10));
  // rétablissement : traction, puis appui sur les mains, puis debout
  return melanger(pend, accroupi(x, 1 - lisse((e.fa - 14) / 14)), lisse(e.fa / 14));
}

/**
 * Membre qui porte une hitbox : bras droit pour l'arme, celui de l'os quand il est nommé ; une hitbox « corps » ou « tête » loin du
 * corps part du poing si elle est haute, du pied si elle est basse (le second jab part de la main gauche).
 */
const membreDe = (h: Hitbox, id: string, H: number): Membre => {
  switch (h.os) {
    case "mainG": return "mainG";
    case "piedD": case "genouD": return "piedD";
    case "piedG": case "genouG": return "piedG";
    case "corps": case "tete": return h.y > 0.35 * H ? (id === "jab2" ? "mainG" : "mainD") : "piedD";
    default: return "mainD";
  }
};

/** Geste daté : va de `de` vers `vers` en `montee` frames autour de `t0`, tient `tenue`, revient en `retour`. */
const geste = (f: number, t0: number, montee: number, tenue: number, retour: number): number =>
  f < t0 ? lisse(1 - (t0 - f) / Math.max(1, montee)) : f <= t0 + tenue ? 1 : 1 - lisse((f - t0 - tenue) / Math.max(1, retour));

/** Coups sans hitbox : prise, lancers, provocation, spéciaux qui tirent, protègent ou déplacent. */
function sansHitbox(e: EtatPerso, base: Cibles, x: Ctx): Cibles {
  const { H } = x;
  const c = coupDe(e);
  const id = e.coup.split(":")[0];
  const f = e.fa, total = c?.total ?? 40;
  const out: Cibles = { ...base };
  if (id === "grab" || id === "dashGrab") {
    const [a, b] = c?.prise ?? [6, 8];
    const k = geste(f, a, a, b - a, total - b);
    out.mainD = lerpP(base.mainD, { x: 0.44 * H, y: 0.6 * H }, k); out.mainG = lerpP(base.mainG, { x: 0.4 * H, y: 0.52 * H }, k);
    out.bassin = { x: base.bassin.x + 0.1 * H * k, y: base.bassin.y - 0.03 * H * k }; out.buste = base.buste + 0.3 * k; out.traine = k > 0.3 && f <= b ? "mainD" : undefined;
    return out;
  }
  if (/throw$/.test(id)) {
    const t0 = c?.lancer?.frame ?? 12;
    const k = geste(f, t0, Math.min(t0, 5), 3, total - t0 - 3), arme = f < t0 ? lisse(f / Math.max(1, t0 - 4)) * (1 - k) : 0;
    const tient = { x: 0.3 * H, y: 0.6 * H };
    const fin: P2 = id === "fthrow" ? { x: 0.46 * H, y: 0.62 * H } : id === "bthrow" ? { x: -0.36 * H, y: 0.7 * H } : id === "uthrow" ? { x: 0.08 * H, y: 1.02 * H } : { x: 0.24 * H, y: 0.12 * H };
    const arr: P2 = { x: tient.x - (fin.x - tient.x) * 0.35, y: tient.y - (fin.y - tient.y) * 0.35 };
    const m = lerpP(lerpP(tient, arr, arme), fin, k);
    out.mainD = m; out.mainG = { x: m.x - 0.05 * H, y: m.y - 0.07 * H };
    out.buste = base.buste + (fin.x > 0 ? 0.35 : -0.4) * k - (fin.x > 0 ? 0.2 : -0.2) * arme;
    out.bassin = { x: base.bassin.x + (fin.x > 0 ? 0.08 : -0.08) * H * k, y: base.bassin.y - (id === "dthrow" ? 0.12 : 0.04) * H * k };
    out.vrille = k - arme; out.traine = k > 0.2 && f <= t0 + 4 ? "mainD" : undefined;
    return out;
  }
  if (id === "pummel") {
    const k = geste(f, 4, 3, 1, 8);
    out.mainD = { x: 0.3 * H, y: 0.6 * H }; out.mainG = lerpP({ x: 0.05 * H, y: 0.6 * H }, { x: 0.32 * H, y: 0.55 * H }, k); out.buste = base.buste + 0.2 * k;
    return out;
  }
  if (id === "provocation") {
    const k = geste(f, 14, 14, total - 40, 22), o = Math.sin(f * 0.3);
    switch (e.perso) {
      case "kirk": // index pointé devant, main gauche sur la hanche
        out.mainD = lerpP(base.mainD, { x: 0.42 * H, y: (0.62 + o * 0.02) * H }, k); out.mainG = lerpP(base.mainG, { x: -0.06 * H, y: 0.5 * H }, k); out.buste = base.buste + 0.08 * k; out.tete = 0.1 * k; break;
      case "elsa": // mains en porte-voix
        out.mainD = lerpP(base.mainD, { x: 0.14 * H, y: 0.82 * H }, k); out.mainG = lerpP(base.mainG, { x: 0.1 * H, y: 0.8 * H }, k); out.buste = base.buste + (0.15 + o * 0.04) * k; out.tete = 0.2 * k; break;
      case "durif": // bras en croix, le corps s'élève
        out.mainD = lerpP(base.mainD, { x: 0.38 * H, y: 0.76 * H }, k); out.mainG = lerpP(base.mainG, { x: -0.38 * H, y: 0.76 * H }, k); out.tete = -0.4 * k; out.etire = 1 + 0.05 * k; break;
      case "mijote": // pancarte à bout de bras
        out.mainD = lerpP(base.mainD, { x: 0.08 * H, y: (1.02 + o * 0.015) * H }, k); out.mainG = lerpP(base.mainG, { x: -0.04 * H, y: (1.0 + o * 0.015) * H }, k); out.buste = base.buste - 0.1 * k; break;
      case "trefle": // trèfle brandi, révérence
        out.mainG = lerpP(base.mainG, { x: 0.2 * H, y: 0.98 * H }, k); out.mainD = lerpP(base.mainD, { x: -0.1 * H, y: 0.36 * H }, k); out.tete = -0.3 * k; break;
      case "macron": { // marche sur place, doigt pointé
        const p = Math.sin(f * 0.22);
        out.mainD = lerpP(base.mainD, { x: 0.42 * H, y: 0.74 * H }, k); out.mainG = lerpP(base.mainG, { x: -0.08 * H, y: 0.44 * H }, k);
        out.piedD = { x: base.piedD.x, y: Math.max(0, p) * 0.12 * H * k }; out.piedG = { x: base.piedG.x, y: Math.max(0, -p) * 0.12 * H * k };
        out.buste = base.buste + 0.08 * k; break;
      }
    }
    return out;
  }
  const tir = c?.apparitions?.length ? c.apparitions[0] : Math.min(12, total * 0.4);
  if (id.startsWith("neutralB")) {
    // vise devant, recul au départ du projectile
    const k = geste(f, tir, Math.min(tir, 8), 4, total - tir - 4), recul = f >= tir ? Math.max(0, 1 - (f - tir) / 6) : 0;
    out.mainD = lerpP(base.mainD, { x: (0.44 - recul * 0.12) * H, y: 0.66 * H }, k); out.mainG = lerpP(base.mainG, { x: (0.2 - recul * 0.06) * H, y: 0.6 * H }, k);
    out.buste = base.buste + 0.12 * k - 0.25 * recul; out.vrille = k; out.bassin = { x: base.bassin.x - recul * 0.05 * H, y: base.bassin.y - 0.03 * H * k };
    return out;
  }
  if (id.startsWith("upB")) {
    const k = lisse(f / 6) * (1 - lisse((f - total + 10) / 10));
    out.mainD = lerpP(base.mainD, { x: 0.1 * H, y: 1.04 * H }, k); out.mainG = lerpP(base.mainG, { x: -0.12 * H, y: 0.5 * H }, k);
    out.piedD = lerpP(base.piedD, { x: 0.04 * H, y: 0.02 * H }, k); out.piedG = lerpP(base.piedG, { x: -0.08 * H, y: 0.1 * H }, k);
    out.buste = base.buste + borne(x.lx * 0.1, -0.3, 0.3) * k; out.etire = 1 + 0.1 * k; out.traine = k > 0.5 ? "mainD" : undefined;
    return out;
  }
  if (id.startsWith("sideB")) {
    const k = lisse(f / 6) * (1 - lisse((f - total + 10) / 10));
    out.mainD = lerpP(base.mainD, { x: 0.44 * H, y: 0.6 * H }, k); out.mainG = lerpP(base.mainG, { x: -0.3 * H, y: 0.56 * H }, k);
    out.buste = base.buste + 0.5 * k; out.tete = -0.3 * k; out.bassin = { x: base.bassin.x + 0.1 * H * k, y: base.bassin.y - 0.06 * H * k };
    out.piedG = lerpP(base.piedG, { x: -0.34 * H, y: base.piedG.y + 0.05 * H }, k); out.traine = k > 0.5 ? "mainD" : undefined;
    return out;
  }
  // bas B et le reste : le perso se ramasse, bras croisés devant lui
  const k = lisse(f / 6) * (1 - lisse((f - total + 8) / 8));
  out.mainD = lerpP(base.mainD, { x: 0.28 * H, y: 0.64 * H }, k); out.mainG = lerpP(base.mainG, { x: 0.24 * H, y: 0.5 * H }, k);
  out.bassin = { x: base.bassin.x, y: base.bassin.y - 0.06 * H * k }; out.buste = base.buste + 0.15 * k;
  return out;
}

const polaire = (o: P2, a: number, r: number): P2 => ({ x: o.x + Math.cos(a) * r, y: o.y + Math.sin(a) * r });
const ecartAngle = (a: number, b: number) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/**
 * Allonge : le bassin va chercher ce qui manque pour que le membre atteigne `vise` (fente au sol, extension en l'air), pondéré par
 * `poids` (0 à l'armement : le membre se replie sans tirer le corps).
 */
export function atteindre(out: Cibles, vise: P2, main: boolean, auSol: boolean, H: number, poids: number): void {
  const bas0 = out.bassin;
  const allonge = (main ? 0.4 : 0.5) * H * 0.96, maxX = (auSol ? (main ? 0.42 : 0.3) : 0.16) * H;
  let bas = bas0;
  for (let i = 0; i < 2; i++) {
    const org: P2 = main ? { x: bas.x + Math.sin(out.buste) * 0.27 * H, y: bas.y + Math.cos(out.buste) * 0.27 * H } : bas;
    const dx = vise.x - org.x, dy = vise.y - org.y, n = Math.hypot(dx, dy) || 1;
    const manque = Math.max(0, n - allonge) * Math.min(1, poids * 1.0001);
    const px = borne((dx / n) * manque, -maxX - (bas.x - bas0.x), maxX - (bas.x - bas0.x));
    const py = borne((dy / n) * manque, -0.25 * H, (auSol ? 0.32 : 0.12) * H);
    bas = { x: bas.x + px, y: bas.y + py };
    if (i === 0) { if (auSol && py <= 0) bas = { x: bas.x, y: bas.y - Math.abs(px) * 0.2 }; }
  }
  out.bassin = bas;
}

/** Coup classé dans une famille de gestes (`anim-coups/`) : pose des poses clés, main sur le manche, allonge, traînée. */
function ciblesFamille(e: EtatPerso, base: Cibles, x: Ctx): Cibles | null {
  const { H } = x;
  const a = ARMES[e.perso];
  const r = evaluerCoup(e, base, H, a ? { longueur: a.longueur, garde: x.st.arme ?? 0 } : null);
  if (!r) return null;
  const out = r.cibles;
  const main = r.membre === "mainD" || r.membre === "mainG";
  const avecArme = !!a && r.membre === "mainD";
  if (r.bout) {
    let vise = r.bout;
    if (avecArme) {
      const L = a!.longueur * H;
      const ep = { x: out.bassin.x + Math.sin(out.buste) * 0.27 * H, y: out.bassin.y + Math.cos(out.buste) * 0.27 * H };
      let ang = r.angleArme ?? Math.atan2(r.bout.y - ep.y, r.bout.x - ep.x);
      vise = { x: r.bout.x - Math.cos(ang) * L, y: r.bout.y - Math.sin(ang) * L };
      // pointe trop près de l'épaule : la main se pose à une distance de l'épaule et l'arme pointe de là vers le bout
      const rMin = 0.17 * H;
      if (Math.hypot(vise.x - ep.x, vise.y - ep.y) < rMin) {
        const dx = r.bout.x - ep.x, dy = r.bout.y - ep.y, d = Math.hypot(dx, dy) || 1e-6;
        const a = (rMin * rMin - L * L + d * d) / (2 * d), h2 = rMin * rMin - a * a;
        if (h2 >= 0) {
          const ux = dx / d, uy = dy / d, h = Math.sqrt(h2);
          const s1 = { x: ep.x + ux * a - uy * h, y: ep.y + uy * a + ux * h }, s2 = { x: ep.x + ux * a + uy * h, y: ep.y + uy * a - ux * h };
          vise = s1.x >= s2.x ? s1 : s2;
        } else vise = { x: ep.x + (dx / d) * rMin, y: ep.y + (dy / d) * rMin };
        ang = Math.atan2(r.bout.y - vise.y, r.bout.x - vise.x);
      }
      out.arme = r.bout;
    }
    out[r.membre] = vise;
    atteindre(out, vise, main, e.auSol, H, r.poidsFrappe);
  }
  if (e.charge > 0) out.bassin = { x: out.bassin.x + Math.sin(e.charge * 2.3) * 0.006 * H, y: out.bassin.y };
  out.traine = r.trainee ? (avecArme ? "arme" : r.membre) : undefined;
  return out;
}

/** Cibles d'un coup : armement, détente, frappe sur la hitbox active, accompagnement, retour. */
function ciblesCoup(e: EtatPerso, base: Cibles, x: Ctx): Cibles {
  const { H } = x;
  const fam = ciblesFamille(e, base, x);
  if (fam) return fam;
  const c = coupDe(e);
  if (!c || c.hitboxes.length === 0) return sansHitbox(e, base, x);
  const f = e.fa;
  const debut = Math.min(...c.hitboxes.map((h) => h.debut));
  const fin = Math.max(...c.hitboxes.map((h) => h.fin));
  const loin = (l: Hitbox[]) => l.reduce((a, b) => (Math.hypot(b.x, b.y - 0.5 * H) > Math.hypot(a.x, a.y - 0.5 * H) ? b : a));
  // hitbox de référence : la plus éloignée du corps parmi celles actives, sinon les dernières parties, sinon les premières
  const actives = c.hitboxes.filter((h) => f >= h.debut && f <= h.fin);
  const passees = c.hitboxes.filter((h) => h.debut <= f);
  const dernier = passees.length ? Math.max(...passees.map((h) => h.debut)) : debut;
  const premiere = loin(c.hitboxes.filter((h) => h.debut === debut));
  // coup qui frappe des deux côtés à la fois (tour sur soi) : le membre garde son côté, l'autre bras prend l'autre
  // (un coup qui change de côté plus d'une fois, la toupie, tient les deux côtés pendant toute sa durée)
  const ordre = [...c.hitboxes].filter((h) => Math.abs(h.x) > 0.15 * H).sort((a, b) => a.debut - b.debut);
  let bascules = 0;
  for (let i = 1; i < ordre.length; i++) if (ordre[i].debut !== ordre[i - 1].debut && ordre[i].x > 0 !== ordre[i - 1].x > 0) bascules++;
  const alterne = bascules >= 2 && f >= debut && f <= fin;
  const candidates = alterne ? c.hitboxes : actives.length ? actives : c.hitboxes.filter((h) => h.debut === dernier);
  const cote = (h: Hitbox) => (h.x >= 0) === (premiere.x >= 0);
  const memeCote = candidates.filter(cote), autreCote = candidates.filter((h) => !cote(h) && Math.abs(h.x) > 0.15 * H);
  const ref = loin(memeCote.length ? memeCote : candidates);
  const oppose = memeCote.length && autreCote.length ? loin(autreCote) : null;
  const m = membreDe(premiere, e.coup.split(":")[0], H);
  const main = m === "mainD" || m === "mainG";
  const lArme = (ref.os === "arme" || ref.os === "pointeArme") ? (ARMES[e.perso]?.longueur ?? 0) * H : 0;
  const o: P2 = main ? { x: base.bassin.x, y: base.bassin.y + 0.27 * H } : base.bassin;
  const ns = framesDetente(debut), nf = borne(Math.round((c.total - fin) * 0.35), 2, 8);
  const tA = Math.max(0, debut - ns);
  // direction de la première frappe, vue de l'épaule ou de la hanche
  const a1 = Math.atan2(premiere.y - o.y, premiere.x - o.x), r1 = Math.hypot(premiere.x - o.x, premiere.y - o.y);
  const ux = Math.cos(a1), uy = Math.sin(a1);
  const sx = ux >= -0.2 ? 1 : -1;
  // sens de l'arc d'une arme : de haut en bas par défaut, de bas en haut pour un coup vers le haut
  const derniere = loin(c.hitboxes.filter((h) => h.fin === fin));
  let sens = uy > 0.75 ? 1 : -1;
  if (ux < -0.2) sens = -sens;
  const dMulti = ecartAngle(a1, Math.atan2(derniere.y - o.y, derniere.x - o.x));
  if (derniere !== premiere && Math.abs(dMulti) > 0.3) sens = dMulti > 0 ? 1 : -1;

  const charge = Math.min(1, e.charge / 60);
  // point visé par le bout (pointe de l'arme, poing, pied) selon le temps
  let bout: P2, actif = false;
  const arme: P2 = lArme > 0 ? polaire(o, a1 - sens * (1.9 + 0.3 * charge), Math.max(lArme * 1.15, r1 * 0.75))
    : main ? { x: o.x - ux * 0.14 * H, y: o.y - uy * 0.1 * H + 0.02 * H } : { x: o.x - ux * 0.08 * H, y: o.y - 0.22 * H };
  if (f < tA) bout = lerpP(base[m], arme, sortie(f / Math.max(1, tA * 0.8)));
  else if (f < debut) {
    const u = (f - tA) / ns, p = 0.5 * u + 0.5 * u * u;
    bout = lArme > 0 ? polaire(o, a1 - sens * (1.9 + 0.3 * charge) * (1 - p), lerp(Math.max(lArme * 1.15, r1 * 0.75), r1, p)) : lerpP(arme, premiere, p);
    actif = true;
  } else if (f <= fin) {
    bout = { x: ref.x, y: ref.y }; actif = true;
    // coup à plusieurs frappes (devant puis derrière, tours) : le membre part vers la suivante avant qu'elle ne s'allume
    const avenir = c.hitboxes.filter((h) => h.debut > f);
    if (avenir.length) {
      const dn = Math.min(...avenir.map((h) => h.debut)), suivante = loin(avenir.filter((h) => h.debut === dn));
      // il quitte la frappe en cours au plus tôt une frame après son début, six frames au plus avant la suivante
      const t0 = Math.min(dn - 1, Math.max(ref.debut + 1, dn - 6));
      if (!alterne && f > t0 && Math.hypot(suivante.x - ref.x, suivante.y - ref.y) > 0.2 * H) {
        const u = lisse((f - t0) / (dn - t0)), mx = (ref.x + suivante.x) / 2, my = (ref.y + suivante.y) / 2;
        // passe près du corps plutôt qu'en ligne droite au travers
        const pli = Math.sin(u * Math.PI) * 0.5;
        bout = { x: lerp(ref.x, suivante.x, u) + (o.x - mx) * pli, y: lerp(ref.y, suivante.y, u) + (o.y - 0.15 * H - my) * pli };
      }
    }
  }
  else {
    const aF = Math.atan2(ref.y - o.y, ref.x - o.x), rF = Math.hypot(ref.x - o.x, ref.y - o.y);
    const suite: P2 = lArme > 0 ? polaire(o, aF + sens * 0.75, rF * 0.85) : { x: ref.x - ux * 0.04 * H, y: ref.y - 0.05 * H };
    if (f <= fin + nf) {
      const u = sortie((f - fin) / nf);
      bout = lArme > 0 ? polaire(o, aF + sens * 0.75 * u, lerp(rF, rF * 0.85, u)) : lerpP(ref, suite, u);
      actif = f <= fin + Math.ceil(nf / 2);
    } else {
      // retour : la pointe revient dans l'axe de l'épaule et de la main au repos (la main retrouve sa garde)
      const aR = Math.atan2(base.mainD.y - o.y, base.mainD.x - o.x), rR = Math.hypot(base.mainD.x - o.x, base.mainD.y - o.y);
      bout = lerpP(suite, lArme > 0 ? polaire(o, aR, rR + lArme) : base[m], lisse((f - fin - nf) / Math.max(1, c.total - fin - nf)));
    }
  }
  // poids des temps : armement, frappe
  const wA = f < tA ? sortie(f / Math.max(1, tA * 0.8)) : f < debut ? 1 - (f - tA) / ns : 0;
  const wS = f < tA ? 0 : f < debut ? (f - tA) / ns : f <= fin + nf ? 1 : 1 - lisse((f - fin - nf) / Math.max(1, c.total - fin - nf));
  const out: Cibles = { ...base };
  let viseMembre = bout;
  if (lArme > 0) {
    // la main est sur le manche, à une longueur d'arme de la pointe, vers l'épaule
    const dx = bout.x - o.x, dy = bout.y - o.y, n = Math.hypot(dx, dy) || 1;
    viseMembre = { x: bout.x - (dx / n) * lArme, y: bout.y - (dy / n) * lArme };
    if (f <= fin + nf) out.arme = bout;
  }
  out[m] = viseMembre;
  const haut = Math.abs(ux) < 0.45;
  // coup de pied vers le haut : le buste bascule en arrière pour laisser monter la jambe
  const chandelle = !main && uy > 0.5;
  out.buste = base.buste + (chandelle ? -0.85 * wS + 0.15 * wA : haut ? -0.1 * wS * Math.sign(uy) : main ? sx * (-0.24 * wA + 0.3 * wS) : sx * (0.12 * wA - 0.3 * wS));
  out.tete = chandelle ? 0.5 * wS : haut ? (uy > 0 ? -0.35 : 0.3) * wS : sx * (main ? 0.15 : 0.3) * wS;
  out.vrille = (m.endsWith("D") ? 1 : -1) * sx * (-0.8 * wA + wS);
  // le bassin recule et se tasse à l'armement, puis va chercher la frappe : fente, extension ou flexion de ce qui manque d'allonge
  const tr = e.charge > 0 ? Math.sin(e.charge * 2.3) * 0.008 * H : 0;
  const bas0: P2 = {
    x: base.bassin.x + (haut ? 0 : -sx * 0.07 * H * wA * (1 + charge) + (main && e.auSol ? sx * 0.1 * H * wS : 0)) + tr,
    y: base.bassin.y - (e.auSol ? 0.05 * H * wA * (1 + charge) : 0),
  };
  const allonge = (main ? 0.4 : 0.5) * H * 0.96, maxX = (e.auSol ? (main ? 0.42 : 0.3) : 0.16) * H;
  let bas = bas0;
  for (let i = 0; i < 2; i++) {
    const org: P2 = main ? { x: bas.x + Math.sin(out.buste) * 0.27 * H, y: bas.y + Math.cos(out.buste) * 0.27 * H } : bas;
    const dx = viseMembre.x - org.x, dy = viseMembre.y - org.y, n = Math.hypot(dx, dy) || 1;
    // seulement pendant la frappe : à l'armement le membre se replie, il ne tire pas le corps
    const manque = Math.max(0, n - allonge) * Math.min(1, wS * 1.0001);
    const px = borne((dx / n) * manque, -maxX - (bas.x - bas0.x), maxX - (bas.x - bas0.x));
    const py = borne((dy / n) * manque, -0.25 * H, (e.auSol ? 0.32 : 0.12) * H);
    bas = { x: bas.x + px, y: bas.y + py };
    if (i === 0) { if (e.auSol && py <= 0) bas = { x: bas.x, y: bas.y - Math.abs(px) * 0.2 }; }
  }
  out.bassin = bas;
  // membres libres : contrepoids ; le pied avant accompagne la fente
  if (main) {
    const autre: Membre = m === "mainD" ? "mainG" : "mainD";
    out[autre] = lerpP(lerpP(base[autre], { x: bas.x + sx * 0.2 * H, y: 0.6 * H }, wA), { x: bas.x - sx * 0.16 * H, y: bas.y + 0.1 * H }, wS);
    if (e.auSol) {
      const avant: Membre = sx > 0 ? "piedD" : "piedG", arriere: Membre = sx > 0 ? "piedG" : "piedD";
      const pas = bas.x - base.bassin.x;
      out[avant] = { x: base[avant].x + Math.max(0, pas * sx) * sx * 0.9, y: 0 };
      out[arriere] = { x: base[arriere].x + Math.max(0, pas * sx) * sx * 0.2, y: 0 };
    } else {
      out.piedD = lerpP(base.piedD, { x: -sx * 0.14 * H + 0.06 * H, y: base.piedD.y + 0.02 * H }, wS);
      out.piedG = lerpP(base.piedG, { x: -sx * 0.2 * H, y: base.piedG.y + 0.08 * H }, wS);
    }
  } else {
    const k = Math.max(wA * 0.5, wS);
    out.mainD = lerpP(base.mainD, chandelle ? { x: bas.x - 0.26 * H, y: bas.y - 0.1 * H } : { x: bas.x - sx * 0.22 * H, y: bas.y + 0.24 * H }, k);
    out.mainG = lerpP(base.mainG, chandelle ? { x: bas.x - 0.34 * H, y: bas.y } : { x: bas.x + sx * 0.16 * H, y: bas.y + 0.1 * H }, k);
    const autre: Membre = m === "piedD" ? "piedG" : "piedD";
    if (!e.auSol) out[autre] = lerpP(base[autre], { x: bas.x - sx * 0.08 * H, y: bas.y - 0.26 * H }, Math.max(wA, wS));
    else out[autre] = { x: base[autre].x + (bas.x - base.bassin.x) * 0.5, y: 0 };
  }
  if (oppose && f >= debut && f <= fin) {
    const libre: Membre = m === "mainG" ? "mainD" : "mainG";
    out[libre] = { x: oppose.x, y: oppose.y };
  }
  if (actif) out.traine = lArme > 0 ? "arme" : m;
  return out;
}

function cibles(e: EtatPerso, x: Ctx): Cibles {
  const { H } = x;
  const A = persoDe(e).attributs;
  switch (e.action) {
    case "attente": case "respawn": case "shieldOff":
      return attente(e, x);
    case "marche": case "dash": case "course":
      return locomotion(e, x);
    case "freinage": case "demiTour": case "pivot":
      return freinage(e, x);
    case "accroupi":
      return accroupi(x);
    case "jumpSquat": {
      // appel du saut : le corps se tasse, les bras partent en arrière
      const k = sortie((e.fa + 1) / Math.max(1, A.jumpSquat));
      const c = accroupi(x, 0.8 * k);
      c.mainD = lerpP(c.mainD, { x: -0.2 * H, y: 0.4 * H }, k); c.mainG = lerpP(c.mainG, { x: -0.26 * H, y: 0.36 * H }, k);
      c.etire = 1 - 0.1 * k;
      return c;
    }
    case "atterrissage": case "atterrissageSpecial": case "rebond": {
      // réception : écrasement qui se détend sur la durée du lag
      const k = 1 - sortie((e.fa + 1) / Math.max(4, e.lag || 6));
      const c = melanger(attente(e, x), accroupi(x), (e.action === "atterrissageSpecial" ? 1 : 0.7) * k);
      c.etire = 1 - 0.16 * k;
      c.mainD = lerpP(c.mainD, { x: 0.24 * H, y: 0.32 * H }, k); c.mainG = lerpP(c.mainG, { x: -0.2 * H, y: 0.34 * H }, k);
      return c;
    }
    case "wavedash": {
      // glissade : assis sur la jambe arrière, penché à l'opposé de la glisse
      const g = borne(x.lx / 2, -1, 1), b = accroupi(x, 0.7);
      b.buste = 0.2 - g * 0.3; b.bassin = { x: -g * 0.08 * H, y: b.bassin.y };
      b.piedD = { x: (0.12 + Math.max(0, g) * 0.18) * H, y: 0 }; b.piedG = { x: (-0.12 + Math.min(0, g) * 0.18) * H, y: 0 };
      b.mainD = { x: 0.22 * H, y: 0.44 * H }; b.mainG = { x: -0.2 * H, y: 0.46 * H };
      return b;
    }
    case "lache": {
      const b = attente(e, x);
      return { ...b, bassin: { x: -0.05 * H, y: 0.4 * H }, buste: -0.2, tete: 0.2, mainD: { x: 0.24 * H, y: 0.66 * H }, mainG: { x: 0.14 * H, y: 0.7 * H } };
    }
    case "shield": case "shieldStun":
      return garde(e, x);
    case "prise": {
      const b = repos(x);
      return { ...b, bassin: { x: 0.03 * H, y: 0.4 * H }, buste: 0.2, mainD: { x: 0.34 * H, y: 0.62 * H }, mainG: { x: 0.3 * H, y: 0.54 * H }, vrille: 0.4 };
    }
    case "tenu": {
      // tenu au col : le corps pend et se débat
      const o = Math.sin(e.fa * 0.5 + e.mash) * 0.03 * H, b = repos(x);
      return { ...b, bassin: { x: 0, y: 0.47 * H }, buste: -0.18, tete: 0.4, mainD: { x: 0.12 * H + o, y: 0.72 * H }, mainG: { x: 0.04 * H - o, y: 0.74 * H }, piedD: { x: 0.08 * H + o, y: 0.03 * H }, piedG: { x: -0.06 * H - o, y: 0.05 * H } };
    }
    case "saut": case "chute": case "chuteSpeciale": case "traverser": case "techMur": case "techPlafond":
      return aerien(e, x);
    case "airdodge": {
      const c = boule(e, x, 0);
      c.buste = 0.5; c.bassin = { x: 0, y: 0.48 * H }; c.etire = 1 + Math.min(0.12, Math.hypot(x.lx, x.ly) * 0.04);
      return c;
    }
    case "hitstun": case "lance":
      return touche(e, x);
    case "tumble":
      return culbute(e, x);
    case "etourdi": case "shieldCasse":
      return etourdi(e, x);
    case "couche":
      return couche(e, x);
    case "releve": case "tech":
      return melanger(e.action === "tech" ? accroupi(x) : couche(e, x), attente(e, x), lisse(e.fa / (e.action === "tech" ? 16 : 22)));
    case "techRoulade": case "releveRoulade": case "roulade": {
      // roulade : en boule, un tour et demi, dépliée à la fin
      const sensR = x.lx < 0 ? 1 : -1;
      const total = e.action === "roulade" ? A.roulade.total : 34;
      const u = borne(e.fa / total, 0, 1);
      return melanger(boule(e, x, sensR * lisse(u / 0.8) * Math.PI * 2), attente(e, x), lisse((u - 0.75) / 0.25));
    }
    case "esquive": {
      // esquive sur place : le corps s'efface vers le fond
      const k = geste(e.fa, 4, 4, A.esquive.intangible[1] - 4, 8), b = attente(e, x);
      return { ...b, bassin: { x: -0.06 * H * k, y: b.bassin.y - 0.04 * H * k }, buste: b.buste - 0.4 * k, tete: 0.3 * k, mainD: lerpP(b.mainD, { x: -0.1 * H, y: 0.7 * H }, k), mainG: lerpP(b.mainG, { x: -0.2 * H, y: 0.6 * H }, k), etire: 1 + 0.04 * k };
    }
    case "rebord": case "rebordReleve": case "rebordRoulade": case "rebordSaut": case "rebordAttaque":
      return auRebord(e, x);
    case "contre": {
      const b = attente(e, x);
      return { ...b, bassin: { x: -0.03 * H, y: 0.4 * H }, buste: 0.05, mainD: { x: 0.2 * H, y: 0.62 * H }, mainG: { x: 0.12 * H, y: 0.5 * H }, arme: { x: 0.16 * H, y: 1.1 * H }, vrille: 0.5 };
    }
    case "coup": case "lancer": case "releveAttaque":
      return ciblesCoup(e, !e.auSol ? {
        ...repos(x), bassin: { x: 0, y: 0.5 * H }, buste: 0.1, piedD: { x: 0.1 * H, y: 0.14 * H }, piedG: { x: -0.08 * H, y: 0.16 * H },
      } : repos(x), x);
    default:
      return attente(e, x);
  }
}

const MILIEU: Record<Membre, Joint> = { mainD: "coudeD", mainG: "coudeG", piedD: "genouD", piedG: "genouG" };

/** Pose complète depuis des cibles : buste, tête, IK des bras et des jambes, étirement, rotation du corps, arme, segment qui frappe. */
function construire(e: EtatPerso, c: Cibles, H: number, tete: P2, angleArme: number | null): Pose {
  const bassin = c.bassin;
  const sb = Math.sin(c.buste), cb = Math.cos(c.buste);
  const torse = { x: bassin.x + sb * 0.27 * H, y: bassin.y + cb * 0.27 * H };
  const cou = { x: torse.x + sb * 0.1 * H + tete.x * 0.4, y: torse.y + cb * 0.1 * H + tete.y * 0.4 };
  const at = c.buste * 0.5 + c.tete;
  const t = { x: cou.x + Math.sin(at) * 0.1 * H + tete.x * 0.6, y: cou.y + Math.cos(at) * 0.1 * H + tete.y * 0.6 };
  const v = borne(c.vrille, -1, 1);
  const eD = { x: torse.x + v * 0.05 * H, y: torse.y }, eG = { x: torse.x - v * 0.05 * H, y: torse.y };
  const hD = { x: bassin.x + v * 0.02 * H, y: bassin.y }, hG = { x: bassin.x - v * 0.02 * H, y: bassin.y };
  const bras = 0.2 * H, jambe = 0.25 * H;
  const bD = ik(eD, c.mainD, bras, bras, -1), bG = ik(eG, c.mainG, bras, bras, -1);
  const jD = ik(hD, c.piedD, jambe, jambe, 1), jG = ik(hG, c.piedG, jambe, jambe, 1);
  const j: Record<Joint, P2> = {
    bassin, torse, cou, tete: t, epauleD: eD, epauleG: eG, coudeD: bD.milieu, coudeG: bG.milieu, mainD: bD.bout, mainG: bG.bout,
    hancheD: hD, hancheG: hG, genouD: jD.milieu, genouG: jG.milieu, piedD: jD.bout, piedG: jG.bout,
  };
  if (c.etire !== 1) {
    // étirement : hauteur multipliée, largeur réduite d'autant, autour des pieds au sol ou du bassin en l'air
    const sy = c.etire, sxx = 1 / Math.sqrt(sy), py = e.auSol ? 0 : bassin.y, px = bassin.x;
    for (const k of JOINTS) { const p = j[k]; j[k] = { x: px + (p.x - px) * sxx, y: py + (p.y - py) * sy }; }
  }
  if (c.rot !== 0) {
    const o = { x: 0, y: 0.5 * H }, co = Math.cos(c.rot), si = Math.sin(c.rot);
    for (const k of JOINTS) {
      const p = j[k], dx = p.x - o.x, dy = p.y - o.y;
      j[k] = { x: o.x + dx * co - dy * si, y: o.y + dx * si + dy * co };
    }
  }
  const a = ARMES[e.perso];
  let arme: ArmeTenue | null = null;
  if (a) {
    const main = j.mainD;
    const vers = c.arme && c.rot === 0 ? c.arme : { x: main.x + (main.x - j.coudeD.x), y: main.y + (main.y - j.coudeD.y) };
    const avantBras = Math.atan2(vers.y - main.y, vers.x - main.x);
    // au repos l'arme garde l'angle de la garde du perso, entraînée en partie par l'avant-bras et par la rotation du corps
    const garde = (STYLES[e.perso].arme ?? 0) + c.rot;
    const naturel = c.arme && c.rot === 0 ? avantBras : garde + ecartAngle(garde, avantBras) * (e.action === "coup" ? 0.6 : 0.12);
    // hors d'un coup, l'arme traîne derrière la main (l'angle rattrape la cible)
    const angle = c.arme || angleArme === null ? naturel : angleArme + ecartAngle(angleArme, naturel) * 0.4;
    arme = { x: main.x, y: main.y, angle, longueur: a.longueur * H };
  }
  let frappe: Frappe | null = null;
  if (c.traine === "arme" && arme) frappe = { a: { x: arme.x, y: arme.y }, b: { x: arme.x + Math.cos(arme.angle) * arme.longueur, y: arme.y + Math.sin(arme.angle) * arme.longueur }, arme: true };
  else if (c.traine && c.traine !== "arme") frappe = { a: j[MILIEU[c.traine]], b: j[c.traine], arme: false };
  // corps qui tourne sur lui-même : le segment qui frappe est vu de profil (projeté sur le plan du jeu)
  if (c.tour && frappe) { const k = Math.cos(c.tour); frappe = { ...frappe, a: { x: frappe.a.x * k, y: frappe.a.y }, b: { x: frappe.b.x * k, y: frappe.b.y } }; }
  return c.tour ? { j, arme, frappe, tour: c.tour } : { j, arme, frappe };
}

interface EtatAnim {
  groupe: string; depuis: number; fondu: number; depart: Pose | null; derniere: Pose | null;
  /** culbute : angle accumulé */
  rot: number;
  /** tête à ressort : écart et vitesse, vitesse du corps à la frame précédente */
  tete: P2; vTete: P2; lx: number; ly: number; dir: number;
  /** buste et mains lissés pendant la locomotion */
  haut: { buste: number; mainD: P2; mainG: P2 } | null;
}

export interface Animateur {
  /** Pose du perso pour la frame logique courante (une fois par frame). */
  poser(e: EtatPerso): Pose;
  /** Oublie un perso (réapparition, retrait). */
  oublier(port: number): void;
}

export function creerAnimateur(): Animateur {
  const etats = new Map<number, EtatAnim>();
  return {
    poser(e) {
      const A = persoDe(e).attributs;
      const H = hauteurPose(e.perso, A.hauteurEcb);
      const lx = (e.vx + e.kbx) * e.dir, ly = e.vy + e.kby;
      let s = etats.get(e.port);
      if (!s) { s = { groupe: groupe(e), depuis: FONDU, fondu: FONDU, depart: null, derniere: null, rot: 0, tete: { x: 0, y: 0 }, vTete: { x: 0, y: 0 }, lx, ly, dir: e.dir, haut: null }; etats.set(e.port, s); }
      const g = groupe(e);
      if (g !== s.groupe) {
        s.groupe = g; s.depuis = 0; s.depart = s.derniere;
        // avant un coup rapide, le fondu finit avant la première frame active
        const c = e.action === "coup" ? coupDe(e) : undefined;
        s.fondu = c?.hitboxes.length ? borne(Math.min(...c.hitboxes.map((h) => h.debut)) - 1, 1, FONDU) : FONDU;
      } else s.depuis++;
      // culbute : tourne d'autant plus vite que l'éjection est forte, dans le sens de l'éjection
      if (e.action === "tumble") { if (e.hitlag === 0) s.rot += borne(Math.hypot(lx, ly) * 0.07, 0.1, 0.42) * (lx < 0 ? 1 : -1); }
      else s.rot = 0;
      // tête à ressort : elle reste en arrière des accélérations (pas pendant le gel d'un coup ni à un demi-tour)
      if (e.hitlag === 0 && s.dir === e.dir) {
        const ax = borne(lx - s.lx, -3, 3), ay = borne(ly - s.ly, -3, 3);
        s.vTete = { x: (s.vTete.x - s.tete.x * 0.22 - ax * 0.3) * 0.74, y: (s.vTete.y - s.tete.y * 0.22 - ay * 0.2) * 0.74 };
        const m = 0.05 * H;
        s.tete = { x: borne(s.tete.x + s.vTete.x, -m, m), y: borne(s.tete.y + s.vTete.y, -m, m) };
      }
      s.lx = lx; s.ly = ly; s.dir = e.dir;
      const c = cibles(e, { H, st: STYLES[e.perso], lx, ly, rot: s.rot, demi: A.largeurEcb / 2 });
      if (g === "loco") {
        if (s.haut) {
          c.buste = lerp(s.haut.buste, c.buste, 0.3);
          c.mainD = lerpP(s.haut.mainD, c.mainD, 0.5); c.mainG = lerpP(s.haut.mainG, c.mainG, 0.5);
        }
        s.haut = { buste: c.buste, mainD: c.mainD, mainG: c.mainG };
      } else s.haut = null;
      const cible = construire(e, c, H, e.action === "coup" ? { x: 0, y: 0 } : s.tete, s.derniere?.arme ? s.derniere.arme.angle : null);
      let p = cible;
      if (s.depart && s.depuis < s.fondu) {
        const t = lisse((s.depuis + 1) / s.fondu);
        const j = {} as Record<Joint, P2>;
        for (const k of JOINTS) j[k] = lerpP(s.depart.j[k], cible.j[k], t);
        p = { j, arme: cible.arme ? { ...cible.arme, x: j.mainD.x, y: j.mainD.y } : null, frappe: cible.frappe, ...(cible.tour ? { tour: cible.tour } : {}) };
      }
      s.derniere = p;
      return p;
    },
    oublier(port) { etats.delete(port); },
  };
}

/** Pose interpolée entre deux frames logiques (rendu à la fréquence de l'écran). */
export function interpolerPose(a: Pose, b: Pose, t: number): Pose {
  const j = {} as Record<Joint, P2>;
  for (const k of JOINTS) j[k] = lerpP(a.j[k], b.j[k], t);
  const arme = b.arme ? { ...b.arme, x: j.mainD.x, y: j.mainD.y, angle: a.arme ? a.arme.angle + ecartAngle(a.arme.angle, b.arme.angle) * t : b.arme.angle } : null;
  // un tour qui s'arrête (retour à 0 depuis un multiple de 2π) n'est pas rejoué à l'envers : saut direct
  const ta = a.tour ?? 0, tb = b.tour ?? 0;
  const tour = Math.abs(tb - ta) > Math.PI ? tb : ta + (tb - ta) * t;
  return tour ? { j, arme, frappe: b.frappe, tour } : { j, arme, frappe: b.frappe };
}
