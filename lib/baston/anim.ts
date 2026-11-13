/**
 * Animation des persos (PUR, sans three) : une pose 2D par perso et par frame logique, lue sur l'état du moteur, jamais l'inverse.
 * Squelette commun (bassin, torse, cou, tête, épaules, coudes, mains, hanches, genoux, pieds) en unités de Melee dans le repère du perso
 * (x vers l'avant, y vers le haut, origine aux pieds). Poses clés par action ; coups guidés par les hitboxes (anticipation, frappe sur la
 * hitbox active, retour) ; cinématique inverse à deux os pour bras et jambes ; pieds plantés pendant la course (aucun glissement) ;
 * fondus de 6 frames entre deux actions ; main sur l'arme. Le rendu interpole entre deux poses à la fréquence de l'écran.
 */
import { coupDe } from "./attaques";
import { persoDe, type EtatPerso } from "./perso";
import type { Hitbox, IdPerso } from "./persos/types";

export const JOINTS = [
  "bassin", "torse", "cou", "tete", "epauleD", "epauleG", "coudeD", "coudeG", "mainD", "mainG",
  "hancheD", "hancheG", "genouD", "genouG", "piedD", "piedG",
] as const;
export type Joint = (typeof JOINTS)[number];
export interface P2 { x: number; y: number }
export interface ArmeTenue { x: number; y: number; angle: number; longueur: number }
export interface Pose { j: Record<Joint, P2>; arme: ArmeTenue | null }

/** Arme tenue en main droite, longueur en fraction de la hauteur du perso. */
export const ARMES: Partial<Record<IdPerso, { nom: string; longueur: number }>> = {
  elsa: { nom: "louche", longueur: 0.36 },
  trefle: { nom: "couteau", longueur: 0.42 },
  mijote: { nom: "cocotte", longueur: 0.22 },
};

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

/** Cibles d'une pose avant l'IK : bassin, inclinaison du buste, mains, pieds, rotation du corps entier. */
interface Cibles { bassin: P2; buste: number; mainD: P2; mainG: P2; piedD: P2; piedG: P2; rot: number; arme?: P2 }

const LOCO = new Set(["marche", "dash", "course", "freinage", "demiTour", "pivot"]);
const AIR = new Set(["saut", "chute", "chuteSpeciale", "airdodge"]);

/** Groupe d'une action pour les fondus (la locomotion ne fond pas : les pieds restent plantés). */
const groupe = (e: EtatPerso): string => (e.action === "coup" ? `coup:${e.coup}` : LOCO.has(e.action) ? "loco" : e.action);

function repos(H: number): Cibles {
  return {
    bassin: { x: 0, y: 0.46 * H }, buste: 0.05,
    mainD: { x: 0.12 * H, y: 0.42 * H }, mainG: { x: -0.06 * H, y: 0.44 * H },
    piedD: { x: 0.1 * H, y: 0 }, piedG: { x: -0.1 * H, y: 0 }, rot: 0,
  };
}

/** Pied pendant la locomotion : appui planté (recule exactement de l'avance du perso), puis pas en l'air. */
function piedMarche(s: number, decalage: number, L: number, H: number): P2 {
  const f = ((s + decalage) % 1 + 1) % 1;
  if (f < 0.5) return { x: 0.25 * L - f * L, y: 0 };
  return { x: -0.25 * L + (f - 0.5) * L, y: Math.sin(((f - 0.5) / 0.5) * Math.PI) * 0.15 * H };
}

/** Membre qui porte une hitbox : bras droit pour l'arme, sinon celui de l'os. */
const membreDe = (os: string): "mainD" | "mainG" | "piedD" | "piedG" => {
  if (os === "mainG") return "mainG";
  if (os === "piedD" || os === "genouD") return "piedD";
  if (os === "piedG" || os === "genouG") return "piedG";
  return "mainD";
};

