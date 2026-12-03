/**
 * Match de La Baston du Midi : monde sérialisable en nombres (`MondeBaston`), décompte, frame de jeu (`pasMonde` : entrées, persos,
 * projectiles et objets, résolution des coups, blast zones, règles), KO et réapparition sur plateforme, emprunt de stock en équipes,
 * retrait d'un joueur, fin (un seul camp, ou au temps : stocks puis pourcentage, sudden death à 300 % entre ex-aequo), empreinte
 * pour le déterminisme. Pur : ni horloge, ni hasard global (le hasard du monde est un entier `rng`).
 */
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { appuye } from "./entree";
import { horsBlast } from "./collision";
import { pasCombat, type EvenementCombat } from "./combat";
import type { EvenementPerso } from "./mouvement";
import { changerAction, creerEtatPerso, persoDe, type EtatPerso } from "./perso";
import { relacher } from "./prises";
import { rngDepuisEtat } from "./rng";
import { STAGES, type IdStage } from "./stages";
import { PERSOS } from "./persos";
import type { EtatProjectile } from "./projectiles";
import type { EtatObjet } from "./objets";
import { campDe, normaliserConfig, type ConfigMatch } from "./config";
import { FLOTTE_MAX } from "./speciaux/regles";

/** Frames du décompte avant le début (3 s). */
export const DECOMPTE = 180;

export const MATCH = {
  /** frames entre le KO et l'apparition de la plateforme (estimé) */
  delaiRespawn: 60,
  /** frames au plus sur la plateforme avant d'en tomber (estimé) */
  plateformeMax: 300,
  /** invincibilité en quittant la plateforme (Melee : 120) */
  invincibleRespawn: 120,
  /** pourcentage de la sudden death */
  suddenDeathPourcent: 300,
} as const;

export type PhaseMatch = "decompte" | "jeu" | "fin";

export interface MondeBaston {
  frame: number;
  phase: PhaseMatch;
  /** frames restantes du décompte */
  decompte: number;
  /** frames restantes, −1 sans limite */
  chrono: number;
  suddenDeath: boolean;
  /** état du générateur du monde (xorshift32) */
  rng: number;
  prochainId: number;
  persos: EtatPerso[];
  projectiles: EtatProjectile[];
  objets: EtatObjet[];
  /** entrées de la frame précédente (fronts des boutons, smash inputs) */
  entreesPrec: EntreeFrame[];
  stage: IdStage;
  config: ConfigMatch;
  gagnants: number[];
}

export type EvenementMatch =
  | EvenementCombat
  | EvenementPerso
  | { t: "go" }
  | { t: "ko"; port: number; par: number }
  | { t: "elimine"; port: number }
  | { t: "plateforme"; port: number }
  | { t: "emprunt"; de: number; a: number }
  | { t: "suddenDeath"; ports: number[] }
  | { t: "fin"; gagnants: number[] };

const placer = (e: EtatPerso, x: number, y: number) => {
  e.x = x; e.y = y; e.vx = e.vy = e.kbx = e.kby = 0;
  e.dir = x <= 0 ? 1 : -1;
};

export function creerMonde(config: ConfigMatch, graine: number): MondeBaston {
  const c = normaliserConfig(config);
  const st = STAGES[c.stage];
  const persos = c.joueurs.map((j, i) => {
    const pos = st.apparitions[i % st.apparitions.length];
    const e = creerEtatPerso(PERSOS[j.perso], j.port, pos, pos.x <= 0 ? 1 : -1, campDe(c, j.port), j.couleur);
    e.stocks = c.stocks;
    e.sol = 0;
    return e;
  });
  return {
    frame: 0, phase: "decompte", decompte: DECOMPTE, chrono: c.dureeMin === null ? -1 : c.dureeMin * 3600, suddenDeath: false,
    rng: (graine >>> 0) || 1, prochainId: 1, persos, projectiles: [], objets: [], entreesPrec: persos.map(() => entreeNulle()),
    stage: c.stage, config: c, gagnants: [],
  };
}

