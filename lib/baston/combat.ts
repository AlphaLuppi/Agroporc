/**
 * Résolution des coups (Melee / P+) : hitbox contre hurtbox (cercle contre capsule), une touche par groupe, par victime et par instance,
 * intangibilité, clank sol-sol (écart de dégâts ≤ 9 : les deux rebondissent ; au-delà le plus faible seul), pas de clank pour les aériens,
 * hitlag des deux persos, knockback avec DI / SDI / ASDI, hitstun, tumble, crouch cancel, staling, tir allié, angle 361.
 *
 * Résolution en DEUX PASSES (collecte sur l'état d'avant, puis application) : le résultat ne dépend pas de l'ordre des persos.
 * `pasCombat` enchaîne une frame complète pour un groupe de persos (lecture, hitlag, coups, mouvement, physique, résolution). Pur.
 */
import type { EntreeFrame } from "./contrat";
import {
  angleApresDI, angleSakurai, facteurStale, hitlag as calculHitlag, hitstun as calculHitstun, knockback, pousseeSdi, STALE_FILE,
  tumble as estTumble, vitesseLancement,
} from "./formules";
import {
  coupBase, coupDe, deciderAttaque, estAerien, estIntangible, finirCoup, hitboxesActives, REBOND_FRAMES, tenirCharge, type HitboxMonde,
} from "./attaques";
import { avancerAction, deciderMouvement, integrer, lire, type EvenementPerso, type Lecture } from "./mouvement";
import { AU_SOL_ACTIONNABLE, EN_AIR_ACTIONNABLE, changerAction, persoDe, type EtatPerso } from "./perso";
import {
  creerArsenal, defProjectile, hitboxesMondeProjectile, pasProjectiles, reflechir, type Arsenal, type EtatProjectile,
} from "./projectiles";
import { deciderObjet, hitboxesMondeObjet, objetTouche, pasObjets } from "./objets";
import {
  contreSpecial, finirSpecial, pasPrisesSpeciales, pasSpecial, reflecteurs, saisieSpeciale, type CtxSpecial,
} from "./speciaux";
import { TENU_SPECIAL } from "./speciaux/commun";
import { ACTIONS_DEFENSE, bulleShield, deciderDefense, enShield, pasDefense, powershield, regenererShield, toucherShield } from "./defense";
import { appliquerPrises, collecterPrises, deciderPrise, pasTenu, resoudrePrises, signalerPrise } from "./prises";
import { ACTIONS_TECH, deciderCouche, jabReset, majTampon, pasTech } from "./tech";
import { ACTIONS_REBORD, pasRebord, saisirRebords } from "./rebord";
import type { Hitbox, Hurtbox } from "./persos/types";
import type { Stage } from "./stages";

/** `tapJump` : ports dont le stick vers le haut fait sauter. */
export interface ReglesCombat { equipes: boolean; tirAllie: boolean; tapJump?: readonly number[] }

export type EvenementCombat =
  | { t: "touche"; att: number; vic: number; coup: string; degats: number; kb: number; angle: number; hitlag: number; tipper: boolean; effet: string }
  | { t: "clank"; a: number; b: number }
  | { t: "shield"; att: number; vic: number; degats: number; casse: boolean; powershield: boolean }
  | { t: "rebond"; port: number };

/** Distance d'un point à un segment. */
function distSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  let t = l2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/** Hurtboxes du perso dans le monde. */
export function hurtboxesMonde(e: EtatPerso): Hurtbox[] {
  return persoDe(e).hurtboxes.map((h) => ({ ...h, x1: e.x + h.x1 * e.dir, x2: e.x + h.x2 * e.dir, y1: e.y + h.y1, y2: e.y + h.y2 }));
}

export const toucheHurtbox = (hb: HitboxMonde, cible: EtatPerso): boolean =>
  hurtboxesMonde(cible).some((h) => distSegment(hb.x, hb.y, h.x1, h.y1, h.x2, h.y2) <= hb.h.rayon + h.rayon);

export const memeEquipe = (a: EtatPerso, b: EtatPerso, r: ReglesCombat): boolean => r.equipes && a.equipe === b.equipe;

const dejaTouche = (att: EtatPerso, vic: number, groupe: number): boolean => att.touches.split(";").includes(`${vic}:${groupe}`);