/** Cibles d'un coup : anticipation avant la première hitbox, frappe sur la hitbox active, retour ensuite. */
function ciblesCoup(e: EtatPerso, base: Cibles, H: number): Cibles {
  const c = coupDe(e);
  if (!c || c.hitboxes.length === 0) {
    const t = lisse(e.fa / 8);
    return { ...base, mainD: lerpP(base.mainD, { x: 0.35 * H, y: 0.62 * H }, t), mainG: lerpP(base.mainG, { x: 0.28 * H, y: 0.58 * H }, t) };
  }
  const f = e.fa;
  const debut = Math.min(...c.hitboxes.map((h) => h.debut));
  const fin = Math.max(...c.hitboxes.map((h) => h.fin));
  // hitbox de référence : la plus éloignée du corps parmi celles actives (ou les premières)
  const actives = c.hitboxes.filter((h) => f >= h.debut && f <= h.fin);
  const ref: Hitbox = (actives.length ? actives : c.hitboxes.filter((h) => h.debut === debut))
    .reduce((a, b) => (Math.hypot(b.x, b.y - 0.5 * H) > Math.hypot(a.x, a.y - 0.5 * H) ? b : a));
  const m = membreDe(ref.os);
  const out: Cibles = { ...base };
  const lArme = (ARMES[e.perso]?.longueur ?? 0) * H;
  let frappe: P2 = { x: ref.x, y: ref.y };
  if ((ref.os === "arme" || ref.os === "pointeArme") && lArme > 0) {
    const ep = { x: base.bassin.x, y: base.bassin.y + 0.27 * H };
    const dx = ref.x - ep.x, dy = ref.y - ep.y, n = Math.hypot(dx, dy) || 1;
    out.arme = { x: ref.x, y: ref.y };
    frappe = { x: ref.x - (dx / n) * lArme, y: ref.y - (dy / n) * lArme };
  }
  const arrière: P2 = m.startsWith("main") ? { x: -0.25 * H, y: 0.62 * H } : { x: -0.12 * H, y: 0.28 * H };
  let t: P2;
  if (f < debut) {
    const u = f / Math.max(1, debut);
    t = u < 0.5 ? lerpP(base[m], arrière, lisse(u * 2)) : lerpP(arrière, frappe, lisse((u - 0.5) * 2));
  } else if (f <= fin) t = frappe;
  else t = lerpP(frappe, base[m], lisse((f - fin) / Math.max(1, c.total - fin)));
  out[m] = t;
  // le corps s'engage vers la frappe quand elle est loin (fente)
  const engage = f >= debut - 2 && f <= fin + 4 ? Math.max(0, Math.min(0.35 * H, frappe.x - 0.45 * H)) : 0;
  out.bassin = { x: base.bassin.x + engage, y: base.bassin.y - engage * 0.25 };
  out.buste = base.buste + (frappe.x > 0 ? 0.25 : -0.15) * (f >= debut && f <= fin ? 1 : 0.4);
  if (out.arme && f > fin) out.arme = undefined;
  return out;
}

function cibles(e: EtatPerso, H: number): Cibles {
  const b = repos(H);
  const respire = Math.sin(e.fa * 0.08) * 0.01 * H;
  b.bassin.y += respire;
  switch (e.action) {
    case "attente": case "atterrissage": case "atterrissageSpecial": case "wavedash": case "lache": case "rebond":
      if (e.action !== "attente") b.bassin.y -= 0.08 * H;
      return b;
    case "marche": case "dash": case "course": case "freinage": case "demiTour": case "pivot": {
      const L = e.action === "marche" ? 0.5 * H : 0.95 * H;
      const s = (e.x * e.dir) / L;
      b.piedD = piedMarche(s, 0, L, H);
      b.piedG = piedMarche(s, 0.5, L, H);
      const bal = Math.sin(((s % 1) + 1) % 1 * Math.PI * 2);
      b.mainD = { x: 0.05 * H - bal * 0.18 * H, y: 0.45 * H };
      b.mainG = { x: 0.05 * H + bal * 0.18 * H, y: 0.45 * H };
      b.buste = e.action === "marche" ? 0.08 : 0.32;
      // bassin assez bas pour que la jambe atteigne toujours le pied d'appui (sinon l'IK le tire et il glisse)
      b.bassin.y = (e.action === "marche" ? 0.42 : 0.38) * H;
      return b;
    }
    case "accroupi": case "jumpSquat":
      return { ...b, bassin: { x: 0, y: 0.28 * H }, buste: 0.35, mainD: { x: 0.2 * H, y: 0.3 * H }, mainG: { x: 0.12 * H, y: 0.28 * H } };
    case "shield": case "shieldStun": case "shieldOff": case "prise":
      return { ...b, bassin: { x: 0, y: 0.38 * H }, buste: 0.2, mainD: { x: 0.3 * H, y: 0.55 * H }, mainG: { x: 0.25 * H, y: 0.5 * H } };
    case "saut": case "chute": case "chuteSpeciale": case "airdodge":
      return {
        ...b, bassin: { x: 0, y: 0.5 * H }, buste: 0.1,
        piedD: { x: 0.12 * H, y: 0.12 * H }, piedG: { x: -0.08 * H, y: 0.18 * H },
        mainD: { x: 0.2 * H, y: 0.7 * H }, mainG: { x: -0.18 * H, y: 0.66 * H },
      };
    case "hitstun": case "tenu": case "etourdi": case "shieldCasse":
      return { ...b, buste: -0.35, mainD: { x: -0.15 * H, y: 0.75 * H }, mainG: { x: -0.2 * H, y: 0.7 * H } };
    case "tumble":
      return { ...b, buste: -0.3, rot: e.fa * 0.22, piedD: { x: 0.15 * H, y: 0.1 * H }, piedG: { x: -0.1 * H, y: 0.15 * H } };
    case "couche": case "tech": case "techRoulade": case "releve": case "releveRoulade":
      return { ...b, rot: e.action === "couche" ? -Math.PI / 2 : 0, bassin: { x: 0, y: 0.3 * H } };
    case "rebord": case "rebordReleve": case "rebordRoulade": case "rebordSaut":
      return {
        ...b, bassin: { x: -0.05 * H, y: 0.45 * H }, buste: 0,
        mainD: { x: 0.12 * H, y: 1.02 * H }, mainG: { x: 0.08 * H, y: 1.0 * H },
        piedD: { x: 0, y: 0 }, piedG: { x: -0.06 * H, y: 0.05 * H },
      };
    case "roulade": case "esquive":
      return { ...b, bassin: { x: 0, y: 0.3 * H }, buste: 0.6, rot: e.action === "roulade" ? e.fa * 0.3 : 0 };
    case "coup":
      return ciblesCoup(e, !e.auSol ? {
        ...b, bassin: { x: 0, y: 0.5 * H }, piedD: { x: 0.1 * H, y: 0.14 * H }, piedG: { x: -0.08 * H, y: 0.16 * H },
      } : b, H);
    default:
      return b;
  }
}

