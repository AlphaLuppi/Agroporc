/**
 * Familles de gestes (PURES) : chacune place ses poses clés à partir des frames et des hitboxes du coup. Positions en fractions de H,
 * repère du perso. Noms de poses communs (cibles des retouches) : `arme` (fin de la préparation), `frappe` (première frame active),
 * `fin` (dernière frame active), `suite` (accompagnement) ; le retour au repos se fait seul jusqu'au total.
 * Paramètres communs : `armement` (amplitude de la préparation), `fente` (avancée du bassin), `accomp` (amplitude de la suite).
 */
import type { P2 } from "../anim";
import type { Hitbox } from "../persos/types";
import type { ContexteCoup, Famille, Interp, Membre, PoseCle } from "./types";
import { angleDe, borne, framesDetente, mel, moins, P, plus, tourner } from "./outils";

/** Un groupe de hitboxes qui s'allument ensemble : début, fin, hitbox de référence (la plus loin du corps) en fractions de H. */
export interface Groupe { debut: number; fin: number; hb: P2; liste: Hitbox[] }

export function groupes(cx: ContexteCoup): Groupe[] {
  const { H } = cx;
  const debuts = [...new Set(cx.coup.hitboxes.map((h) => h.debut))].sort((a, b) => a - b);
  return debuts.map((d) => {
    const liste = cx.coup.hitboxes.filter((h) => h.debut === d);
    const ref = liste.reduce((a, b) => (Math.hypot(b.x, b.y - 0.5 * H) > Math.hypot(a.x, a.y - 0.5 * H) ? b : a));
    return { debut: d, fin: Math.max(...liste.map((h) => h.fin)), hb: P(ref.x / H, ref.y / H), liste };
  });
}

export const autre = (m: Membre): Membre => (m === "mainD" ? "mainG" : m === "mainG" ? "mainD" : m === "piedD" ? "piedG" : "piedD");
const estMain = (m: Membre) => m === "mainD" || m === "mainG";

/** Repères communs d'un coup. */
function reperes(cx: ContexteCoup, p: Record<string, number>) {
  const g = groupes(cx);
  const premier = g[0], dernier = g[g.length - 1];
  const det = framesDetente(cx.debut);
  // un coup rapide se prépare moins loin (sinon le membre traverse l'écran en une frame)
  const A = (p.armement ?? 1) * Math.min(1, 0.4 + 0.15 * det), F = p.fente ?? 1, S = p.accomp ?? 1;
  const vite: Interp = det <= 4 ? "lineaire" : "entree";
  const ch = cx.coup.charge;
  // préparation : à la frame de charge pour un coup chargeable (elle est tenue), sinon juste avant la détente
  const tA = ch !== undefined && ch < cx.debut ? ch : Math.max(0, cx.debut - det);
  const nf = borne(Math.round((cx.total - cx.fin) * 0.35), 2, 8);
  const b0 = cx.bassin0;
  const epaule = P(b0.x + 0.03, b0.y + 0.29);
  const libre = autre(cx.membre);
  return { vite, g, premier, dernier, A, F, S, det, tA, nf, b0, epaule, libre, sol: cx.auSol, hb0: premier?.hb ?? P(0.5, 0.6), hbN: dernier?.hb ?? P(0.5, 0.6) };
}

/** Pieds campés au sol (fente : le pied avant avance avec le bassin). */
const pieds = (sol: boolean, avant: number, arriere: number): Partial<PoseCle> => (sol ? { piedD: P(avant, 0), piedG: P(arriere, 0) } : {});