/** Hors du combat : éliminé, ou en réapparition (caché puis sur la plateforme, invincible). */
export const hors = (e: EtatPerso): boolean => e.action === "elimine" || e.action === "respawn";

/** Source de coups qui n'est pas le corps d'un perso : projectile, objet lancé (lu après leur pas). */
export interface SourceExterne {
  hb: HitboxMonde;
  /** propriétaire (crédit, équipe, staling) */
  proprio: EtatPerso;
  /** sens du lancement (sens de déplacement du projectile) */
  dir: 1 | -1;
  coup: string;
  toucheProprio: boolean;
  /** contact seul : déclenche `toucher` sans frapper (cocotte-minute qui explose) */
  contactSeul?: boolean;
  reflechissable: boolean;
  deja(vic: number): boolean;
  toucher(vic: number): void;
  reflechir(par: EtatPerso): void;
}

/** Crochets des spéciaux et des projectiles dans la résolution. */
export interface CrochetsCombat {
  externes?: readonly SourceExterne[];
  /** une hitbox de détection d'une prise spéciale touche : saisie */
  saisie?(att: EtatPerso, vic: EtatPerso): void;
  /** un coup tombe dans la fenêtre de contre de `vic` */
  contre?(vic: EtatPerso, att: EtatPerso): void;
}

interface Candidat { att: EtatPerso; vic: EtatPerso; hb: HitboxMonde; src?: SourceExterne }

/** Pousse un coup en tête de la file de staling. */
function stalerCoup(e: EtatPerso, coup: string): void {
  const file = e.stale ? e.stale.split(",") : [];
  file.unshift(coup);
  e.stale = file.slice(0, STALE_FILE).join(",");
}

/** Angle de lancement absolu (degrés) d'une hitbox : 361 résolu, sens `cote` (+1 : vers la droite). */
export function angleAbsolu(angle: number, kb: number, cote: number, vicAuSol: boolean): number {
  let a = angle === 361 ? angleSakurai(kb, vicAuSol) : angle;
  if (cote < 0) a = 180 - a;
  return ((a % 360) + 360) % 360;
}
const coteCandidat = (c: Candidat): number =>
  c.src ? c.src.dir : c.vic.x > c.att.x ? 1 : c.vic.x < c.att.x ? -1 : c.att.dir;

/** Le perso est-il dans la fenêtre de contre de son coup (parade, halo) ? */
export function enContre(e: EtatPerso): boolean {
  if (e.action !== "coup" || e.coup.includes(":")) return false;
  const c = coupDe(e);
  return !!c?.contre && e.fa >= c.contre.fenetre[0] && e.fa <= c.contre.fenetre[1];
}

const contact = (hb: HitboxMonde, vic: EtatPerso): boolean => {
  const bulle = enShield(vic) ? bulleShield(vic) : null;
  if (bulle && Math.hypot(hb.x - bulle.x, hb.y - bulle.y) <= hb.h.rayon + bulle.r) return true;
  return toucheHurtbox(hb, vic);
};

/**
 * Collecte puis applique les touches de la frame. Les persos sont lus dans l'état d'avant (aucune écriture pendant la collecte).
 */