/** Pose complète depuis des cibles : buste, tête, IK des bras et des jambes, arme, rotation du corps. */
function construire(e: EtatPerso, c: Cibles, H: number): Pose {
  const bassin = c.bassin;
  const torse = { x: bassin.x + Math.sin(c.buste) * 0.27 * H, y: bassin.y + Math.cos(c.buste) * 0.27 * H };
  const cou = { x: torse.x + Math.sin(c.buste) * 0.1 * H, y: torse.y + Math.cos(c.buste) * 0.1 * H };
  const tete = { x: cou.x + Math.sin(c.buste * 0.5) * 0.1 * H, y: cou.y + Math.cos(c.buste * 0.5) * 0.1 * H };
  const bras = 0.2 * H, jambe = 0.25 * H;
  const bD = ik(torse, c.mainD, bras, bras, -1), bG = ik(torse, c.mainG, bras, bras, -1);
  const jD = ik(bassin, c.piedD, jambe, jambe, 1), jG = ik(bassin, c.piedG, jambe, jambe, 1);
  const j: Record<Joint, P2> = {
    bassin, torse, cou, tete, epauleD: torse, epauleG: torse, coudeD: bD.milieu, coudeG: bG.milieu, mainD: bD.bout, mainG: bG.bout,
    hancheD: bassin, hancheG: bassin, genouD: jD.milieu, genouG: jG.milieu, piedD: jD.bout, piedG: jG.bout,
  };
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
    arme = { x: main.x, y: main.y, angle: Math.atan2(vers.y - main.y, vers.x - main.x), longueur: a.longueur * H };
  }
  return { j, arme };
}

interface EtatAnim { groupe: string; depuis: number; depart: Pose | null; derniere: Pose | null }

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
      const H = persoDe(e).attributs.hauteurEcb * 1.15;
      let s = etats.get(e.port);
      if (!s) { s = { groupe: groupe(e), depuis: FONDU, depart: null, derniere: null }; etats.set(e.port, s); }
      const g = groupe(e);
      if (g !== s.groupe) { s.groupe = g; s.depuis = 0; s.depart = s.derniere; }
      else s.depuis++;
      const cible = construire(e, cibles(e, H), H);
      let p = cible;
      if (s.depart && s.depuis < FONDU) {
        const t = lisse((s.depuis + 1) / FONDU);
        const j = {} as Record<Joint, P2>;
        for (const k of JOINTS) j[k] = lerpP(s.depart.j[k], cible.j[k], t);
        p = { j, arme: cible.arme ? { ...cible.arme, x: j.mainD.x, y: j.mainD.y } : null };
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
  const arme = b.arme ? { ...b.arme, x: j.mainD.x, y: j.mainD.y, angle: a.arme ? lerp(a.arme.angle, b.arme.angle, t) : b.arme.angle } : null;
  return { j, arme };
}