const taille: Famille = {
  nom: "taille",
  poses(cx, p) {
    const r = reperes(cx, p);
    const arc = (v: P2, a: number) => plus(r.epaule, tourner(moins(v, r.epaule), a));
    const arme = plus(r.epaule, P(-0.32 * r.A, 0.12 * r.A));
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: arme, buste: r.b0.y > 0 ? -0.12 * r.A : 0, vrille: -0.8 * r.A, bassin: P(r.b0.x - 0.05 * r.A, r.b0.y - (r.sol ? 0.03 : 0)), [r.libre]: P(0.22, 0.58), ...pieds(r.sol, 0.12, -0.12) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, buste: 0.22, vrille: 0.9, tete: 0.1, bassin: P(r.b0.x + 0.06 * r.F, r.b0.y - (r.sol ? 0.04 : 0)), [r.libre]: P(-0.12, 0.5), ...pieds(r.sol, 0.22 + 0.06 * r.F, -0.14) },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN, vrille: 1 },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: arc(r.hbN, -0.7 * r.S), buste: 0.3, vrille: 1 },
    ];
  },
};

const parDessus: Famille = {
  nom: "parDessus",
  poses(cx, p) {
    const r = reperes(cx, p);
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: plus(r.epaule, P(-0.16 * r.A, 0.46 * r.A)), buste: -0.25 * r.A, tete: -0.2, etire: 1 + 0.05 * r.A, bassin: P(r.b0.x - 0.04, r.b0.y + (r.sol ? 0.01 : 0)), [r.libre]: P(0.18, 0.62), ...pieds(r.sol, 0.12, -0.12) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, buste: 0.35, tete: 0.15, etire: 0.96, bassin: P(r.b0.x + 0.08 * r.F, r.b0.y - (r.sol ? 0.07 : 0)), [r.libre]: P(-0.1, 0.45), ...pieds(r.sol, 0.26 + 0.05 * r.F, -0.16) },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: P(r.hbN.x * 0.85, Math.max(0.06, r.hbN.y - 0.25 * r.S)), buste: 0.45, etire: 1 },
    ];
  },
};

const estoc: Famille = {
  nom: "estoc",
  poses(cx, p) {
    const r = reperes(cx, p);
    const ax = angleDe(moins(r.hb0, r.epaule));
    const recul = plus(r.epaule, P(-0.05 * r.A, (r.hb0.y - r.epaule.y) * 0.3 - 0.06));
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: recul, angleArme: ax, buste: -0.08 * r.A, vrille: -0.7 * r.A, bassin: P(r.b0.x - 0.06 * r.A, r.b0.y - (r.sol ? 0.02 : 0)), [r.libre]: P(0.16, 0.6), ...pieds(r.sol, 0.12, -0.14) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, angleArme: ax, buste: 0.2, vrille: 1, tete: 0.05, bassin: P(r.b0.x + 0.1 * r.F, r.b0.y - (r.sol ? 0.05 : 0)), [r.libre]: P(-0.16, 0.5), ...pieds(r.sol, 0.3 + 0.08 * r.F, -0.14) },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN, angleArme: angleDe(moins(r.hbN, r.epaule)) },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: mel(r.epaule, r.hbN, 1 - 0.18 * r.S), buste: 0.12 },
    ];
  },
};

const uppercut: Famille = {
  nom: "uppercut",
  poses(cx, p) {
    const r = reperes(cx, p);
    const bas = P(r.hb0.x * 0.4 - 0.05, r.epaule.y + ((r.sol ? 0.18 : r.b0.y - 0.2) - r.epaule.y) * r.A);
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: bas, buste: 0.3 * r.A, tete: 0.1, vrille: -0.4, bassin: P(r.b0.x - 0.02, r.b0.y - (r.sol ? 0.1 * r.A : 0.02)), [r.libre]: P(0.12, 0.45), ...pieds(r.sol, 0.14, -0.14) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, buste: -0.08, tete: -0.35, etire: 1.06, vrille: 0.6, bassin: P(r.b0.x + 0.03 * r.F, r.b0.y + (r.sol ? 0.03 : 0.02)), [r.libre]: P(-0.14, 0.55), ...pieds(r.sol, 0.16, -0.12) },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN, tete: -0.4 },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: plus(r.hbN, P(-0.12 * r.S, 0.04)), buste: -0.22, etire: 1 },
    ];
  },
};

