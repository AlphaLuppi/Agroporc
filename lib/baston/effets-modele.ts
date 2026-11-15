/**
 * Effets visuels décidés depuis les événements du match (PUR) : flash d'impact, secousse et gel calés sur le hitlag, éclat en étoile au
 * point de contact, étincelles orientées selon l'angle d'éjection et teintées par la matière du coup (feu, électricité, lame, glace,
 * ténèbres), entaille des lames, impact frames (1 à 3 images en contraste inversé) et coup de zoom sur les gros coups, lignes de vitesse
 * sur les coups qui tuent, onde de choc, souffle du KO venu du bord de sortie, étoile et colonne de lumière, éclats et onde du shield,
 * anneaux du double saut, de l'esquive et du tech, poussières (saut, réception, dash, glissade, tech raté), scintillements, bulles de
 * texte rigolotes (lore des persos) ; effets continus : sillage d'un perso éjecté, grains d'un smash en charge, poussière de course.
 * Avec prefers-reduced-motion : ni impact frames, ni lignes de vitesse, ni colonne, ni zoom, secousse réduite.
 * Rien ne masque une hitbox : le rendu dessine les effets derrière les persos, sauf les impact frames (une à trois images).
 */
import type { EvenementMatch } from "./match";
import { PERSOS } from "./persos";
import type { IdPerso } from "./persos/types";

export type TypeEffet =
  | "impact" | "flash" | "secousse" | "etincelles" | "lignes" | "onde" | "etoile" | "colonne" | "eclats" | "poussiere" | "bulle" | "aura"
  // éclat en étoile au point de contact, entaille d'une lame, souffle du KO venu du bord, coup de zoom de la caméra
  | "eclat" | "entaille" | "souffleKo" | "zoom"
  // anneau aplati (saut, double saut, esquive aérienne), sillage d'un perso éjecté, grains qui convergent pendant une charge, scintillement
  | "anneau" | "sillage" | "charge" | "scintille";

/** Où naît l'effet sur le perso. */
export type Ancre = "centre" | "pieds" | "mains";

export interface Effet {
  type: TypeEffet;
  /** frames */
  duree: number;
  intensite: number;
  port?: number;
  /** angle d'éjection (degrés) */
  angle?: number;
  texte?: string;
  /** matière du coup (couleur des étincelles) : normal, feu, electrique, coupe, glace, tenebres… */
  variante?: string;
  ancre?: Ancre;
}

/** Dégâts au-delà desquels un coup a ses impact frames. */
export const SEUIL_IMPACT = 14;
/** Knockback d'un coup qui tue (lignes de vitesse). */
export const SEUIL_LETAL = 140;
/** Dégâts d'une onde de choc. */
export const SEUIL_ONDE = 18;

export interface InfosEffets {
  perso?(port: number): IdPerso | undefined;
  /** angle (degrés) qui pointe du bord de sortie vers le stage, pour le souffle du KO */
  sortie?(port: number): number | undefined;
}

const bulle = (port: number, perso: IdPerso | undefined, cle: string): Effet[] => {
  const t = perso ? PERSOS[perso].lore.bulles[cle] : undefined;
  return t ? [{ type: "bulle", duree: 75, intensite: 1, port, texte: t }] : [];
};

