/**
 * Configuration des saisons festives : un bloc par saison (particules, accessoire, symbole).
 *
 * Une saison n'est pas un thème : elle s'ajoute PAR-DESSUS le thème choisi (normal, tigre,
 * terrasse), le visiteur ne peut pas l'enlever, et les couleurs des particules s'adaptent au fond
 * du thème (palette `sombre` ou `clair`, cf. `fondClair` de lib/saisons/couleurs.ts).
 *
 * Pour ajouter une saison : un bloc ici (en réutilisant les genres de particules, d'accessoires et
 * de symboles déjà dessinés) et une ligne dans le calendrier (lib/saisons/calendrier.ts).
 * Pur : aucune dépendance, utilisable côté serveur, client et dans les tests.
 */

/** Genres de particules dessinés par lib/saisons/dessins.ts et animés par lib/saisons/particules.ts. */
export type GenreParticule = "flocon" | "petale" | "poussiere" | "feuille" | "chauve-souris";
/** Accessoires : en SVG (lib/saisons/accessoires-svg.tsx) et en 3D (lib/saisons/accessoire-3d.ts). */
export type GenreAccessoire = "bonnet" | "couronne" | "paille" | "feuille" | "sorciere";
/** Symboles qui remplacent un élément décoratif (le soleil du bouton de thème). */
export type GenreSymbole = "flocon" | "marguerite" | "feuille" | "lune";

export interface MelangeParticules {
  genre: GenreParticule;
  /** Part relative dans l'essaim (les parts sont normalisées entre elles). */
  part: number;
  /** Teintes tirées au hasard, selon que le fond du thème est sombre ou clair. */
  couleurs: { sombre: readonly string[]; clair: readonly string[] };
  /** Fond clair : fin contour de cette couleur autour de chaque particule (flocons blancs sur crème). */
  contourClair?: string;
}

export interface ConfigSaison {
  /** Nom affiché (sélecteur de développement, étiquettes accessibles). */
  nom: string;
  particules: {
    /** Particules par million de pixels d'écran (CSS), avant plafonds. */
    densite: number;
    /** Plafond sur grand écran ; le mobile en garde au plus la moitié (cf. `nombreParticules`). */
    max: number;
    melange: readonly MelangeParticules[];
  };
  /** Accessoire porté par les mascottes : couleurs [principale, secondaire, détail] (rôle propre à chaque genre). */
  accessoire: { genre: GenreAccessoire; couleurs: readonly [string, string, string] };
  /** Symbole qui remplace le soleil du bouton de thème ; null = le soleil reste. */
  symbole: GenreSymbole | null;
}

export const SAISONS = {
  noel: {
    nom: "Noël",
    particules: {
      densite: 85, max: 190,
      melange: [{
        genre: "flocon", part: 1,
        couleurs: { sombre: ["#ffffff", "#eef4ff", "#dbe8ff"], clair: ["#ffffff", "#f4f8ff"] },
        contourClair: "#8ea6c4",
      }],
    },
    // Bonnet du Père Noël : rouge, bordure et pompon blancs, liseré.
    accessoire: { genre: "bonnet", couleurs: ["#d42a32", "#fbfbf6", "#a8151c"] },
    symbole: "flocon",
  },
  printemps: {
    nom: "Printemps",
    particules: {
      densite: 34, max: 80,
      melange: [{
        genre: "petale", part: 1,
        couleurs: { sombre: ["#ffc4dc", "#ffb0cf", "#ffe1ec", "#f9a3c5"], clair: ["#f48fb8", "#ec7aa8", "#f7a8c8"] },
        contourClair: "#c55a86",
      }],
    },
    // Couronne de fleurs : feuillage, pétales roses, cœurs jaunes.
    accessoire: { genre: "couronne", couleurs: ["#4f9a3a", "#f6a3c8", "#ffd23f"] },
    symbole: "marguerite",
  },
  ete: {
    nom: "Été",
    particules: {
      densite: 46, max: 110,
      melange: [{
        genre: "poussiere", part: 1,
        couleurs: { sombre: ["#ffd76a", "#ffe9a3", "#f9c440"], clair: ["#d9a020", "#e8b22e", "#c48a10"] },
        contourClair: "#7a5208",
      }],
    },
    // Chapeau de paille : paille, ruban rouge, ombre de la tresse.
    accessoire: { genre: "paille", couleurs: ["#e8c46a", "#c8372d", "#b38a3a"] },
    symbole: null,
  },
  automne: {
    nom: "Automne",
    particules: {
      densite: 22, max: 55,
      melange: [{
        genre: "feuille", part: 1,
        couleurs: { sombre: ["#e8742a", "#d4472b", "#f0a030", "#b8562a", "#c99a2e"], clair: ["#c9561a", "#b33a1f", "#d68a1a", "#94461f"] },
      }],
    },
    // Une feuille d'érable posée sur la tête : orange, nervures, tige.
    accessoire: { genre: "feuille", couleurs: ["#e0661f", "#f3a43a", "#7a3b14"] },
    symbole: "feuille",
  },
  halloween: {
    nom: "Halloween",
    particules: {
      densite: 14, max: 34,
      melange: [
        {
          genre: "chauve-souris", part: 0.55,
          couleurs: { sombre: ["#1b1024", "#24132e", "#120a18"], clair: ["#2b1d33", "#1e1426"] },
          contourClair: "#6c4c7a",
        },
        {
          genre: "feuille", part: 0.45,
          couleurs: { sombre: ["#e8742a", "#c8461c", "#8a3b16"], clair: ["#c9561a", "#94461f", "#6e2e10"] },
        },
      ],
    },
    // Chapeau de sorcière : violet nuit, ruban orange, boucle dorée.
    accessoire: { genre: "sorciere", couleurs: ["#3a2350", "#f07a1a", "#e8c547"] },
    symbole: "lune",
  },
} as const satisfies Record<string, ConfigSaison>;

export type IdSaison = keyof typeof SAISONS;
export const IDS_SAISONS = Object.keys(SAISONS) as IdSaison[];

export function configSaison(id: IdSaison): ConfigSaison {
  return SAISONS[id];
}