const balayageBas: Famille = {
  nom: "balayageBas",
  poses(cx, p) {
    const r = reperes(cx, p);
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: P(-0.12 * r.A, 0.16), buste: 0.45, tete: -0.25, vrille: -0.6, bassin: P(r.b0.x - 0.04, 0.3), [r.libre]: P(0.08, 0.32), ...pieds(r.sol, 0.2, -0.2) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, buste: 0.6, tete: -0.35, vrille: 0.9, bassin: P(r.b0.x + 0.05 * r.F, 0.26), [r.libre]: P(-0.12, 0.3), ...pieds(r.sol, 0.3, -0.24) },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: P(r.hbN.x * 0.7, Math.max(0.05, r.hbN.y)), buste: 0.4, bassin: P(r.b0.x, 0.3) },
    ];
  },
};

const fouette: Famille = {
  nom: "fouette",
  membre: () => "piedD",
  poses(cx, p) {
    const r = reperes(cx, p);
    const genou = P(0.06, Math.min(0.5, r.hb0.y * 0.7 + 0.12));
    const appui = r.sol ? { [r.libre]: P(-0.1, 0) } : { [r.libre]: P(-0.1, r.b0.y - 0.3) };
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: genou, buste: -0.1 * r.A, vrille: -0.3, mainD: P(0.18, 0.62), mainG: P(-0.12, 0.58), ...appui },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, buste: -0.35 - 0.15 * Math.max(0, r.hb0.y - 0.5), tete: 0.25, vrille: 0.5, mainD: P(0.02, 0.7), mainG: P(-0.24, 0.62), ...appui },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: mel(genou, r.hbN, 0.4), buste: -0.1 },
    ];
  },
};

const piedSorti: Famille = {
  nom: "piedSorti",
  membre: () => "piedD",
  poses(cx, p) {
    const r = reperes(cx, p);
    const loin = plus(r.hb0, P(0.15, -0.02));
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: P(0.06, r.b0.y - 0.18), [r.libre]: P(-0.04, r.b0.y - 0.2), buste: 0.25, tete: -0.1, mainD: P(0.18, 0.62), mainG: P(0.1, 0.58) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: loin, [r.libre]: P(-0.2, r.b0.y - 0.3), buste: -0.15, tete: 0.15, mainD: P(0.14, 0.82), mainG: P(-0.22, 0.74) },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: plus(r.hbN, P(0.13, -0.02)), buste: -0.1 },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: P(0.1, r.b0.y - 0.25), buste: 0.1 },
    ];
  },
};

const piedArriere: Famille = {
  nom: "piedArriere",
  membre: () => "piedD",
  poses(cx, p) {
    const r = reperes(cx, p);
    const tuck = P(0.06, r.b0.y - 0.15);
    const out: PoseCle[] = [
      { nom: "arme", t: r.tA, interp: "sortie", bout: tuck, [r.libre]: P(0.02, r.b0.y - 0.25), buste: 0.15, tete: 0.1, mainD: P(0.24, 0.6), mainG: P(0.2, 0.52) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: plus(r.hb0, P(-0.2, 0)), [r.libre]: P(0.08, r.b0.y - 0.3), buste: 0.6, tete: -0.45, mainD: P(0.3, 0.42), mainG: P(0.2, 0.34) },
    ];
    // ruades suivantes : la jambe revient puis repart
    for (let i = 1; i < r.g.length; i++) {
      const gi = r.g[i];
      out.push({ nom: `retrait${i}`, t: Math.max(r.g[i - 1].fin + 1, gi.debut - 3), bout: tuck, buste: 0.3 });
      out.push({ nom: `frappe${i}`, t: gi.debut, interp: "entree", bout: plus(gi.hb, P(-0.2, 0)), buste: 0.6 });
    }
    out.push({ nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: tuck, buste: 0.2 });
    return out;
  },
};