export function resoudreCoups(persos: readonly EtatPerso[], regles: ReglesCombat, crochets: CrochetsCombat = {}): EvenementCombat[] {
  const ev: EvenementCombat[] = [];
  const actives = new Map<number, HitboxMonde[]>();
  for (const e of persos) if (!hors(e) && e.hitlag === 0) actives.set(e.port, hitboxesActives(e));
  const parPort = new Map(persos.map((e) => [e.port, e]));

  // 1. clanks : hitboxes de deux persos au sol (coups non aériens) qui se chevauchent
  const annules = new Set<number>();
  const ports = [...actives.keys()].sort((a, b) => a - b);
  const clanks: [number, number, number, number][] = [];
  for (let i = 0; i < ports.length; i++) for (let j = i + 1; j < ports.length; j++) {
    const a = parPort.get(ports[i])!, b = parPort.get(ports[j])!;
    if (!a.auSol || !b.auSol || estAerien(a.coup) || estAerien(b.coup)) continue;
    if (memeEquipe(a, b, regles) && !regles.tirAllie) continue;
    const ha = actives.get(a.port)!.filter((h) => !h.h.sansClank && !h.detection), hb = actives.get(b.port)!.filter((h) => !h.h.sansClank && !h.detection);
    let chevauche = false;
    for (const x of ha) for (const y of hb) if (Math.hypot(x.x - y.x, x.y - y.y) <= x.h.rayon + y.h.rayon) chevauche = true;
    if (!chevauche) continue;
    const da = Math.max(...ha.map((h) => h.h.degats * h.mult)), db = Math.max(...hb.map((h) => h.h.degats * h.mult));
    clanks.push([a.port, b.port, da, db]);
  }
  for (const [pa, pb, da, db] of clanks) {
    if (Math.abs(da - db) <= 9) { annules.add(pa); annules.add(pb); }
    else annules.add(da < db ? pa : pb);
    ev.push({ t: "clank", a: pa, b: pb });
  }

  // 2. collecte des touches (état d'avant) : contres et saisies spéciales notés à part
  const candidats: Candidat[] = [];
  const contres = new Map<number, EtatPerso>();
  const saisies = new Map<number, EtatPerso>();
  const reflexions: [SourceExterne, EtatPerso][] = [];
  const peutToucher = (att: EtatPerso, vic: EtatPerso, proprioOk: boolean): boolean => {
    if (hors(vic) || (vic === att && !proprioOk)) return false;
    if (vic !== att && memeEquipe(att, vic, regles) && !regles.tirAllie) return false;
    return true;
  };
  for (const att of persos) {
    if (annules.has(att.port)) continue;
    const hbs = actives.get(att.port);
    if (!hbs || hbs.length === 0) continue;
    for (const vic of persos) {
      if (vic === att || !peutToucher(att, vic, false)) continue;
      if (vic.tenuPar === att.port) continue; // le pris n'est touché que par le pummel et le lancer
      const parGroupe = new Map<number, HitboxMonde>();
      for (const hb of hbs) {
        const g = hb.h.groupe ?? 0;
        if (dejaTouche(att, vic.port, g)) continue;
        if (hb.h.cible === "sol" && !vic.auSol) continue;
        if (hb.h.cible === "air" && vic.auSol) continue;
        if (!contact(hb, vic)) continue;
        if (hb.detection) {
          if (!estIntangible(vic) && vic.tenuPar < 0 && vic.tient < 0 && !saisies.has(att.port)) saisies.set(att.port, vic);
          continue;
        }
        if (enContre(vic)) { if (!contres.has(vic.port)) contres.set(vic.port, att); continue; }
        if (estIntangible(vic)) continue;
        const cur = parGroupe.get(g);
        if (!cur || hb.h.id < cur.h.id) parGroupe.set(g, hb);
      }
      for (const hb of parGroupe.values()) candidats.push({ att, vic, hb });
    }
  }
  for (const src of crochets.externes ?? []) {
    for (const vic of persos) {
      if (!peutToucher(src.proprio, vic, src.toucheProprio) || src.deja(vic.port) || !contact(src.hb, vic)) continue;
      if (src.contactSeul) { if (!estIntangible(vic)) src.toucher(vic.port); continue; }
      if (enContre(vic)) { if (!contres.has(vic.port)) contres.set(vic.port, src.proprio); src.toucher(vic.port); continue; }
      if (estIntangible(vic)) continue;
      if (powershield(vic) && src.reflechissable) { reflexions.push([src, vic]); continue; }
      candidats.push({ att: src.proprio, vic, hb: src.hb, src });
    }
  }

  // 3. application, victime par victime, dans un ordre fixe (ports) et sans dépendre de l'ordre du tableau
  for (const p of ports) {
    const e = parPort.get(p)!;
    if (annules.has(p)) {
      e.coup = ""; changerAction(e, "rebond"); e.lag = REBOND_FRAMES;
      ev.push({ t: "rebond", port: p });
    }
  }
  for (const [src, par] of reflexions) src.reflechir(par);
  for (const p of [...contres.keys()].sort((a, b) => a - b)) crochets.contre?.(parPort.get(p)!, contres.get(p)!);
  const contres2 = new Set(contres.keys());
  const parVictime = new Map<number, Candidat[]>();
  for (const c of candidats) if (!contres2.has(c.vic.port)) parVictime.set(c.vic.port, [...(parVictime.get(c.vic.port) ?? []), c]);
  const hitlagAtt = new Map<number, number>();
  const stalesAFaire = new Map<number, string>();
  const ordre = (a: Candidat, b: Candidat) =>
    a.att.port - b.att.port || (a.src ? 1 : 0) - (b.src ? 1 : 0) || a.hb.h.id - b.hb.h.id || a.hb.x - b.hb.x;
  const marquer = (c: Candidat, vp: number) => {
    if (c.src) { c.src.toucher(vp); return; }
    c.att.touches += `${vp}:${c.hb.h.groupe ?? 0};`;
  };
  for (const vp of [...parVictime.keys()].sort((a, b) => a - b)) {
    const cs = parVictime.get(vp)!.sort(ordre);
    const vic = cs[0].vic;
    if (enShield(vic)) {
      const total = cs.reduce((s, c) => s + c.hb.h.degats * c.hb.mult + (c.hb.bonusShield ?? 0), 0);
      const ps = powershield(vic);
      const cote = coteCandidat(cs[0]);
      const casse = toucherShield(vic, total, cote);
      const hl = calculHitlag(total, false);
      vic.hitlag = hl;
      for (const c of cs) {
        if (!c.src) hitlagAtt.set(c.att.port, Math.max(hitlagAtt.get(c.att.port) ?? 0, hl));
        marquer(c, vp);
        ev.push({ t: "shield", att: c.att.port, vic: vp, degats: c.hb.h.degats * c.hb.mult, casse, powershield: ps });
      }
      continue;
    }
    const crouch = vic.auSol && vic.action === "accroupi";
    // dégâts (staling de l'attaquant lu avant la frame)
    const coupDeC = (c: Candidat) => coupBase(c.src ? c.src.coup : c.att.coup);
    const dmgs = cs.map((c) => c.hb.h.degats * c.hb.mult * facteurStale(coupDeC(c), c.att.stale ? c.att.stale.split(",") : []));
    const total = dmgs.reduce((s, d) => s + d, 0);
    const pApres = vic.pourcent + total;
    // le knockback retenu est le plus fort (indépendant de l'ordre)
    let meilleur = -1, kbMax = -1;
    cs.forEach((c, i) => {
      const kb = knockback({ p: pApres, d: dmgs[i], poids: persoDe(vic).attributs.poids, kbg: c.hb.h.kbg, bkb: c.hb.h.bkb, wdsk: c.hb.h.wdsk, crouchCancel: crouch });
      if (kb > kbMax) { kbMax = kb; meilleur = i; }
    });
    const c = cs[meilleur];
    const elec = c.hb.h.effet === "electrique";
    const hl = Math.floor(calculHitlag(total, elec, crouch) * (c.hb.h.hitlag ?? 1));
    vic.pourcent = Math.min(999, pApres);
    vic.hitlag = hl;
    vic.kbAttente = kbMax;
    vic.angleAttente = angleAbsolu(c.hb.h.angle, kbMax, coteCandidat(c), vic.auSol);
    vic.dernierAgresseur = c.att.port;
    vic.hitstun = calculHitstun(kbMax);
    vic.coup = "";
    vic.fastFall = false;
    vic.shieldStun = 0;
    vic.prisesRebord = 0;
    vic.capeChute = 0;
    vic.enFlotte = false;
    const seRetient = crouch && !estTumble(kbMax);
    if (jabReset(vic, estTumble(kbMax))) { vic.angleAttente = 0; }
    else {
      changerAction(vic, seRetient ? "accroupi" : estTumble(kbMax) ? "tumble" : "hitstun");
      if (seRetient) vic.hitstun = 0;
    }
    for (const x of cs) {
      if (!x.src) {
        hitlagAtt.set(x.att.port, Math.max(hitlagAtt.get(x.att.port) ?? 0, Math.floor(calculHitlag(total, elec) * (x.hb.h.hitlag ?? 1))));
        if (x.att.touches === "") stalesAFaire.set(x.att.port, coupBase(x.att.coup));
      } else if (!stalesAFaire.has(x.att.port)) stalesAFaire.set(x.att.port, coupBase(x.src.coup));
      marquer(x, vp);
    }
    for (let i = 0; i < cs.length; i++) {
      ev.push({ t: "touche", att: cs[i].att.port, vic: vp, coup: cs[i].src ? cs[i].src!.coup : cs[i].att.coup, degats: dmgs[i], kb: i === meilleur ? kbMax : 0,
        angle: vic.angleAttente, hitlag: hl, tipper: !!cs[i].hb.h.tipper, effet: cs[i].hb.h.effet });
    }
  }
  for (const [p, hl] of hitlagAtt) {
    const a = parPort.get(p)!;
    if (a.hitlag < hl) a.hitlag = hl;
  }
  for (const [p, coup] of stalesAFaire) stalerCoup(parPort.get(p)!, coup);
  for (const ap of [...saisies.keys()].sort((a, b) => a - b)) {
    const att = parPort.get(ap)!, vic = saisies.get(ap)!;
    if (att.hitlag > 0 || parVictime.has(ap) || contres2.has(ap) || vic.tenuPar >= 0) continue;
    crochets.saisie?.(att, vic);
  }
  return ev;
}

