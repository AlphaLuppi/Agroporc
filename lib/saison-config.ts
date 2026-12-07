/**
 * Config visuelle de chaque saison : particules (genre, densité, physique), couleurs adaptées au
 * thème, et symbole posé sur le logo. Module PUR (aucune dépendance au DOM), partagé par le canvas
 * de particules (app/components/SaisonAmbiance.tsx) et testé dans lib/saison-particules.test.ts.
 *
 * Pour ajouter une saison : un bloc dans CONFIG ci-dessous (en plus de la ligne du CALENDRIER de
 * lib/saisons.ts). Chaque bloc tient en un coup d'œil : particules + accessoire/symbole + couleurs.
 */
import type { SaisonId } from "./saisons";

/** Genre d'une particule : décide de la forme dessinée et de sa physique. */
export type GenreParticule = "neige" | "petales" | "poussiere" | "feuilles" | "chauves-souris";

/** Paramètres physiques des particules d'une saison. Tout est en pixels CSS et secondes. */
export interface ParamsParticules {
  genre: GenreParticule;
  /** Multiplie le nombre de particules calculé d'après la surface de l'écran (voir nombreParticules). */
  densite: number;
  /** Vitesse verticale (px/s) : > 0 tombe, < 0 monte (poussière dorée de l'été). Tirée dans [min, max]. */
  vitesseY: [number, number];
  /** Amplitude du balancement horizontal (px). */
  oscillation: number;
  /** Période du balancement (s), tirée dans [min, max]. */
  periode: [number, number];
  /** Vitesse de rotation maximale (rad/s) ; 0 = pas de rotation (neige, poussière). */
  rotation: number;
  /** Rayon / demi-taille de la particule (px), tiré dans [min, max]. */
  taille: [number, number];
  /** Un second genre minoritaire mélangé (halloween : quelques feuilles parmi les chauves-souris). */
  secondaire?: { genre: GenreParticule; part: number; taille: [number, number] };
}

/** Palette d'une saison, déclinée fond sombre / fond clair, plus un contour pour les fonds clairs. */
export interface Palette {
  /** Teintes sur fond sombre (thèmes normal, tigre). */
  sombre: string[];
  /** Teintes sur fond clair (thème terrasse). */
  clair: string[];
  /** Contour fin ajouté sur fond clair quand la particule est très pâle (flocons). null = pas de contour. */
  contourClair?: string | null;
}

export interface ConfigSaison {
  id: SaisonId;
  /** Libellé affiché (sélecteur de dev, accessibilité). */
  libelle: string;
  /** Symbole posé sur le logo (décor) : flocon, fleur, soleil, feuille, lune. */
  symbole: string;
  particules: ParamsParticules;
  palette: Palette;
}

export const CONFIG: Record<SaisonId, ConfigSaison> = {
  // ❄ Noël : neige lente, flocons blancs (contour fin sur fond clair pour rester visibles).
  noel: {
    id: "noel",
    libelle: "Noël",
    symbole: "❄",
    particules: {
      genre: "neige",
      densite: 1,
      vitesseY: [22, 55],
      oscillation: 26,
      periode: [3.2, 6],
      rotation: 0,
      taille: [1.6, 4.2],
    },
    palette: {
      sombre: ["#ffffff", "#eaf2ff", "#d8e6ff"],
      clair: ["#ffffff", "#eef4ff", "#dbe7fb"],
      contourClair: "rgba(120, 150, 190, 0.55)",
    },
  },

  // ✿ Printemps : pétales roses qui tombent en tournoyant doucement.
  printemps: {
    id: "printemps",
    libelle: "Printemps",
    symbole: "✿",
    particules: {
      genre: "petales",
      densite: 0.85,
      vitesseY: [26, 60],
      oscillation: 40,
      periode: [2.4, 4.6],
      rotation: 2.2,
      taille: [4, 9],
    },
    palette: {
      sombre: ["#ffc6de", "#ff9ec6", "#ffd9e6", "#ff86b5"],
      clair: ["#ff8fc0", "#f06aa2", "#ffb0d2", "#e85b9a"],
    },
  },

  // ☀ Été : poussière dorée qui MONTE doucement en scintillant.
  ete: {
    id: "ete",
    libelle: "Été",
    symbole: "☀",
    particules: {
      genre: "poussiere",
      densite: 1.1,
      vitesseY: [-34, -14], // négatif = monte
      oscillation: 18,
      periode: [2.8, 5.5],
      rotation: 0,
      taille: [1, 2.8],
    },
    palette: {
      sombre: ["#ffe9a8", "#ffd15c", "#fff2cf", "#ffc23d"],
      clair: ["#f3b63a", "#e79a16", "#ffcf6b", "#d98a08"],
    },
  },

  // 🍂 Automne : feuilles qui tourbillonnent (chute + forte rotation + grand balancement).
  automne: {
    id: "automne",
    libelle: "Automne",
    symbole: "🍂",
    particules: {
      genre: "feuilles",
      densite: 0.8,
      vitesseY: [30, 68],
      oscillation: 58,
      periode: [1.8, 3.6],
      rotation: 3.2,
      taille: [6, 12],
    },
    palette: {
      sombre: ["#ff9f45", "#e8622b", "#f2b134", "#c0531f", "#d98841"],
      clair: ["#d9641f", "#b84514", "#c8880f", "#9c3c12", "#b56a2a"],
    },
  },

  // 🌙 Halloween : chauves-souris qui battent des ailes + quelques feuilles qui tombent.
  halloween: {
    id: "halloween",
    libelle: "Halloween",
    symbole: "🌙",
    particules: {
      genre: "chauves-souris",
      densite: 0.55,
      vitesseY: [34, 64],
      oscillation: 70,
      periode: [1.4, 2.8],
      rotation: 0,
      taille: [9, 16],
      secondaire: { genre: "feuilles", part: 0.35, taille: [6, 11] },
    },
    palette: {
      sombre: ["#2a2036", "#1d1726", "#3a2a4a", "#231a30"],
      clair: ["#3a2d4d", "#241a33", "#4a3a5e", "#2e2440"],
    },
  },
};

/** Couleurs d'une saison selon la clarté du fond (contour géré à part pour la neige). */
export function palettePourFond(config: ConfigSaison, fondClair: boolean): string[] {
  return fondClair ? config.palette.clair : config.palette.sombre;
}