const pique: Famille = {
  nom: "pique",
  poses(cx, p) {
    const r = reperes(cx, p);
    const sousPied = estMain(cx.membre);
    const tuck = { piedD: P(0.14, r.b0.y - 0.12), piedG: P(-0.06, r.b0.y - 0.08) };
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: P(r.hb0.x + 0.08, r.b0.y + 0.18 * r.A), angleArme: -Math.PI * 0.3, buste: -0.15, tete: 0.15, etire: 1.05, ...(sousPied ? tuck : {}) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, angleArme: -Math.PI / 2, buste: 0.12, tete: 0.35, etire: 0.97, [r.libre]: P(-0.2, r.b0.y + 0.15), ...(sousPied ? tuck : {}) },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN, angleArme: -Math.PI / 2 },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: P(r.hbN.x + 0.1, r.hbN.y + 0.15), etire: 1 },
    ];
  },
};

const pietinement: Famille = {
  nom: "pietinement",
  membre: () => "piedD",
  poses(cx, p) {
    const r = reperes(cx, p);
    return [
      { nom: "arme", t: r.tA, interp: "sortie", bout: P(r.hb0.x, r.b0.y - 0.08), piedG: P(r.hb0.x - 0.06, r.b0.y - 0.1), buste: -0.1, mainD: P(0.22, 0.8), mainG: P(-0.2, 0.78) },
      { nom: "frappe", t: { de: "debut" }, interp: r.vite, bout: r.hb0, piedG: plus(r.hb0, P(-0.06, 0.04)), buste: 0.1, tete: 0.3 },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", bout: r.hbN, piedG: plus(r.hbN, P(-0.06, 0.04)) },
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: P(r.hbN.x + 0.04, r.b0.y - 0.25) },
    ];
  },
};

/**
 * Toupie : le perso tourne sur lui-même (canal `tour`), l'arme ou le bras tendu à l'horizontale devant lui ; vu de profil, le bout passe
 * devant, au centre et derrière. Un tour toutes les `periode` frames (8 par défaut) de la première à la dernière frame active.
 */
