/**
 * Rebord (Melee / P+) : saisie automatique en descente (de face ; de face ou de dos pendant un up-B), ledge hog (un seul occupant : l'arrivant
 * n'est pas saisi), invincibilité à la première prise depuis le dernier sol ou le dernier coup reçu, et options : relevé, roulade, attaque,
 * saut, lâcher (stick bas ou vers l'extérieur). Ledge dash = lâcher, double saut, airdodge vers le sol (rien de spécial à programmer :
 * l'invincibilité de la prise court pendant la chute). Options lentes à partir de 100 % (tableur P+ 3.2, « Ledge Options »). Pur.
 */
import { rebordProche } from "./collision";
import { coupDe, lancerCoup } from "./attaques";
import type { EvenementPerso, Lecture } from "./mouvement";
import { changerAction, persoDe, type Action, type EtatPerso } from "./perso";
import type { BasePerso, Perso } from "./persos/types";
import type { Stage } from "./stages";

export const REBORD = {
  /** invincibilité à la première prise (frames) */
  invincibilite: 30,
  /** frames pendant lesquelles on ne peut pas reprendre un rebord après l'avoir lâché ou quitté par un saut (estimé) */
  delaiReprise: 30,
  /** portée de la saisie au-delà de la demi-largeur de l'ECB (u, estimé) */
  portee: 6,
  /** stick vers le bas pour lâcher (valeur de l'accroupi) */
  seuilBas: 0.6875,
  /** distance du relevé au-delà de la demi-largeur (u, estimé) */
  distanceReleve: 4,
  /** distance de la roulade du rebord (u, estimé) */
  distanceRoulade: 32,
  /** portée du grappin d'Elsa au-delà de la demi-largeur, et hauteur sous le rebord (u, estimés) */
  tether: 40,
  tetherHauteur: 30,
} as const;

/**
 * Frames du tableur P+ 3.2 (« Ledge Options ») absentes des attributs : attaque (première frame vulnérable), saut (frame de départ =
 * fin d'intangibilité) sous 100 %, et toutes les options à partir de 100 %. Prise (CliffCatch) : nombre de frames de l'animation sur rukaidata.
 */
const TABLE: Readonly<Record<BasePerso, { prise: number; attaqueV: number; saut: number; lent: { releveV: number; releveTotal: number; rouladeV: number; rouladeTotal: number; attaqueV: number; saut: number } }>> = {
  "Falco": { prise: 21, attaqueV: 22, saut: 15, lent: { releveV: 56, releveTotal: 60, rouladeV: 63, rouladeTotal: 80, attaqueV: 54, saut: 20 } },
  "Link": { prise: 7, attaqueV: 26, saut: 15, lent: { releveV: 56, releveTotal: 60, rouladeV: 64, rouladeTotal: 80, attaqueV: 48, saut: 22 } },
  "Ganondorf": { prise: 21, attaqueV: 21, saut: 12, lent: { releveV: 50, releveTotal: 59, rouladeV: 61, rouladeTotal: 79, attaqueV: 34, saut: 19 } },
  "Peach": { prise: 21, attaqueV: 7, saut: 11, lent: { releveV: 56, releveTotal: 60, rouladeV: 58, rouladeTotal: 80, attaqueV: 41, saut: 21 } },
  "Marth": { prise: 21, attaqueV: 21, saut: 12, lent: { releveV: 56, releveTotal: 59, rouladeV: 55, rouladeTotal: 79, attaqueV: 35, saut: 22 } },
  "Captain Falcon": { prise: 21, attaqueV: 21, saut: 13, lent: { releveV: 50, releveTotal: 59, rouladeV: 55, rouladeTotal: 79, attaqueV: 34, saut: 22 } },
};

/** Frames de la prise du rebord (CliffCatch, rukaidata P+) avant de pouvoir choisir une option. */
export const priseRebord = (p: Perso): number => TABLE[p.base].prise;

export interface OptionsRebord {
  releveV: number; releveTotal: number; rouladeV: number; rouladeTotal: number; attaqueV: number; saut: number;
}

/** Frames des options du rebord selon le pourcentage (lentes à partir de 100 %). */
export function optionsRebord(p: Perso, pourcent: number): OptionsRebord {
  const t = TABLE[p.base];
  if (pourcent >= 100) return t.lent;
  const r = p.attributs.rebord;
  return { releveV: r.releveVulnerable, releveTotal: r.releveTotal, rouladeV: r.rouladeVulnerable, rouladeTotal: r.rouladeTotal, attaqueV: t.attaqueV, saut: t.saut };
}

