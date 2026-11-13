/**
 * Objets créés par les persos (P+) : carottes bio de Sylvain Durif (avec tirages rares), cocotte-minute et burger d'Elsa.
 * On les tient, on les lance dans 4 directions (relance), on les rattrape en l'air (A ou Z), on les lâche en l'air (Z-drop),
 * on les ramasse au sol (A). La cocotte-minute explose au bout de sa mèche ou au contact d'un perso une fois lancée. Pur.
 */
import { horsBlast, resoudreEcb, solSous } from "./collision";
import type { HitboxMonde } from "./attaques";
import type { Lecture } from "./mouvement";
import { persoDe, type EtatPerso } from "./perso";
import { defProjectile, type Arsenal } from "./projectiles";
import type { Hitbox, IdPerso } from "./persos/types";
import type { Stage } from "./stages";

export type EtatObjetPhase = "sol" | "vol" | "tenu";

export interface EtatObjet {
  id: number;
  /** perso dont la table définit l'objet */
  perso: IdPerso;
  type: string;
  /** index du tirage (carottes), −1 sinon */
  tirage: number;
  /** dernier lanceur (crédit du KO), −1 si personne */
  port: number;
  /** port qui le tient (−1) */
  porteur: number;
  phase: EtatObjetPhase;
  x: number; y: number; vx: number; vy: number;
  age: number;
  /** frames avant l'explosion (cocotte-minute), −1 sans mèche */
  meche: number;
  /** lancé (ses hitboxes sont actives jusqu'au sol) ; un Z-drop ne l'est pas */
  lance: boolean;
  touches: string;
  fini: boolean;
}

/** Vitesses de lancer et portées (estimées, cf. MANQUES.md). */
export const OBJ = {
  avant: { vx: 3.6, vy: 1 },
  arriere: { vx: -3.6, vy: 1 },
  haut: { vx: 0, vy: 4.6 },
  bas: { vx: 0, vy: -4.6 },
  /** portée du ramassage au sol et du rattrapage en l'air (u) */
  portee: 10,
  /** gravité minimale d'un objet (le burger n'en a pas en vol) */
  gravite: 0.12,
  chuteMax: 3,
  /** friction au sol */
  friction: 0.2,
} as const;

const defObjet = (o: EtatObjet) => defProjectile(o.perso, o.type);

/** Main du perso (position d'un objet tenu). */
export function main(e: EtatPerso): { x: number; y: number } {
  const A = persoDe(e).attributs;
  return { x: e.x + e.dir * (A.largeurEcb / 2 + 1.5), y: e.y + A.hauteurEcb * 0.5 };
}

export function creerObjet(ar: Arsenal, e: EtatPerso, type: string, tirage = -1): EtatObjet {
  const d = defProjectile(e.perso, type);
  const m = main(e);
  const o: EtatObjet = {
    id: ar.prochainId++, perso: e.perso, type, tirage, port: e.port, porteur: e.port, phase: "tenu", x: m.x, y: m.y, vx: 0, vy: 0, age: 0,
    meche: type === "cocotte" ? d?.duree ?? 180 : -1, lance: false, touches: "", fini: false,
  };
  ar.objets.push(o);
  e.objet = o.id;
  return o;
}

/** Tirage pondéré (carottes) avec le hasard du monde. */
export function tirer(poids: readonly number[], u: number): number {
  const total = poids.reduce((s, p) => s + p, 0);
  let x = u * total;
  for (let i = 0; i < poids.length; i++) { x -= poids[i]; if (x < 0) return i; }
  return poids.length - 1;
}

/** Hitbox d'un objet lancé (tirage pour les carottes). La cocotte n'a pas de hitbox propre : elle explose au contact. */
export function hitboxObjet(o: EtatObjet): Hitbox | null {
  const d = defObjet(o);
  if (!d || o.type === "cocotte") return null;
  if (o.tirage >= 0 && d.tirages) return d.tirages[o.tirage].hitbox;
  return d.hitboxes[0] ?? null;
}

export function hitboxesMondeObjet(o: EtatObjet): HitboxMonde[] {
  if (o.fini || o.phase !== "vol" || !o.lance) return [];
  const h = o.type === "cocotte" ? { ...defObjet(o)!.hitboxes[0], degats: 0, rayon: 2.5 } : hitboxObjet(o);
  if (!h) return [];
  return [{ port: o.port, h: { ...h, x: 0, y: 0 }, x: o.x, y: o.y, mult: 1 }];
}

const tenu = (ar: Arsenal, e: EtatPerso): EtatObjet | undefined => (e.objet >= 0 ? ar.objets.find((o) => o.id === e.objet && !o.fini) : undefined);

/** Lance l'objet tenu selon la direction (stick ou C-stick) ; neutre = devant. */
export function lancerObjet(ar: Arsenal, e: EtatPerso, x: number, y: number): boolean {
  const o = tenu(ar, e);
  if (!o) return false;
  let v: { vx: number; vy: number } = OBJ.avant;
  if (Math.abs(y) > Math.abs(x) && Math.abs(y) >= 0.5) v = y > 0 ? OBJ.haut : OBJ.bas;
  else if (Math.abs(x) >= 0.3 && Math.sign(x) !== e.dir) v = OBJ.arriere;
  o.phase = "vol"; o.porteur = -1; o.port = e.port; o.lance = true; o.touches = "";
  o.vx = v.vx * e.dir + e.vx * 0.5; o.vy = v.vy;
  e.objet = -1;
  return true;
}