/**
 * Frappe directe (lancer d'une prise spéciale, plaquage) : dégâts, knockback, hitlag et hitstun appliqués sans résolution.
 * `couche` : la victime est plaquée au sol (couchée) au lieu d'être lancée.
 */
export function frapperDirect(att: EtatPerso, vic: EtatPerso, h: Hitbox, ev: EvenementCombat[], couche = false): void {
  const p = Math.min(999, vic.pourcent + h.degats);
  vic.pourcent = p;
  vic.tenuPar = -1;
  if (att.tient === vic.port) att.tient = -1;
  vic.dernierAgresseur = att.port;
  vic.coup = "";
  const hl = calculHitlag(h.degats, h.effet === "electrique");
  if (couche) {
    changerAction(vic, "couche");
    vic.kbx = vic.kby = vic.vx = vic.vy = 0;
    vic.hitlag = hl;
    ev.push({ t: "touche", att: att.port, vic: vic.port, coup: att.coup, degats: h.degats, kb: 0, angle: 270, hitlag: hl, tipper: false, effet: h.effet });
    return;
  }
  const kb = knockback({ p, d: h.degats, poids: persoDe(vic).attributs.poids, kbg: h.kbg, bkb: h.bkb, wdsk: h.wdsk });
  vic.kbAttente = kb;
  vic.angleAttente = angleAbsolu(h.angle, kb, att.dir, vic.auSol);
  vic.hitlag = hl;
  vic.hitstun = calculHitstun(kb);
  changerAction(vic, estTumble(kb) ? "tumble" : "hitstun");
  ev.push({ t: "touche", att: att.port, vic: vic.port, coup: att.coup, degats: h.degats, kb, angle: vic.angleAttente, hitlag: hl, tipper: false, effet: h.effet });
}