/** Actions passées au rebord (le perso l'occupe). */
export const ACTIONS_REBORD: ReadonlySet<Action> = new Set<Action>(["rebord", "rebordReleve", "rebordRoulade", "rebordSaut"]);

/** Actions qui peuvent saisir un rebord, et coups qui le peuvent (up-B), de face ou de dos. */
const PEUT_SAISIR: ReadonlySet<Action> = new Set<Action>(["chute", "saut", "chuteSpeciale", "tumble"]);
const COUPS_SAISIE = new Set(["upB", "upBAir"]);

const occupe = (persos: readonly EtatPerso[], i: number): boolean => persos.some((p) => p.rebord === i && ACTIONS_REBORD.has(p.action));

/** Position du perso suspendu au rebord. */
function suspendre(e: EtatPerso, stage: Stage, i: number): void {
  const A = persoDe(e).attributs, rb = stage.rebords[i];
  e.x = rb.x + rb.cote * (A.largeurEcb / 2);
  e.y = rb.y - A.hauteurEcb * 0.9;
}

/** Peut-il saisir un rebord à cette frame ? Rend l'index du rebord ou −1. */
function rebordSaisissable(e: EtatPerso, stage: Stage): number {
  if (e.auSol || e.hitlag > 0 || e.rebordDelai > 0) return -1;
  const A0 = persoDe(e).attributs;
  // grappin (chaîne du passe-plat) : tether au rebord pendant les frames de prise, même en montant
  const c = e.action === "coup" ? coupDe(e) : undefined;
  if (c?.special === "grappin" && c.prise && e.fa >= c.prise[0] && e.fa <= c.prise[1]) {
    const rb = rebordProche({ x: e.x, y: e.y }, e.dir, stage, A0.largeurEcb / 2 + REBORD.tether, REBORD.tetherHauteur);
    return rb ? stage.rebords.indexOf(rb) : -1;
  }
  if (e.vy + e.kby > 0) return -1;
  const upB = e.action === "coup" && COUPS_SAISIE.has(e.coup);
  if (!PEUT_SAISIR.has(e.action) && !upB) return -1;
  if (e.action === "tumble" && e.hitstun > 0) return -1;
  const A = persoDe(e).attributs;
  const portee = A.largeurEcb / 2 + REBORD.portee;
  const dirs: (1 | -1)[] = upB ? [e.dir, -e.dir as 1 | -1] : [e.dir];
  for (const d of dirs) {
    const rb = rebordProche({ x: e.x, y: e.y }, d, stage, portee, A.hauteurEcb);
    if (rb) return stage.rebords.indexOf(rb);
  }
  return -1;
}

/**
 * Saisies de la frame, après le pas de tous les persos. Ordre des ports : si deux persos visent le même rebord libre à la même frame,
 * le plus proche le prend (à égalité, le plus petit port). Libère aussi le rebord des persos qui l'ont quitté (coup reçu, option finie).
 */
export function saisirRebords(persos: readonly EtatPerso[], stage: Stage, ev: EvenementPerso[]): void {
  for (const e of persos) if (e.rebord >= 0 && !ACTIONS_REBORD.has(e.action)) e.rebord = -1;
  const voeux: { e: EtatPerso; i: number; d: number }[] = [];
  for (const e of persos) {
    if (e.action === "elimine" || e.action === "respawn") continue;
    const i = rebordSaisissable(e, stage);
    if (i >= 0 && !occupe(persos, i)) voeux.push({ e, i, d: Math.hypot(e.x - stage.rebords[i].x, e.y - stage.rebords[i].y) });
  }
  voeux.sort((a, b) => a.d - b.d || a.e.port - b.e.port);
  for (const { e, i } of voeux) {
    if (occupe(persos, i)) continue;
    const A = persoDe(e).attributs, rb = stage.rebords[i];
    changerAction(e, "rebord");
    e.rebord = i;
    e.dir = -rb.cote as 1 | -1;
    e.vx = 0; e.vy = 0; e.kbx = 0; e.kby = 0; e.fastFall = false; e.coup = ""; e.hitstun = 0; e.lag = 0;
    e.sautsAir = A.sautsAir; e.speciauxAir = 0;
    if (e.prisesRebord === 0) e.intangible = Math.max(e.intangible, REBORD.invincibilite);
    e.prisesRebord++;
    suspendre(e, stage, i);
    ev.push({ t: "rebord", port: e.port });
  }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));

