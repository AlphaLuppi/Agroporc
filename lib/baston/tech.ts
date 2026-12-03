/**
 * Tech (Melee / P+) : L / R dans les 20 frames avant le contact (verrou de 40 frames après un appui), tech sur place, tech roulade,
 * tech au mur et au plafond ; missed tech (couché au sol, 26 frames avant de pouvoir se relever) ; jab reset (coup faible sur un perso
 * couché : relevé forcé, sans intangibilité) ; relevés (normal, roulade, attaque). Pur.
 */
import { TECH } from "./formules";
import { lancerCoup } from "./attaques";
import type { Lecture } from "./mouvement";
import { changerAction, type EtatPerso } from "./perso";

/** Durées et intangibilités des techs et des relevés (estimées, cf. MANQUES.md). */
export const TECHS = {
  tech: { total: 26, intangible: [1, 20] as [number, number] },
  techRoulade: { total: 40, intangible: [1, 20] as [number, number], distance: 30 },
  techMur: { total: 20, intangible: [1, 14] as [number, number] },
  releve: { total: 30, intangible: [1, 22] as [number, number] },
  releveRoulade: { total: 35, intangible: [1, 20] as [number, number], distance: 24 },
  /** relevé forcé d'un jab reset : aucune intangibilité */
  releveForce: { total: 30 },
  /** couché sans rien faire : relevé automatique au bout de (frames) */
  coucheMax: 120,
} as const;

/** Met à jour le tampon de tech (appui de L / R) et son verrou. Appelé chaque frame. */
export function majTampon(e: EtatPerso, l: Lecture): void {
  if (e.techTampon > 0) e.techTampon--;
  if (e.techVerrou > 0) e.techVerrou--;
  if ((l.shieldNumerique || l.shield) && e.techVerrou === 0) {
    e.techTampon = TECH.fenetre;
    e.techVerrou = TECH.verrou;
  }
}

export const enTumble = (e: EtatPerso): boolean => e.action === "tumble";

/** Contact avec le sol en tumble : tech (sur place ou roulade selon le stick) ou missed tech. */
export function atterrirEnTumble(e: EtatPerso, sx: number): void {
  e.kbx = 0; e.kby = 0; e.vx = 0; e.vy = 0; e.hitstun = 0;
  if (e.techTampon > 0) {
    e.techTampon = 0;
    if (sx !== 0) { changerAction(e, "techRoulade"); e.sp2 = sx > 0 ? 1 : -1; }
    else changerAction(e, "tech");
    return;
  }
  changerAction(e, "couche");
}

/** Contact avec un mur ou un plafond en tumble : tech ou rebond. Rend vrai si le perso a tech. */
export function toucherParoi(e: EtatPerso, plafond: boolean): boolean {
  if (e.techTampon > 0) {
    e.techTampon = 0;
    e.kbx = 0; e.kby = 0; e.vx = 0; e.vy = 0;
    changerAction(e, plafond ? "techPlafond" : "techMur");
    return true;
  }
  if (plafond) e.kby = -e.kby * 0.8;
  else e.kbx = -e.kbx * 0.8;
  return false;
}

/** Coup reçu en étant couché : jab reset si le knockback n'envoie pas en tumble. Rend vrai si c'est un jab reset. */
export function jabReset(e: EtatPerso, tumble: boolean): boolean {
  if (e.action !== "couche" || tumble) return false;
  changerAction(e, "releve");
  e.sp1 = 1; // relevé forcé : pas d'intangibilité
  e.kbAttente = 0; e.hitstun = 0;
  return true;
}

/** Décisions depuis le sol couché (après les 26 frames de missed tech) : relevé, roulade, attaque. */
export function deciderCouche(e: EtatPerso, l: Lecture): boolean {
  if (e.action !== "couche" || e.fa < TECH.sol) return false;
  if (l.a || l.b) { lancerCoup(e, "getupAttaque"); return true; }
  if (l.sx !== 0) { changerAction(e, "releveRoulade"); e.sp2 = l.sx > 0 ? 1 : -1; e.sp1 = 0; return true; }
  if (l.sy > 0 || l.saut || l.shield || e.fa >= TECHS.coucheMax) { changerAction(e, "releve"); e.sp1 = 0; return true; }
  return false;
}

const dans = (f: number, [a, b]: readonly [number, number]) => f >= a && f <= b;

/** Actions gérées par `pasTech`. */
export const ACTIONS_TECH: ReadonlySet<string> = new Set(["tech", "techRoulade", "techMur", "techPlafond", "couche", "releve", "releveRoulade", "lache"]);

/**
 * Techs et relevés : `fin` faux = début de frame (vitesses, intangibilité selon `fa + 1`) ; `fin` vrai = fin de frame (après l'avance
 * de `fa`), fin des actions temporisées.
 */
export function pasTech(e: EtatPerso, fin: boolean): void {
  const f = e.fa + 1;
  const roule = (T: { total: number; intangible: readonly [number, number]; distance: number }) => {
    if (!fin) {
      e.intangible = dans(f, T.intangible) ? 1 : 0;
      e.vx = f < T.total - 10 ? (e.sp2 * T.distance) / (T.total - 10) : 0;
    } else if (e.fa >= T.total) { e.intangible = 0; e.vx = 0; changerAction(e, "attente"); }
  };
  switch (e.action) {
    case "tech":
      if (!fin) e.intangible = dans(f, TECHS.tech.intangible) ? 1 : 0;
      else if (e.fa >= TECHS.tech.total) { e.intangible = 0; changerAction(e, "attente"); }
      break;
    case "techRoulade": roule(TECHS.techRoulade); break;
    case "releveRoulade": roule(TECHS.releveRoulade); break;
    case "techMur": case "techPlafond":
      if (!fin) { e.intangible = dans(f, TECHS.techMur.intangible) ? 1 : 0; e.vy = 0; }
      else if (e.fa >= TECHS.techMur.total) { e.intangible = 0; changerAction(e, "chute"); }
      break;
    case "couche":
      if (!fin) e.vx = 0;
      break;
    case "releve": {
      const force = e.sp1 === 1;
      if (!fin) e.intangible = !force && dans(f, TECHS.releve.intangible) ? 1 : 0;
      else if (e.fa >= (force ? TECHS.releveForce.total : TECHS.releve.total)) { e.intangible = 0; e.sp1 = 0; changerAction(e, "attente"); }
      break;
    }
    case "lache":
      if (fin && e.fa >= e.lag) { e.lag = 0; changerAction(e, e.auSol ? "attente" : "chute"); }
      break;
  }
}
