/**
 * Prises (Melee / P+) : grab au sol, en dash et pivot (portées de la base), pummel, quatre lancers avec leurs chiffres de P+, mash out,
 * grab release. Une prise bat un shield. Deux prises mutuelles à la même frame s'annulent ; un coup qui touche le preneur à la même frame
 * l'emporte sur la prise. Effets croisés appliqués APRÈS les pas de tous les persos (indépendants de l'ordre). Pur.
 */
import { hitlag as calculHitlag, hitstun as calculHitstun, knockback, tumble as estTumble } from "./formules";
import { coupDe, estIntangible, lancerCoup } from "./attaques";
import type { EvenementPerso, Lecture } from "./mouvement";
import { changerAction, persoDe, type EtatPerso } from "./perso";
import { hurtboxesMonde, memeEquipe, type ReglesCombat } from "./combat";
import { tientParSpecial } from "./speciaux";
import type { IdCoup } from "./persos/types";

export const PRISES = {
  /** frames de relâchement (grab release au sol) du preneur et du pris (estimés) */
  relacheTenant: 30,
  relacheTenu: 30,
  /** durée de la prise : base + % × facteur, réduite à chaque entrée de mash (estimés d'après la doc de Melee) */
  dureeBase: 90,
  parPourcent: 1.7,
  parMash: 6,
  /** hauteur de la boîte de prise, en fraction de la hauteur de l'ECB */
  hauteur: 0.55,
} as const;

const GRABS = new Set(["grab", "dashGrab"]);

/**
 * Boîte de prise active du perso, ou null : une capsule horizontale qui part du corps (`x0`) et va jusqu'au bout de la portée (`x`),
 * de rayon `r`. Un adversaire collé est saisi comme un adversaire au bout de la main (un seul cercle au bout ratait les persos collés).
 */
export function boitePrise(e: EtatPerso): { x: number; y: number; r: number; x0: number } | null {
  if (e.action !== "coup" || !GRABS.has(e.coup) || !e.auSol) return null;
  const c = coupDe(e);
  if (!c?.prise || e.gele) return null;
  const f = e.fa; // lue après le pas du perso
  if (f < c.prise[0] || f > c.prise[1]) return null;
  const A = persoDe(e).attributs;
  const [dx, r] = e.coup === "dashGrab" ? A.prise.dash : e.sp2 === 2 ? A.prise.pivot : A.prise.sol;
  return { x: e.x + e.dir * dx, y: e.y + A.hauteurEcb * PRISES.hauteur, r, x0: e.x + e.dir * Math.min(dx, A.largeurEcb * 0.5) };
}

const distSeg = (px: number, py: number, x1: number, y1: number, x2: number, y2: number): number => {
  const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2)) : 0;
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

/** Prises possibles cette frame, lues sur l'état d'avant la résolution. */
export function collecterPrises(persos: readonly EtatPerso[], regles: ReglesCombat): [EtatPerso, EtatPerso][] {
  const out: [EtatPerso, EtatPerso][] = [];
  for (const a of persos) {
    const b = boitePrise(a);
    if (!b || a.hitlag > 0) continue;
    let meilleur: EtatPerso | null = null, dMin = Infinity;
    for (const v of persos) {
      if (v === a || !v.auSol || estIntangible(v) || v.tenuPar >= 0 || v.tient >= 0) continue;
      if (v.action === "elimine" || v.action === "respawn") continue;
      if (memeEquipe(a, v, regles) && !regles.tirAllie) continue;
      // capsule contre capsule : points de l'axe de la prise espacés de moins d'un rayon
      const n = Math.max(1, Math.ceil(Math.abs(b.x - b.x0) / (b.r * 0.5)));
      const touche = (h: { x1: number; y1: number; x2: number; y2: number; rayon: number }) => {
        for (let i = 0; i <= n; i++) if (distSeg(b.x0 + ((b.x - b.x0) * i) / n, b.y, h.x1, h.y1, h.x2, h.y2) <= b.r + h.rayon) return true;
        return false;
      };
      if (!hurtboxesMonde(v).some(touche)) continue;
      const d = Math.abs(v.x - a.x);
      if (d < dMin || (d === dMin && meilleur && v.port < meilleur.port)) { dMin = d; meilleur = v; }
    }
    if (meilleur) out.push([a, meilleur]);
  }
  return out;
}

/** Applique les prises : ni preneur ni pris touchés cette frame, pas de prise mutuelle, un pris par preneur. */
export function appliquerPrises(cands: [EtatPerso, EtatPerso][], touches: ReadonlySet<number>): number[][] {
  const faites: number[][] = [];
  const mutuelles = new Set<number>();
  for (const [a, v] of cands) if (cands.some(([x, y]) => x === v && y === a)) { mutuelles.add(a.port); mutuelles.add(v.port); }
  const pris = new Set<number>();
  for (const [a, v] of [...cands].sort((x, y) => x[0].port - y[0].port)) {
    if (touches.has(a.port) || touches.has(v.port) || mutuelles.has(a.port) || pris.has(v.port) || pris.has(a.port)) continue;
    pris.add(v.port); pris.add(a.port);
    a.coup = ""; changerAction(a, "prise"); a.tient = v.port; a.vx = 0;
    v.coup = ""; changerAction(v, "tenu"); v.tenuPar = a.port; v.vx = v.vy = v.kbx = v.kby = 0; v.mash = 0; v.sp1 = 0;
    v.hitstun = 0;
    faites.push([a.port, v.port]);
  }
  return faites;
}