const indexJoueur = (m: MondeBaston, port: number): number => Math.max(0, m.config.joueurs.findIndex((j) => j.port === port));

/** Remet un perso à neuf pour une réapparition (pourcentage, vitesses, prises, objets). */
function remettre(m: MondeBaston, e: EtatPerso): void {
  const A = persoDe(e).attributs;
  lacherTout(m, e);
  Object.assign(e, {
    pourcent: 0, vx: 0, vy: 0, kbx: 0, kby: 0, hitlag: 0, hitstun: 0, kbAttente: 0, coup: "", charge: 0, touches: "", gele: false,
    intangible: 0, invincible: 0, stale: "", shield: 60, shieldStun: 0, tient: -1, tenuPar: -1, mash: 0, rebord: -1, rebordDelai: 0,
    prisesRebord: 0, objet: -1, sautsAir: A.sautsAir, fastFall: false, lag: 0, speciauxAir: 0, flotte: FLOTTE_MAX, enFlotte: false,
    capeChute: 0, auSol: false, sol: -1, traverser: 0,
  });
}

/** Relâche les prises du perso et lâche son objet. */
function lacherTout(m: MondeBaston, e: EtatPerso): void {
  const par = (p: number) => m.persos.find((x) => x.port === p);
  if (e.tient >= 0) { const v = par(e.tient); relacher(e, v); if (v) v.tenuPar = -1; e.tient = -1; }
  if (e.tenuPar >= 0) { const a = par(e.tenuPar); relacher(a, e); if (a) a.tient = -1; e.tenuPar = -1; }
  for (const o of m.objets) if (o.porteur === e.port) { o.phase = "vol"; o.porteur = -1; o.lance = false; }
  e.objet = -1;
}

/** Commence la réapparition (plateforme après `delaiRespawn`). */
function demarrerRespawn(m: MondeBaston, e: EtatPerso): void {
  remettre(m, e);
  changerAction(e, "respawn");
  const r = STAGES[m.stage].respawns[indexJoueur(m, e.port) % 6];
  placer(e, r.x, r.y);
}

const actif = (en: EntreeFrame): boolean => en.sx !== 0 || en.sy !== 0 || en.cx !== 0 || en.cy !== 0 || (en.b & ~BOUTON.START & 0xff) !== 0;

/** Frame d'un perso en réapparition : caché, puis sur la plateforme, qu'il quitte à la première entrée. */
function pasRespawn(m: MondeBaston, e: EtatPerso, en: EntreeFrame, ev: EvenementMatch[]): void {
  e.fa++;
  const r = STAGES[m.stage].respawns[indexJoueur(m, e.port) % 6];
  placer(e, r.x, r.y);
  if (e.fa === MATCH.delaiRespawn) ev.push({ t: "plateforme", port: e.port });
  if (e.fa <= MATCH.delaiRespawn) return;
  if (actif(en) || e.fa >= MATCH.delaiRespawn + MATCH.plateformeMax) {
    changerAction(e, "chute");
    e.invincible = MATCH.invincibleRespawn;
  }
}

/** Camps qui ont encore des stocks. */
const campsVivants = (m: MondeBaston): Set<number> => new Set(m.persos.filter((e) => e.stocks > 0).map((e) => campDe(m.config, e.port)));

function finir(m: MondeBaston, gagnants: number[], ev: EvenementMatch[]): void {
  m.phase = "fin";
  m.gagnants = [...gagnants].sort((a, b) => a - b);
  ev.push({ t: "fin", gagnants: m.gagnants });
}