/** Pendant le hitlag : SDI à chaque nouvelle entrée de stick, ASDI à la dernière frame, puis lancement avec DI. */
export function pasHitlag(e: EtatPerso, l: Lecture): void {
  const victime = e.kbAttente > 0;
  if (victime && (e.sxN === 1 || e.syN === 1) && e.hitlag > 1) {
    const [dx, dy] = pousseeSdi(l.sx, l.sy, false);
    e.x += dx;
    if (!e.auSol || dy > 0) e.y += dy;
  }
  e.hitlag--;
  if (e.hitlag > 0) return;
  if (!victime) return;
  // ASDI (C-stick prioritaire)
  const [ax, ay] = l.cx !== 0 || l.cy !== 0 ? pousseeSdi(l.cx, l.cy, true) : pousseeSdi(l.sx, l.sy, true);
  e.x += ax;
  if (!e.auSol || ay > 0) e.y += ay;
  // lancement
  const angle = angleApresDI(e.angleAttente, l.sx, l.sy);
  const v = vitesseLancement(e.kbAttente);
  const r = (angle * Math.PI) / 180;
  e.kbx = v * Math.cos(r);
  e.kby = v * Math.sin(r);
  e.vx = 0; e.vy = 0;
  if (e.kby > 0) { e.auSol = false; e.sol = -1; }
  e.angleAttente = angle;
  e.kbAttente = 0;
}