/** Décisions du preneur (action « prise ») : pummel (A), lancers (stick). Rend vrai si un coup part. */
export function deciderPrise(e: EtatPerso, l: Lecture): boolean {
  if (e.action !== "prise") return false;
  if (l.a || l.z) { const t = e.tient; lancerCoup(e, "pummel"); e.tient = t; return true; }
  const ax = Math.abs(l.sx), ay = Math.abs(l.sy);
  if (ax < 0.6 && ay < 0.6) return false;
  let id: IdCoup;
  if (ay > ax) id = l.sy > 0 ? "uthrow" : "dthrow";
  else id = Math.sign(l.sx) === e.dir ? "fthrow" : "bthrow";
  const t = e.tient;
  lancerCoup(e, id);
  e.tient = t;
  return true;
}

/** Pendant le coup du preneur : signale le pummel et le lancer à leur frame (appliqués après tous les pas). */
export function signalerPrise(e: EtatPerso, ev: EvenementPerso[]): void {
  if (e.tient < 0 || e.action !== "coup") return;
  const c = coupDe(e);
  if (!c) return;
  const f = e.fa + 1;
  if (e.coup === "pummel" && c.hitboxes.some((h) => h.debut === f)) ev.push({ t: "pummel", port: e.port });
  if (c.lancer && c.lancer.frame === f) ev.push({ t: "lancer", port: e.port });
}

/** Le pris : compteur de mash et fin de prise. */
export function pasTenu(e: EtatPerso, l: Lecture, ev: EvenementPerso[]): void {
  e.sp1++;
  if (l.a || l.b || l.saut || l.z || l.smashX || l.smashY) e.mash++;
  const duree = PRISES.dureeBase + Math.floor(e.pourcent * PRISES.parPourcent) - e.mash * PRISES.parMash;
  if (e.sp1 >= Math.max(10, duree)) ev.push({ t: "liberation", port: e.port });
}

/** Relâche une prise (grab release) : les deux persos se séparent. */
export function relacher(a: EtatPerso | undefined, v: EtatPerso | undefined): void {
  if (a) {
    a.tient = -1;
    if (a.action === "prise" || (a.action === "coup" && (a.coup === "pummel" || /throw$/.test(a.coup)))) {
      a.coup = ""; changerAction(a, "lache"); a.lag = PRISES.relacheTenant; a.kbx = -a.dir * 0.8;
    }
  }
  if (v) {
    v.tenuPar = -1;
    if (v.action === "tenu") {
      changerAction(v, "lache"); v.lag = PRISES.relacheTenu;
      v.kbx = (a ? a.dir : -v.dir) * 0.8;
      if (!v.auSol) { v.vy = 1.5; }
    }
  }
}

/**
 * Effets croisés des prises après les pas de tous les persos : pummel, lancers, libérations, prises rompues (preneur ou pris touché,
 * retiré), et position du pris collée devant le preneur.
 */
export function resoudrePrises(persos: readonly EtatPerso[], ev: readonly EvenementPerso[]): void {
  const par = new Map(persos.map((e) => [e.port, e]));
  for (const x of ev) {
    const e = par.get(x.port);
    if (!e) continue;
    if (x.t === "pummel") {
      const v = par.get(e.tient);
      const c = coupDe(e);
      if (!v || !c) continue;
      const d = c.hitboxes[0]?.degats ?? 0;
      v.pourcent = Math.min(999, v.pourcent + d);
      const hl = calculHitlag(d, false);
      v.hitlag = Math.max(v.hitlag, hl); e.hitlag = Math.max(e.hitlag, hl);
    } else if (x.t === "lancer") {
      const v = par.get(e.tient);
      const c = coupDe(e);
      if (!v || !c?.lancer) continue;
      const L = c.lancer;
      v.pourcent = Math.min(999, v.pourcent + L.degats);
      const kb = knockback({ p: v.pourcent, d: L.degats, poids: persoDe(v).attributs.poids, kbg: L.kbg, bkb: L.bkb, wdsk: L.wdsk });
      const arriere = e.coup === "bthrow";
      const cote = arriere ? -e.dir : e.dir;
      let a = L.angle === 361 ? 45 : L.angle;
      if (cote < 0) a = 180 - a;
      v.tenuPar = -1; e.tient = -1;
      v.kbAttente = kb; v.angleAttente = ((a % 360) + 360) % 360; v.hitlag = 1;
      v.hitstun = calculHitstun(kb);
      v.dernierAgresseur = e.port;
      v.x = e.x + cote * persoDe(e).attributs.largeurEcb;
      changerAction(v, estTumble(kb) ? "tumble" : "hitstun");
    } else if (x.t === "liberation") {
      relacher(par.get(e.tenuPar), e);
    }
  }
  // prises rompues et position du pris
  for (const a of persos) {
    if (a.tient < 0) continue;
    const v = par.get(a.tient);
    const preneurOk = a.action === "prise" || (a.action === "coup" && (a.coup === "pummel" || /throw$/.test(a.coup))) || tientParSpecial(a);
    if (!v || v.tenuPar !== a.port || v.action !== "tenu" || !preneurOk) {
      relacher(preneurOk ? a : undefined, v && v.tenuPar === a.port && v.action === "tenu" ? v : undefined);
      a.tient = -1;
      if (v && v.tenuPar === a.port) v.tenuPar = -1;
      continue;
    }
    const A = persoDe(a).attributs;
    v.x = a.x + a.dir * A.prise.sol[0] * 0.8;
    v.y = a.y;
    v.dir = -a.dir as 1 | -1;
  }
  for (const v of persos) if (v.tenuPar >= 0 && (par.get(v.tenuPar)?.tient ?? -1) !== v.port) {
    v.tenuPar = -1;
    if (v.action === "tenu") { changerAction(v, "lache"); v.lag = PRISES.relacheTenu; }
  }
}