const toupie: Famille = {
  nom: "toupie",
  poses(cx, p) {
    const r = reperes(cx, p);
    const devant = P(Math.max(0.5, Math.abs(r.hb0.x)), r.hb0.y);
    const tours = Math.max(1, Math.round((cx.fin - cx.debut + 2) / (p.periode ?? 8)));
    const T = tours * 2 * Math.PI;
    const bras = { bout: devant, angleArme: 0, vrille: 1, [r.libre]: P(-0.32, devant.y + 0.04) };
    return [
      // élan : le corps se tourne à l'opposé, l'arme part derrière
      { nom: "arme", t: r.tA, interp: "sortie", ...bras, tour: -0.9 * Math.PI, buste: 0.12, bassin: P(r.b0.x, r.b0.y - (r.sol ? 0.04 : 0)) },
      { nom: "frappe", t: { de: "debut" }, interp: "lineaire", ...bras, tour: 0, buste: 0.05 },
      { nom: "fin", t: { de: "fin" }, interp: "lineaire", ...bras, tour: T },
      // le dernier tour s'amortit, puis le corps reste de face (T est un multiple de 2π : aucun retour en arrière)
      { nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", tour: T + 0.6 * Math.PI, bout: P(devant.x * 0.8, devant.y - 0.1) },
      { nom: "arret", t: { de: "total" }, interp: "lisse", tour: T + 2 * Math.PI },
    ];
  },
};

/** Devant puis derrière (et ainsi de suite) : chaque groupe de hitboxes frappe de son côté, le bout passe sous le corps entre deux. */
const devantDerriere: Famille = {
  nom: "devantDerriere",
  poses(cx, p) {
    const r = reperes(cx, p);
    const bassinBas = P(r.b0.x, r.sol ? 0.3 : r.b0.y);
    const out: PoseCle[] = [
      { nom: "arme", t: r.tA, interp: "sortie", bout: P(0.05, 0.4), buste: 0.35, tete: -0.1, vrille: -0.6, bassin: bassinBas, ...pieds(r.sol, 0.24, -0.24) },
    ];
    if (p.tourne) {
      // le corps tourne sur lui-même : un demi-tour à chaque changement de côté, le bout reste devant le corps
      let tour = 0;
      r.g.forEach((g, i) => {
        if (i > 0 && (g.hb.x >= 0) !== (r.g[i - 1].hb.x >= 0)) tour += Math.PI;
        out.push({ nom: i === 0 ? "frappe" : `frappe${i + 1}`, t: g.debut, interp: "lineaire", bout: P(Math.abs(g.hb.x), g.hb.y), tour, buste: 0.5, vrille: 1 });
        out.push({ nom: i === r.g.length - 1 ? "fin" : `fin${i + 1}`, t: g.fin, interp: "lineaire", bout: P(Math.abs(g.hb.x), g.hb.y), tour });
      });
      const T = Math.ceil(tour / (2 * Math.PI) - 1e-9) * 2 * Math.PI;
      out.push({ nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: P(Math.abs(r.hbN.x) * 0.7, 0.25), buste: 0.3, tour: tour + (T - tour) * 0.6 });
      out.push({ nom: "arret", t: { de: "total" }, tour: T });
      return out;
    }
    r.g.forEach((g, i) => {
      const devant = g.hb.x >= 0;
      if (i > 0) {
        const prec = r.g[i - 1];
        const mi = Math.round((prec.fin + g.debut) / 2);
        if (mi > prec.fin && mi < g.debut) out.push({ nom: `passage${i}`, t: mi, bout: P(0, 0.14), buste: 0.6, vrille: 0 });
      }
      out.push({ nom: i === 0 ? "frappe" : `frappe${i + 1}`, t: g.debut, interp: r.vite, bout: g.hb, buste: devant ? 0.5 : 0.45, vrille: devant ? 1 : -1, [r.libre]: P(devant ? -0.2 : 0.2, 0.4) });
      out.push({ nom: i === r.g.length - 1 ? "fin" : `fin${i + 1}`, t: g.fin, interp: "lineaire", bout: g.hb });
    });
    out.push({ nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: P(r.hbN.x * 0.7, 0.25), buste: 0.3 });
    return out;
  },
};

const serie: Famille = {
  nom: "serie",
  poses(cx, p) {
    const r = reperes(cx, p);
    const out: PoseCle[] = [];
    r.g.forEach((g, i) => {
      const retrait = mel(r.epaule, g.hb, 0.45);
      const t0 = i === 0 ? Math.max(0, g.debut - Math.max(2, r.det)) : Math.max(r.g[i - 1].fin + 1, g.debut - 3);
      if (t0 < g.debut) out.push({ nom: i === 0 ? "arme" : `retrait${i}`, t: t0, interp: "sortie", bout: retrait, vrille: -0.4, buste: 0.05 });
      out.push({ nom: i === 0 ? "frappe" : `frappe${i}`, t: g.debut, interp: "entree", bout: g.hb, vrille: 0.8, buste: 0.15, [r.libre]: P(-0.1, 0.5) });
      out.push({ nom: i === r.g.length - 1 ? "fin" : `tenu${i}`, t: g.fin, interp: "lineaire", bout: g.hb });
    });
    out.push({ nom: "suite", t: { de: "fin", d: r.nf }, interp: "sortie", bout: mel(r.epaule, r.hbN, 0.6) });
    return out;
  },
};

/** Instant d'un coup sans hitbox : apparition du projectile, lancer, prise, sinon un tiers du coup. */
export const instantAction = (cx: ContexteCoup): number => {
  const c = cx.coup;
  return c.apparitions?.[0] ?? c.lancer?.frame ?? c.prise?.[0] ?? (c.hitboxes.length ? cx.debut : Math.round(c.total * 0.35));
};

const tir: Famille = {
  nom: "tir",
  poses(cx) {
    const t = Math.max(2, instantAction(cx));
    const b0 = cx.bassin0;
    return [
      { nom: "arme", t: Math.max(1, t - 6), interp: "sortie", mainD: P(-0.12, 0.66), mainG: P(0.3, 0.64), buste: -0.12, vrille: -0.8, bassin: P(b0.x - 0.04, b0.y) },
      { nom: "frappe", t, interp: "entree", trainee: true, mainD: P(0.46, 0.68), mainG: P(-0.12, 0.56), buste: 0.22, vrille: 1, bassin: P(b0.x + 0.05, b0.y - (cx.auSol ? 0.03 : 0)) },
      { nom: "suite", t: Math.min(cx.total, t + 7), interp: "sortie", mainD: P(0.38, 0.6), buste: 0.1 },
    ];
  },
};

const prise: Famille = {
  nom: "prise",
  // la main gauche saisit et lance (la droite garde l'arme)
  membre: () => "mainG",
  poses(cx) {
    const b0 = cx.bassin0;
    const n = cx.nom;
    if (n === "grab" || n === "dashGrab") {
      const [a, b] = cx.coup.prise ?? [Math.max(2, instantAction(cx)), instantAction(cx) + 2];
      return [
        { nom: "arme", t: Math.max(1, a - 3), mainD: P(0.18, 0.62), mainG: P(0.14, 0.56), buste: 0.1 },
        { nom: "frappe", t: a, interp: "entree", trainee: true, mainD: P(0.44, 0.6), mainG: P(0.4, 0.52), buste: 0.3, bassin: P(b0.x + 0.1, b0.y - 0.03) },
        { nom: "fin", t: b, mainD: P(0.44, 0.6), mainG: P(0.4, 0.52) },
      ];
    }
    if (n === "pummel") {
      const t = Math.max(2, cx.debut);
      return [
        { nom: "arme", t: Math.max(1, t - 3), mainD: P(0.2, 0.5), bout: P(0.02, 0.6), buste: 0.1 },
        { nom: "frappe", t, interp: "entree", mainD: P(0.2, 0.5), bout: P(0.4, 0.62), buste: 0.25 },
      ];
    }
    // lancers : la victime est tenue, élan à l'opposé, puis lâchée dans la direction du lancer
    const t0 = cx.coup.lancer?.frame ?? Math.round(cx.total * 0.4);
    const fin: P2 = n === "fthrow" ? P(0.48, 0.62) : n === "bthrow" ? P(-0.38, 0.7) : n === "uthrow" ? P(0.08, 1.02) : P(0.26, 0.12);
    const tient = P(0.3, 0.6);
    const elan = mel(tient, fin, -0.4);
    const sens = fin.x > 0.1 ? 1 : fin.x < -0.1 ? -1 : 0;
    return [
      { nom: "tient", t: 1, bout: tient, buste: 0.1 },
      { nom: "arme", t: Math.max(2, t0 - 5), interp: "sortie", bout: elan, buste: -0.25 * sens + (n === "dthrow" ? -0.1 : 0), vrille: -0.6 * sens, bassin: P(b0.x - 0.05 * sens, b0.y + (n === "uthrow" ? -0.05 : 0)) },
      { nom: "frappe", t: t0, interp: "entree", trainee: true, bout: fin, buste: 0.35 * sens + (n === "dthrow" ? 0.4 : 0), vrille: sens, bassin: P(b0.x + 0.08 * sens, b0.y - (n === "dthrow" ? 0.12 : 0.03)) },
      { nom: "suite", t: Math.min(cx.total, t0 + 6), interp: "sortie", bout: mel(tient, fin, 0.8) },
    ];
  },
};

const garde: Famille = {
  nom: "garde",
  poses(cx) {
    const b0 = cx.bassin0;
    const t = Math.max(2, instantAction(cx));
    return [
      { nom: "arme", t: Math.max(1, t - 3), interp: "sortie", mainD: P(0.22, 0.7), mainG: P(0.18, 0.56), buste: 0.05, vrille: 0.4, bassin: P(b0.x - 0.03, b0.y - 0.02) },
      { nom: "frappe", t, interp: "rebond", trainee: true, mainD: P(0.36, 0.72), mainG: P(0.3, 0.6), buste: 0.15, vrille: 0.7 },
      { nom: "fin", t: Math.max(t + 1, cx.total - 8), mainD: P(0.34, 0.7), mainG: P(0.28, 0.58), buste: 0.12 },
    ];
  },
};

export const FAMILLES: Record<string, Famille> = {
  taille, parDessus, estoc, uppercut, balayageBas, fouette, piedSorti, piedArriere, pique, pietinement, toupie, devantDerriere, serie, tir, prise, garde,
};