/**
 * Une frame complète pour un groupe de persos : lecture des entrées, hitlag, décisions (prise, couché, défense, coups, mouvement),
 * physique, avance des actions, puis résolution des coups et des prises. Les persos sont traités chacun sur son propre état
 * (aucune lecture croisée avant la résolution).
 */
export function pasCombat(
  persos: EtatPerso[], entrees: readonly EntreeFrame[], precs: readonly EntreeFrame[], stage: Stage, regles: ReglesCombat,
  arsenal: Arsenal = creerArsenal(),
): { persos: EvenementPerso[]; combat: EvenementCombat[] } {
  const evp: EvenementPerso[] = [];
  const ctx: CtxSpecial = { ar: arsenal, stage, ev: evp };
  persos.forEach((e, i) => {
    if (hors(e)) return;
    const l = lire(e, entrees[i], precs[i], !!regles.tapJump?.includes(e.port));
    pasPersoSansCombat(e, l, stage, evp, ctx);
  });
  saisirRebords(persos, stage, evp);
  pasProjectiles(arsenal, persos, stage, (p) => objetDepuisProjectile(arsenal, p));
  pasObjets(arsenal, persos, stage);
  reflecteurs(persos, arsenal);
  const prises = collecterPrises(persos, regles);
  const evc = resoudreCoups(persos, regles, {
    externes: sourcesExternes(arsenal, persos),
    saisie: saisieSpeciale,
    contre: (vic, att) => contreSpecial(vic, att, ctx),
  });
  const touches = new Set<number>();
  for (const x of evc) if (x.t === "touche" || x.t === "shield") touches.add(x.vic);
  appliquerPrises(prises, touches);
  resoudrePrises(persos, evp);
  pasPrisesSpeciales(persos, evc);
  arsenal.projectiles = arsenal.projectiles.filter((p) => !p.fini);
  arsenal.objets = arsenal.objets.filter((o) => !o.fini);
  return { persos: evp, combat: evc };
}

/** Projectiles et objets lancés vus comme des sources de coups pour la résolution. */
function sourcesExternes(ar: Arsenal, persos: readonly EtatPerso[]): SourceExterne[] {
  const par = new Map(persos.map((e) => [e.port, e]));
  const out: SourceExterne[] = [];
  for (const p of ar.projectiles) {
    const proprio = par.get(p.port);
    if (!proprio) continue;
    const def = defProjectile(p.perso, p.type);
    const traverse = !!def?.retour || p.type === "spore" || p.type.startsWith("explosion:");
    for (const hb of hitboxesMondeProjectile(p)) {
      out.push({
        hb, proprio, dir: p.dir, coup: p.coup, toucheProprio: p.toucheProprio, reflechissable: def?.reflechissable !== false && !p.type.startsWith("explosion:"),
        deja: (v) => p.touches.split(";").includes(String(v)),
        toucher: (v) => { p.touches += `${v};`; if (!traverse) p.fini = true; },
        reflechir: (par2) => reflechir(p, par2, 1),
      });
    }
  }
  for (const o of ar.objets) {
    const proprio = par.get(o.port);
    if (!proprio) continue;
    for (const hb of hitboxesMondeObjet(o)) {
      out.push({
        hb, proprio, dir: o.vx < 0 ? -1 : 1, coup: "objet", toucheProprio: false, reflechissable: false, contactSeul: o.type === "cocotte",
        deja: (v) => o.touches.split(";").includes(String(v)) || o.fini,
        toucher: (v) => { o.touches += `${v};`; objetTouche(ar, o, persos); },
        reflechir: () => undefined,
      });
    }
  }
  return out;
}

/** Un burger qui n'est pas revenu à temps retombe comme un objet. */
function objetDepuisProjectile(ar: Arsenal, p: EtatProjectile): void {
  ar.objets.push({
    id: ar.prochainId++, perso: p.perso, type: p.type, tirage: -1, port: p.port, porteur: -1, phase: "vol", x: p.x, y: p.y, vx: 0, vy: 0,
    age: 0, meche: -1, lance: false, touches: "", fini: false,
  });
}

const coupInterruptible = (e: EtatPerso): boolean => {
  const c = coupDe(e);
  return !!c && c.iasa !== undefined && e.fa + 1 >= c.iasa;
};