/** Sudden death entre les camps ex-aequo : leurs joueurs encore en vie repartent à 1 stock et 300 % ; les autres sont éliminés. */
function lancerSuddenDeath(m: MondeBaston, camps: Set<number>, ev: EvenementMatch[]): void {
  const st = STAGES[m.stage];
  const ports: number[] = [];
  m.suddenDeath = true;
  m.chrono = -1;
  m.persos.forEach((e, i) => {
    const garde = camps.has(campDe(m.config, e.port)) && e.stocks > 0;
    if (!garde) { lacherTout(m, e); e.stocks = 0; changerAction(e, "elimine"); return; }
    remettre(m, e);
    e.stocks = 1; e.pourcent = MATCH.suddenDeathPourcent;
    const p = st.apparitions[i % st.apparitions.length];
    placer(e, p.x, p.y);
    e.auSol = true; e.sol = 0;
    changerAction(e, "attente");
    ports.push(e.port);
  });
  m.projectiles = []; m.objets = [];
  ev.push({ t: "suddenDeath", ports });
}

/** Fin au temps : stocks (total du camp) puis pourcentage (le plus bas) ; ex-aequo en tête = sudden death. */
function finAuTemps(m: MondeBaston, ev: EvenementMatch[]): void {
  const camps = new Map<number, { stocks: number; pourcent: number }>();
  for (const e of m.persos) {
    const k = campDe(m.config, e.port);
    const c = camps.get(k) ?? { stocks: 0, pourcent: 0 };
    c.stocks += Math.max(0, e.stocks);
    if (e.stocks > 0) c.pourcent += e.pourcent;
    camps.set(k, c);
  }
  const vivants = [...camps.entries()].filter(([, c]) => c.stocks > 0);
  const meilleur = (a: { stocks: number; pourcent: number }, b: { stocks: number; pourcent: number }) => b.stocks - a.stocks || a.pourcent - b.pourcent;
  vivants.sort((a, b) => meilleur(a[1], b[1]) || a[0] - b[0]);
  const tete = vivants.filter(([, c]) => meilleur(c, vivants[0][1]) === 0).map(([k]) => k);
  if (tete.length > 1) { lancerSuddenDeath(m, new Set(tete), ev); return; }
  finir(m, m.persos.filter((e) => campDe(m.config, e.port) === tete[0]).map((e) => e.port), ev);
}

/** Vérifie la fin par élimination (un seul camp reste). `koFrame` : camps mis KO à cette frame (aucun vivant : sudden death). */
function verifierFin(m: MondeBaston, ev: EvenementMatch[], koFrame: Set<number> = new Set()): void {
  if (m.phase === "fin") return;
  const vivants = campsVivants(m);
  if (vivants.size > 1) return;
  if (vivants.size === 1) {
    const k = [...vivants][0];
    finir(m, m.persos.filter((e) => campDe(m.config, e.port) === k).map((e) => e.port), ev);
    return;
  }
  // derniers stocks perdus à la même frame : sudden death entre ces camps
  if (koFrame.size > 1) {
    for (const e of m.persos) if (koFrame.has(campDe(m.config, e.port)) && e.action === "elimine") e.stocks = 1;
    lancerSuddenDeath(m, koFrame, ev);
  } else finir(m, m.persos.filter((e) => koFrame.has(campDe(m.config, e.port))).map((e) => e.port), ev);
}

/**
 * Emprunt d'un stock (équipes seulement) : un joueur éliminé prend un stock au coéquipier qui en a le plus (au moins 2), puis
 * réapparaît sur une plateforme. Refusé en FFA, si le coéquipier n'a qu'un stock, si toute l'équipe est éliminée.
 */
export function emprunterStock(m: MondeBaston, port: number, ev: EvenementMatch[] = []): boolean {
  if (!m.config.equipes || m.phase !== "jeu" || m.suddenDeath) return false;
  const e = m.persos.find((p) => p.port === port);
  if (!e || e.stocks > 0 || e.action !== "elimine") return false;
  const camp = campDe(m.config, port);
  const donneur = m.persos
    .filter((p) => p !== e && campDe(m.config, p.port) === camp && p.stocks >= 2)
    .sort((a, b) => b.stocks - a.stocks || a.port - b.port)[0];
  if (!donneur) return false;
  donneur.stocks--;
  e.stocks = 1;
  demarrerRespawn(m, e);
  ev.push({ t: "emprunt", de: donneur.port, a: port });
  return true;
}

