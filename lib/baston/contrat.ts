/**
 * La Baston du Midi : contrat commun du moteur (types et constantes partagés par toutes les briques de `lib/baston/`).
 * Spec : docs/superpowers/specs/2026-11-13-baston-du-midi-design.md. Plan : docs/superpowers/plans/2026-11-13-baston-du-midi.md.
 *
 * Unités de Melee : positions en unités (u), vitesses en u/frame, gravités en u/frame². Une frame = 1/60 s.
 * Ce module est PUR : ni DOM, ni three, ni horloge, ni hasard global. Il tourne sous Node (serveur) et dans le navigateur.
 */

/** Frames logiques par seconde, comme Melee. */
export const FPS = 60;

/** Boutons d'une entrée (masque 16 bits). La croix sert aux provocations, comme dans P+. */
export const BOUTON = {
  A: 1, B: 2, X: 4, Y: 8, Z: 16, L: 32, R: 64, START: 128, HAUT: 256, BAS: 512, GAUCHE: 1024, DROITE: 2048,
} as const;
export type Bouton = (typeof BOUTON)[keyof typeof BOUTON];

/**
 * Entrée d'un joueur pour UNE frame, déjà quantifiée (c'est elle qui passe sur le réseau) :
 * sticks entiers −80..80 (comme la manette GameCube), gâchettes analogiques 0..140, boutons en masque.
 */
export interface EntreeFrame {
  sx: number; sy: number;
  cx: number; cy: number;
  l: number; r: number;
  b: number;
}
export const entreeNulle = (): EntreeFrame => ({ sx: 0, sy: 0, cx: 0, cy: 0, l: 0, r: 0, b: 0 });

/** Bornes des entiers d'une entrée. */
export const STICK_MAX = 80;
export const GACHETTE_MAX = 140;
/** Zone morte du stick de Melee (23/80). */
export const ZONE_MORTE = 0.2875;
/** Seuil d'un « smash » (stick écrasé) et nombre de frames pour l'atteindre depuis la zone morte. */
export const SEUIL_SMASH = 0.8;
export const FRAMES_SMASH = 2;
/** Seuil d'une gâchette analogique pour lever le shield (Melee : 43/140). */
export const SEUIL_GACHETTE = 43;

export interface Vec2 { x: number; y: number }

/** Générateur pseudo-aléatoire injecté (son état est un entier sérialisé dans le monde). */
export interface Rng {
  suivant(): number;
  readonly etat: number;
}