/** Frame d'un perso : hitlag, compteurs, décisions, physique, avance de l'action (sans la résolution des coups). */
export function pasPersoSansCombat(e: EtatPerso, l: Lecture, stage: Stage, evp: EvenementPerso[], ctx: CtxSpecial = { ar: creerArsenal(), stage, ev: evp }): void {
  e.gele = e.hitlag > 0;
  if (e.hitlag > 0) { pasHitlag(e, l); return; }
  if (e.intangible > 0 && !ACTIONS_DEFENSE.has(e.action) && !ACTIONS_TECH.has(e.action)) e.intangible--;
  if (e.invincible > 0) e.invincible--;
  if (e.rebordDelai > 0) e.rebordDelai--;
  majTampon(e, l);
  if (ACTIONS_REBORD.has(e.action)) { if (pasRebord(e, l, stage, evp)) finirCoup(e); return; }
  regenererShield(e);
  if (e.action === "tenu") { if (e.sp2 !== TENU_SPECIAL) pasTenu(e, l, evp); e.fa++; return; }
  if (e.action === "hitstun" || e.action === "tumble") {
    if (e.hitstun > 0) e.hitstun--;
    if (e.hitstun === 0 && e.action === "hitstun") changerAction(e, e.auSol ? "attente" : "chute");
  }
  const actionnableSol = e.auSol && (AU_SOL_ACTIONNABLE.has(e.action) || (e.action === "coup" && coupInterruptible(e)));
  const actionnableAir = !e.auSol && EN_AIR_ACTIONNABLE.has(e.action);
  if (e.action === "prise") deciderPrise(e, l);
  else if (e.action === "couche") deciderCouche(e, l);
  else if (e.action === "shield") deciderDefense(e, l, stage, evp, false);
  else if ((actionnableSol || actionnableAir) && deciderObjet(ctx.ar, e, l)) { /* objet tenu, lancé, rattrapé ou ramassé */ }
  else if (!(actionnableSol && l.shieldTenu && !l.a && !l.z && deciderDefense(e, l, stage, evp, true)) && !deciderAttaque(e, l)) {
    // IASA d'un coup, fin de hitstun d'un tumble : on a la main comme en attente / en chute
    const prete = (e.action === "coup" && coupInterruptible(e)) || (e.action === "tumble" && e.hitstun === 0);
    if (prete) {
      const a = e.action, fa = e.fa;
      e.action = e.auSol ? "attente" : "chute";
      if (deciderMouvement(e, l, stage, evp)) e.coup = "";
      else { e.action = a; e.fa = fa; }
    } else if (e.action !== "coup") deciderMouvement(e, l, stage, evp);
  }
  if (ACTIONS_DEFENSE.has(e.action)) pasDefense(e, l, false);
  if (ACTIONS_TECH.has(e.action)) pasTech(e, false);
  let dirige = false;
  if (e.action === "coup") {
    const r = pasSpecial(e, l, ctx);
    if (e.action !== "coup") { integrer(e, l, stage, evp); avancerAction(e); return; }
    if (r.tenir) { integrer(e, l, stage, evp, !!r.dirige); return; }
    dirige = !!r.dirige;
  }
  if (e.action === "coup" && tenirCharge(e, l)) { integrer(e, l, stage, evp); return; }
  integrer(e, l, stage, evp, dirige);
  if (e.action === "rebond") { e.fa++; if (e.fa >= e.lag) { e.lag = 0; changerAction(e, e.auSol ? "attente" : "chute"); } return; }
  if (e.action === "coup") {
    signalerPrise(e, evp);
    e.fa++;
    const tenait = e.tient >= 0 && e.coup === "pummel";
    if (!finirSpecial(e)) finirCoup(e);
    if (tenait && e.action !== "coup" && e.tient >= 0) changerAction(e, "prise");
    return;
  }
  if (ACTIONS_DEFENSE.has(e.action)) { e.fa++; pasDefense(e, l, true); return; }
  if (ACTIONS_TECH.has(e.action)) { e.fa++; pasTech(e, true); return; }
  if (e.action === "prise" || e.action === "shieldCasse" || e.action === "hitstun" || e.action === "tumble") { e.fa++; return; }
  avancerAction(e);
}