/** Index du sol qui porte le rebord. */
const solDuRebord = (stage: Stage, i: number): number => {
  const rb = stage.rebords[i];
  return stage.sols.findIndex((s) => !s.traversable && s.y === rb.y && (rb.cote === 1 ? s.x2 === rb.x : s.x1 === rb.x));
};

/** Pose le perso sur la scène au bord du rebord (avant de le déplacer). */
function poserSurScene(e: EtatPerso, stage: Stage, i: number, x: number): void {
  e.x = x; e.y = stage.rebords[i].y;
  e.auSol = true; e.sol = solDuRebord(stage, i);
}

/**
 * Une frame au rebord (actions `ACTIONS_REBORD`) : décision des options depuis la suspension, puis déroulé de l'option.
 * Rend vrai si le perso est passé à un coup (attaque du rebord), que l'appelant fait avancer comme un coup.
 */
export function pasRebord(e: EtatPerso, l: Lecture, stage: Stage, ev: EvenementPerso[]): boolean {
  const p = persoDe(e), A = p.attributs;
  const i = e.rebord;
  if (i < 0) { changerAction(e, "chute"); return false; }
  const rb = stage.rebords[i];
  const o = optionsRebord(p, e.pourcent);
  const demi = A.largeurEcb / 2;
  e.vx = 0; e.vy = 0;

  if (e.action === "rebord") {
    suspendre(e, stage, i);
    if (e.fa < priseRebord(p)) { e.fa++; return false; }
    const versScene = l.sx * rb.cote < 0;
    const versDehors = l.sx * rb.cote > 0;
    if (l.saut) {
      changerAction(e, "rebordSaut");
      e.intangible = o.saut - 1;
    } else if (l.a || l.b) {
      e.rebord = -1;
      lancerCoup(e, "ledgeAttaque", -rb.cote as 1 | -1);
      poserSurScene(e, stage, i, rb.x - rb.cote * demi);
      e.intangible = o.attaqueV - 1;
      e.fa++;
      return true;
    } else if (l.shield || l.z) {
      changerAction(e, "rebordRoulade");
      e.intangible = o.rouladeV - 1;
    } else if (versScene || l.sy > 0) {
      changerAction(e, "rebordReleve");
      e.intangible = o.releveV - 1;
    } else if (versDehors || l.sy <= -REBORD.seuilBas) {
      // lâcher : l'invincibilité restante de la prise continue (ledge dash)
      changerAction(e, "chute");
      e.rebord = -1;
      e.rebordDelai = REBORD.delaiReprise;
      e.x = rb.x + rb.cote * (demi + 1);
      ev.push({ t: "lacheRebord", port: e.port });
      return false;
    } else { e.fa++; return false; }
  }

  const f = e.fa + 1;
  const debutX = rb.x + rb.cote * demi, debutY = rb.y - A.hauteurEcb * 0.9;
  switch (e.action) {
    case "rebordReleve": case "rebordRoulade": {
      const roulade = e.action === "rebordRoulade";
      const v = roulade ? o.rouladeV : o.releveV, total = roulade ? o.rouladeTotal : o.releveTotal;
      const finX = rb.x - rb.cote * (demi + (roulade ? REBORD.distanceRoulade : REBORD.distanceReleve));
      if (f < v) { e.x = lerp(debutX, finX, f / v); e.y = lerp(debutY, rb.y, (f / v) * 2); e.auSol = false; e.sol = -1; }
      else poserSurScene(e, stage, i, finX);
      if (f >= total) { poserSurScene(e, stage, i, finX); e.rebord = -1; changerAction(e, "attente"); return false; }
      break;
    }
    case "rebordSaut": {
      if (f < o.saut) { e.x = lerp(debutX, rb.x, f / o.saut); e.y = lerp(debutY, rb.y + 2, f / o.saut); break; }
      e.rebord = -1;
      e.rebordDelai = REBORD.delaiReprise;
      e.x = rb.x; e.y = rb.y + 2;
      e.vy = A.rebord.sautV;
      e.vx = -rb.cote * A.rebord.sautH;
      e.auSol = false; e.sol = -1;
      changerAction(e, "saut");
      ev.push({ t: "saut", port: e.port });
      return false;
    }
  }
  e.fa++;
  return false;
}