export function effetsDepuis(ev: readonly EvenementMatch[], opts: { reduit: boolean }, infos: InfosEffets = {}): Effet[] {
  const out: Effet[] = [];
  const persoDe = (p: number) => infos.perso?.(p);
  for (const x of ev) {
    switch (x.t) {
      case "touche": {
        const d = x.degats, v = x.effet;
        out.push({ type: "flash", duree: 3, intensite: Math.min(1, d / 25), port: x.vic });
        out.push({ type: "secousse", duree: x.hitlag, intensite: Math.min(1, d / 30) * (opts.reduit ? 0.3 : 1), port: x.vic });
        out.push({ type: "eclat", duree: 5 + Math.min(7, Math.floor(d / 3)), intensite: Math.min(1, d / 22), port: x.vic, angle: x.angle, variante: v });
        out.push({ type: "etincelles", duree: 14, intensite: Math.min(1, d / 20), port: x.vic, angle: x.angle, variante: v });
        if (v === "coupe") out.push({ type: "entaille", duree: 8, intensite: Math.min(1, d / 18), port: x.vic, angle: x.angle });
        if (d >= SEUIL_IMPACT && !opts.reduit) out.push({ type: "impact", duree: Math.max(1, Math.min(3, Math.floor(x.hitlag / 4), x.hitlag)), intensite: 1, port: x.vic });
        if (d >= SEUIL_IMPACT && !opts.reduit) out.push({ type: "zoom", duree: x.hitlag + 6, intensite: Math.min(1, d / 28) });
        if (d >= SEUIL_ONDE) out.push({ type: "onde", duree: 18, intensite: Math.min(1, d / 30), port: x.vic });
        if (x.kb >= SEUIL_LETAL && !opts.reduit) out.push({ type: "lignes", duree: x.hitlag + 12, intensite: Math.min(1, x.kb / 250), port: x.vic, angle: x.angle });
        const pa = persoDe(x.att), pv = persoDe(x.vic);
        const base = x.coup.split(":")[0];
        if (pa === "trefle" && (base === "fsmash" || base === "fair" || base === "upB")) out.push(...bulle(x.att, pa, x.tipper ? "tipper" : "sansTipper"));
        if (pa === "tigre" && base === "fsmash") out.push(...bulle(x.att, pa, pv === "macron" ? "fsmashMacron" : "fsmash"));
        if (pa === "macron" && base.startsWith("neutralB")) out.push(...bulle(x.att, pa, "neutralB"));
        if (pa === "mijote" && base.startsWith("neutralB")) out.push(...bulle(x.att, pa, "neutralBTouche"));
        break;
      }
      case "shield":
        if (x.casse) {
          out.push({ type: "eclats", duree: 40, intensite: 1, port: x.vic });
          out.push({ type: "onde", duree: 22, intensite: 1, port: x.vic });
          if (!opts.reduit) out.push({ type: "zoom", duree: 14, intensite: 0.8 });
        } else {
          out.push({ type: "flash", duree: 2, intensite: x.powershield ? 0.8 : Math.min(0.6, x.degats / 30), port: x.vic });
          out.push({ type: "anneau", duree: 10, intensite: Math.min(1, 0.3 + x.degats / 25), port: x.vic, variante: x.powershield ? "parfait" : "bouclier" });
          out.push({ type: "etincelles", duree: 10, intensite: Math.min(0.5, x.degats / 30), port: x.vic, angle: 90, variante: x.powershield ? "electrique" : "glace" });
        }
        break;
      case "clank":
        out.push({ type: "eclat", duree: 7, intensite: 0.6, port: x.a, angle: 90, variante: "electrique", ancre: "mains" });
        out.push({ type: "flash", duree: 2, intensite: 0.4, port: x.a });
        break;
      case "ko":
        out.push({ type: "etoile", duree: 50, intensite: 1, port: x.port });
        out.push({ type: "souffleKo", duree: 44, intensite: 1, port: x.port, angle: infos.sortie?.(x.port) ?? 90 });
        out.push({ type: "secousse", duree: 14, intensite: opts.reduit ? 0.3 : 1, port: x.port });
        out.push({ type: "flash", duree: 4, intensite: 1, port: x.port });
        if (!opts.reduit) out.push({ type: "colonne", duree: 45, intensite: 1, port: x.port });
        out.push(...bulle(x.port, persoDe(x.port), "ko"));
        break;
      case "atterrissage":
        out.push({ type: "poussiere", duree: 18, intensite: 0.6, port: x.port, ancre: "pieds", variante: "deuxCotes" });
        break;
      case "wavedash":
        out.push({ type: "poussiere", duree: 24, intensite: 1, port: x.port, ancre: "pieds", variante: "glisse" });
        break;
      case "dash": case "demiTour":
        out.push({ type: "poussiere", duree: 16, intensite: 0.5, port: x.port, ancre: "pieds", variante: "derriere" });
        break;
      case "saut":
        out.push({ type: "poussiere", duree: 14, intensite: 0.5, port: x.port, ancre: "pieds", variante: "deuxCotes" });
        break;
      case "doubleSaut":
        out.push({ type: "anneau", duree: 14, intensite: 0.7, port: x.port, ancre: "pieds", variante: "saut" });
        break;
      case "airdodge":
        out.push({ type: "anneau", duree: 12, intensite: 0.5, port: x.port, variante: "esquive" });
        out.push({ type: "scintille", duree: 12, intensite: 0.6, port: x.port });
        break;
      case "fastFall":
        out.push({ type: "scintille", duree: 8, intensite: 0.4, port: x.port, ancre: "pieds" });
        break;
      case "tech":
        out.push({ type: "anneau", duree: 10, intensite: 0.6, port: x.port, ancre: "pieds", variante: "parfait" });
        out.push({ type: "flash", duree: 2, intensite: 0.3, port: x.port });
        break;
      case "missedTech":
        out.push({ type: "poussiere", duree: 22, intensite: 1, port: x.port, ancre: "pieds", variante: "deuxCotes" });
        out.push({ type: "secousse", duree: 4, intensite: opts.reduit ? 0.1 : 0.3, port: x.port });
        break;
      case "rebord":
        out.push({ type: "scintille", duree: 10, intensite: 0.5, port: x.port, ancre: "mains" });
        break;
      case "lancer":
        out.push({ type: "anneau", duree: 10, intensite: 0.5, port: x.port, ancre: "mains", variante: "esquive" });
        break;
      case "rebond":
        out.push({ type: "etincelles", duree: 10, intensite: 0.4, port: x.port, angle: 90, variante: "electrique" });
        break;
      default:
        break;
    }
  }
  return out;
}

