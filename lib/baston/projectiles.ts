/**
 * Projectiles des persos (rugissement laser, frite, spore, burger boomerang, explosion de la cocotte-minute) et arsenal du monde
 * (projectiles + objets + hasard + compteur d'identifiants). Déplacement, durée de vie, collisions avec le stage, retour du boomerang,
 * réflexion (réflecteurs et powershield), hitboxes placées dans le monde. Pur, déterministe.
 *
 * Âge : 0 à la frame d'apparition ; `pasProjectiles` l'avance avant la résolution des coups, la frame de vie jouée est `age`
 * (1 à la première résolution), comparée aux `debut` / `fin` des hitboxes de la table du perso.
 */
import type { Rng } from "./contrat";
import { creerRng } from "./rng";
import { horsBlast, resoudreEcb } from "./collision";
import type { HitboxMonde } from "./attaques";
import type { EtatObjet } from "./objets";
import { PERSOS } from "./persos";
import type { Hitbox, IdPerso, Projectile } from "./persos/types";
import type { EtatPerso } from "./perso";
import type { Stage } from "./stages";

export interface EtatProjectile {
  id: number;
  perso: IdPerso;
  /** identifiant du projectile dans la table du perso (`rugissement`, `frite`…), ou `explosion:<objet>` */
  type: string;
  /** port du propriétaire (change à la réflexion) */
  port: number;
  /** coup qui l'a créé (staling) */
  coup: string;
  x: number; y: number; vx: number; vy: number;
  age: number;
  dir: 1 | -1;
  /** multiplicateur de dégâts (charge, réflexion) */
  mult: number;
  /** victimes déjà touchées : "1;3;" */
  touches: string;
  /** boomerang : 0 aller, 1 retour */
  retour: number;
  /** peut toucher son propriétaire (explosion) */
  toucheProprio: boolean;
  /** à retirer en fin de frame */
  fini: boolean;
}

/** Tout ce que les persos créent dans le monde : sérialisé avec lui (tâche 13). */
export interface Arsenal {
  projectiles: EtatProjectile[];
  objets: EtatObjet[];
  rng: Rng;
  prochainId: number;
}

export const creerArsenal = (graine = 1): Arsenal => ({ projectiles: [], objets: [], rng: creerRng(graine), prochainId: 1 });

/** Réglages communs (estimés, cf. MANQUES.md). */
export const PROJ = {
  /** facteur de vitesse et de dégâts d'un projectile réfléchi par un réflecteur (Melee : × 1,5 pour le shine) */
  multReflexion: 1.5,
  /** boomerang : âge à partir duquel il revient, et distance où le lanceur le rattrape */
  retourAge: 40,
  attrape: 8,
  /** ECB d'un projectile pour les collisions avec le stage */
  demi: 1,
} as const;

export const defProjectile = (perso: IdPerso, type: string): Projectile | undefined => PERSOS[perso].projectiles.find((p) => p.id === type);

/** Hitboxes d'un projectile (explosion : celles de l'objet qui explose ; retour du boomerang : `retourHitboxes`). */
export function hitboxesProjectile(p: EtatProjectile): Hitbox[] {
  if (p.type.startsWith("explosion:")) return defProjectile(p.perso, p.type.slice(10))?.hitboxes ?? [];
  const d = defProjectile(p.perso, p.type);
  if (!d) return [];
  return p.retour === 1 && d.retourHitboxes ? d.retourHitboxes : d.hitboxes;
}

const dureeDe = (p: EtatProjectile): number => (p.type.startsWith("explosion:") ? 2 : defProjectile(p.perso, p.type)?.duree ?? 1);

export function creerProjectile(ar: Arsenal, e: EtatPerso, type: string, x: number, y: number, vx: number, vy: number, mult = 1): EtatProjectile {
  const p: EtatProjectile = {
    id: ar.prochainId++, perso: e.perso, type, port: e.port, coup: e.coup.split(":")[0], x, y, vx, vy, age: 0, dir: vx < 0 ? -1 : vx > 0 ? 1 : e.dir,
    mult, touches: "", retour: 0, toucheProprio: false, fini: false,
  };
  ar.projectiles.push(p);
  return p;
}

/** Réfléchit un projectile : il change de propriétaire, repart dans l'autre sens, plus vite et plus fort. */
export function reflechir(p: EtatProjectile, par: EtatPerso, mult: number = PROJ.multReflexion): void {
  const d = defProjectile(p.perso, p.type);
  if (d?.reflechissable === false || p.type.startsWith("explosion:")) return;
  p.port = par.port;
  p.vx = -p.vx * mult;
  p.dir = p.vx < 0 ? -1 : 1;
  p.mult *= mult;
  p.touches = "";
  p.retour = 0;
}

/** Une frame de projectiles : âge, retour du boomerang, gravité, collisions, durée, blast zones. */
export function pasProjectiles(ar: Arsenal, persos: readonly EtatPerso[], stage: Stage, transformer: (p: EtatProjectile) => void): void {
  for (const p of ar.projectiles) {
    if (p.fini) continue;
    p.age++;
    const d = defProjectile(p.perso, p.type);
    if (p.age > dureeDe(p)) {
      p.fini = true;
      if (d?.objet) transformer(p);
      continue;
    }
    if (d?.retour) {
      const proprio = persos.find((e) => e.port === p.port);
      if (p.retour === 0 && p.age >= PROJ.retourAge) { p.retour = 1; p.touches = ""; }
      if (p.retour === 1 && proprio) {
        const cx = proprio.x, cy = proprio.y + 6;
        const dx = cx - p.x, dy = cy - p.y, n = Math.hypot(dx, dy);
        if (n <= PROJ.attrape) { p.fini = true; continue; }
        const v = d.vitesse;
        p.vx = (dx / n) * v; p.vy = (dy / n) * v;
        p.dir = p.vx < 0 ? -1 : 1;
      }
    } else if (d) p.vy -= d.gravite;
    if (p.type.startsWith("explosion:")) continue;
    const r = resoudreEcb({ x: p.x, y: p.y }, { x: p.vx, y: p.vy }, { haut: PROJ.demi * 2, bas: 0, demiLargeur: PROJ.demi }, stage, true);
    p.x = r.pos.x; p.y = r.pos.y;
    if (!d?.retour && (r.mur !== 0 || r.plafond || r.auSol)) p.fini = true;
    if (horsBlast({ x: p.x, y: p.y }, stage)) p.fini = true;
  }
  ar.projectiles = ar.projectiles.filter((p) => !p.fini);
}

/** Hitboxes actives d'un projectile, placées dans le monde (lues après `pasProjectiles`). */
export function hitboxesMondeProjectile(p: EtatProjectile): HitboxMonde[] {
  if (p.fini) return [];
  const out: HitboxMonde[] = [];
  for (const h of hitboxesProjectile(p)) if (p.age >= h.debut && p.age <= h.fin) out.push({ port: p.port, h, x: p.x + h.x * p.dir, y: p.y + h.y, mult: p.mult });
  return out;
}