/** Retire un joueur (déconnexion non reprise) : stocks à 0, prises relâchées, projectiles retirés ; fin si un seul camp reste. */
export function retirerJoueur(m: MondeBaston, port: number): EvenementMatch[] {
  const ev: EvenementMatch[] = [];
  const e = m.persos.find((p) => p.port === port);
  if (!e) return ev;
  lacherTout(m, e);
  e.stocks = 0;
  changerAction(e, "elimine");
  m.projectiles = m.projectiles.filter((p) => p.port !== port);
  m.objets = m.objets.filter((o) => o.porteur !== port);
  ev.push({ t: "elimine", port });
  verifierFin(m, ev);
  return ev;
}

/** Une frame du match. `entrees` : une par perso, dans l'ordre de `m.persos`. */
export function pasMonde(m: MondeBaston, entrees: readonly EntreeFrame[]): EvenementMatch[] {
  const ev: EvenementMatch[] = [];
  const en = m.persos.map((_, i) => entrees[i] ?? entreeNulle());
  m.frame++;
  if (m.phase === "fin") { m.entreesPrec = en; return ev; }
  if (m.phase === "decompte") {
    if (--m.decompte <= 0) { m.phase = "jeu"; ev.push({ t: "go" }); }
    m.entreesPrec = en;
    return ev;
  }
  // réapparitions et emprunts (avant le combat : ces persos sont hors combat)
  m.persos.forEach((e, i) => {
    if (e.action === "respawn") pasRespawn(m, e, en[i], ev);
    else if (e.action === "elimine" && appuye(en[i], m.entreesPrec[i], BOUTON.A)) emprunterStock(m, e.port, ev);
  });
  // combat : persos, projectiles et objets, résolution
  const ar = { projectiles: m.projectiles, objets: m.objets, rng: rngDepuisEtat(m.rng), prochainId: m.prochainId };
  const r = pasCombat(m.persos, en, m.entreesPrec, STAGES[m.stage], { equipes: m.config.equipes, tirAllie: m.config.tirAllie, tapJump: m.config.joueurs.filter((j) => j.tapJump).map((j) => j.port) }, ar);
  m.projectiles = ar.projectiles; m.objets = ar.objets; m.rng = ar.rng.etat; m.prochainId = ar.prochainId;
  ev.push(...r.persos, ...r.combat);
  // blast zones
  const koFrame = new Set<number>();
  for (const e of [...m.persos].sort((a, b) => a.port - b.port)) {
    if (e.action === "elimine" || e.action === "respawn" || !horsBlast({ x: e.x, y: e.y }, STAGES[m.stage])) continue;
    ev.push({ t: "ko", port: e.port, par: e.dernierAgresseur });
    e.stocks = Math.max(0, e.stocks - 1);
    koFrame.add(campDe(m.config, e.port));
    if (e.stocks > 0) demarrerRespawn(m, e);
    else { remettre(m, e); changerAction(e, "elimine"); ev.push({ t: "elimine", port: e.port }); }
  }
  m.entreesPrec = en;
  verifierFin(m, ev, koFrame);
  // chrono
  if (m.phase === "jeu" && m.chrono > 0 && --m.chrono === 0) finAuTemps(m, ev);
  return ev;
}

export interface ResultatMatch { fini: boolean; gagnants: number[]; suddenDeath: boolean }
export const resultat = (m: MondeBaston): ResultatMatch => ({ fini: m.phase === "fin", gagnants: m.gagnants, suddenDeath: m.suddenDeath });

/** Empreinte du monde (FNV-1a 32 bits sur sa forme JSON) : deux mondes égaux ont la même. */
export function empreinte(m: MondeBaston): string {
  const s = JSON.stringify(m);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `${h.toString(16).padStart(8, "0")}-${m.frame}`;
}