/** Vitesse d'éjection (u/frame) au-delà de laquelle un perso laisse un sillage. */
export const SEUIL_SILLAGE = 2.2;

/** Ce qu'il faut d'un perso pour ses effets continus. */
export interface PersoEffets { port: number; action: string; auSol: boolean; kbx: number; kby: number; hitlag: number; charge: number; coup: string }

/**
 * Effets continus, lus sur l'état des persos à chaque frame : sillage d'un perso éjecté (plus dense quand il part vite), grains qui
 * convergent vers un smash en charge, poussière régulière de la course.
 */
export function effetsContinus(persos: readonly PersoEffets[], frame: number, opts: { reduit: boolean }): Effet[] {
  const out: Effet[] = [];
  for (const e of persos) {
    if ((e.action === "hitstun" || e.action === "tumble") && e.hitlag === 0) {
      const v = Math.hypot(e.kbx, e.kby);
      if (v >= SEUIL_SILLAGE && (v >= 4 || frame % 2 === 0))
        out.push({ type: "sillage", duree: 16, intensite: Math.min(1, v / 6), port: e.port, angle: (Math.atan2(e.kby, e.kbx) * 180) / Math.PI });
    }
    if (e.action === "coup" && e.charge > 0 && frame % (opts.reduit ? 8 : 3) === 0)
      out.push({ type: "charge", duree: 10, intensite: Math.min(1, 0.3 + e.charge / 60), port: e.port, ancre: "mains" });
    if (e.action === "course" && e.auSol && frame % 9 === 0)
      out.push({ type: "poussiere", duree: 12, intensite: 0.25, port: e.port, ancre: "pieds", variante: "derriere" });
  }
  return out;
}
