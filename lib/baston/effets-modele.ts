/**
 * Effets visuels décidés depuis les événements du match (PUR) : flash d'impact, secousse et gel calés sur le hitlag, étincelles orientées
 * selon l'angle d'éjection, impact frames (1 à 3 images en contraste inversé) sur les gros coups, lignes de vitesse sur les coups qui
 * tuent, onde de choc, étoile et colonne de lumière au KO, éclats du shield, poussière d'atterrissage et de wavedash, bulles de texte
 * rigolotes (lore des persos). Avec prefers-reduced-motion : ni impact frames, ni lignes de vitesse, ni colonne, secousse réduite.
 * Rien ne masque une hitbox : le rendu dessine les effets derrière les persos, sauf les impact frames (une à trois images).
 */
import type { EvenementMatch } from "./match";
import { PERSOS } from "./persos";
import type { IdPerso } from "./persos/types";

export type TypeEffet = "impact" | "flash" | "secousse" | "etincelles" | "lignes" | "onde" | "etoile" | "colonne" | "eclats" | "poussiere" | "bulle" | "aura";

export interface Effet {
  type: TypeEffet;
  /** frames */
  duree: number;
  intensite: number;
  port?: number;
  /** angle d'éjection (degrés) */
  angle?: number;
  texte?: string;
}

/** Dégâts au-delà desquels un coup a ses impact frames. */
export const SEUIL_IMPACT = 14;
/** Knockback d'un coup qui tue (lignes de vitesse). */
export const SEUIL_LETAL = 140;
/** Dégâts d'une onde de choc. */
export const SEUIL_ONDE = 18;

export interface InfosEffets {
  perso?(port: number): IdPerso | undefined;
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
        const d = x.degats;
        out.push({ type: "flash", duree: 3, intensite: Math.min(1, d / 25), port: x.vic });
        out.push({ type: "secousse", duree: x.hitlag, intensite: Math.min(1, d / 30) * (opts.reduit ? 0.3 : 1), port: x.vic });
        out.push({ type: "etincelles", duree: 14, intensite: Math.min(1, d / 20), port: x.vic, angle: x.angle });
        if (d >= SEUIL_IMPACT && !opts.reduit) out.push({ type: "impact", duree: Math.max(1, Math.min(3, Math.floor(x.hitlag / 4), x.hitlag)), intensite: 1, port: x.vic });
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
        if (x.casse) out.push({ type: "eclats", duree: 40, intensite: 1, port: x.vic });
        else out.push({ type: "flash", duree: 2, intensite: Math.min(0.6, x.degats / 30), port: x.vic });
        break;
      case "ko":
        out.push({ type: "etoile", duree: 50, intensite: 1, port: x.port });
        if (!opts.reduit) out.push({ type: "colonne", duree: 45, intensite: 1, port: x.port });
        out.push(...bulle(x.port, persoDe(x.port), "ko"));
        break;
      case "atterrissage": case "wavedash": case "dash":
        out.push({ type: "poussiere", duree: 18, intensite: x.t === "wavedash" ? 1 : 0.5, port: x.port });
        break;
      default:
        break;
    }
  }
  return out;
}