/** Z-drop : lâche l'objet en l'air, sans vitesse ni hitbox. */
export function lacherObjet(ar: Arsenal, e: EtatPerso): boolean {
  const o = tenu(ar, e);
  if (!o) return false;
  o.phase = "vol"; o.porteur = -1; o.lance = false; o.vx = 0; o.vy = 0;
  e.objet = -1;
  return true;
}

/** Prend un objet (ramassage au sol ou rattrapage en l'air). */
function prendre(e: EtatPerso, o: EtatObjet): void {
  o.phase = "tenu"; o.porteur = e.port; o.lance = false; o.vx = 0; o.vy = 0; o.touches = "";
  e.objet = o.id;
}

/** Objet à portée : en vol pour un rattrapage, au sol pour un ramassage. */
function objetProche(ar: Arsenal, e: EtatPerso, phase: EtatObjetPhase): EtatObjet | null {
  const A = persoDe(e).attributs;
  const cy = e.y + A.hauteurEcb * 0.5;
  let best: EtatObjet | null = null, dMin = Infinity;
  for (const o of ar.objets) {
    if (o.fini || o.phase !== phase) continue;
    const d = phase === "sol" ? (Math.abs(o.y - e.y) <= 4 ? Math.abs(o.x - e.x) : Infinity) : Math.hypot(o.x - e.x, o.y - cy);
    if (d <= OBJ.portee && (d < dMin || (d === dMin && best && o.id < best.id))) { dMin = d; best = o; }
  }
  return best;
}

/**
 * Décisions liées aux objets depuis un état qui a la main : lancer (A, Z ou C-stick), Z-drop en l'air (Z sans direction),
 * rattraper en l'air (A ou Z), ramasser au sol (A). Rend vrai si l'entrée est consommée.
 */
export function deciderObjet(ar: Arsenal, e: EtatPerso, l: Lecture): boolean {
  if (tenu(ar, e)) {
    const c = l.cSmashX || l.cSmashY;
    if (!e.auSol && l.z && l.sx === 0 && l.sy === 0) return lacherObjet(ar, e);
    if (l.a || l.z || c) return lancerObjet(ar, e, c ? l.cx : l.sx, c ? l.cy : l.sy);
    return false;
  }
  if (e.objet >= 0) e.objet = -1;
  if (l.a || l.z) {
    const vol = objetProche(ar, e, "vol");
    if (vol) { prendre(e, vol); return true; }
  }
  if (l.a && e.auSol) {
    const sol = objetProche(ar, e, "sol");
    if (sol) { prendre(e, sol); return true; }
  }
  return false;
}

/** Explosion d'une cocotte-minute : une hitbox d'une frame qui touche tout le monde, lanceur compris. */
function exploser(ar: Arsenal, o: EtatObjet, persos: readonly EtatPerso[]): void {
  o.fini = true;
  const porteur = persos.find((e) => e.port === o.porteur);
  if (porteur && porteur.objet === o.id) porteur.objet = -1;
  ar.projectiles.push({
    id: ar.prochainId++, perso: o.perso, type: `explosion:${o.type}`, port: o.port, coup: "downB", x: o.x, y: o.y, vx: 0, vy: 0, age: 0,
    dir: 1, mult: 1, touches: "", retour: 0, toucheProprio: true, fini: false,
  });
}

/** Un objet lancé a touché un perso : la cocotte explose, les autres disparaissent. */
export function objetTouche(ar: Arsenal, o: EtatObjet, persos: readonly EtatPerso[]): void {
  if (o.type === "cocotte") exploser(ar, o, persos);
  else o.fini = true;
}

/** Une frame d'objets : suivi de la main, mèche, gravité, collisions, durée de vie. */
export function pasObjets(ar: Arsenal, persos: readonly EtatPerso[], stage: Stage): void {
  for (const o of ar.objets) {
    if (o.fini) continue;
    o.age++;
    if (o.meche > 0 && --o.meche === 0) { exploser(ar, o, persos); continue; }
    const d = defObjet(o);
    if (o.phase === "tenu") {
      const p = persos.find((e) => e.port === o.porteur);
      if (!p || p.objet !== o.id || p.action === "elimine" || p.action === "respawn") { o.phase = "vol"; o.porteur = -1; o.lance = false; continue; }
      const m = main(p);
      o.x = m.x; o.y = m.y;
      continue;
    }
    if (o.meche < 0 && d && o.phase === "sol" && o.age > d.duree) { o.fini = true; continue; }
    if (o.phase === "vol") o.vy = Math.max(o.vy - Math.max(OBJ.gravite, d?.gravite ?? 0), -OBJ.chuteMax);
    else o.vx = Math.abs(o.vx) <= OBJ.friction ? 0 : o.vx - Math.sign(o.vx) * OBJ.friction;
    const r = resoudreEcb({ x: o.x, y: o.y }, { x: o.vx, y: o.phase === "sol" ? 0 : o.vy }, { haut: 2, bas: 0, demiLargeur: 1 }, stage, false);
    o.x = r.pos.x; o.y = r.pos.y;
    if (r.mur !== 0) o.vx = -o.vx * 0.5;
    if (r.auSol) { o.phase = "sol"; o.vy = 0; o.lance = false; }
    else if (o.phase === "sol" && !solSous({ x: o.x, y: o.y }, stage, false)) o.phase = "vol";
    if (horsBlast({ x: o.x, y: o.y }, stage)) o.fini = true;
  }
  ar.objets = ar.objets.filter((o) => !o.fini);
}
