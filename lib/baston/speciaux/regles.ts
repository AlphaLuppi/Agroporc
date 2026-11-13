/**
 * Règles statiques des spéciaux, lues par le cœur du moteur (attaques, mouvement, combat) sans dépendre des modules des persos.
 * Durées de sous-actions lues sur rukaidata (P+) ; vitesses et tailles non publiées (portées par les animations) marquées estimées,
 * listées dans persos/MANQUES.md. Pur, données seulement.
 */

/** Landing lag quand le perso touche le sol pendant le spécial (atterrissage spécial). Absent : atterrissage normal. */
export const ATTERRISSAGE_SPECIAL: Readonly<Record<string, number>> = {
  firebird: 21, // SpecialHiLanding
  wizardFoot: 31, // SpecialAirLwEnd (Ganondorf)
  falconKick: 26, // SpecialAirLwEnd (Captain Falcon)
  darkDive: 30, falconDive: 30, dolphinSlash: 30, tourbillon: 30, parasol: 30, phantasm: 30,
};

/**
 * Hitboxes de détection des prises spéciales : pendant [debut, fin], les hitboxes du coup ne frappent pas, elles saisissent.
 * `synth` : hitbox de détection absente des tables (dégâts nuls dans le script de rukaidata), recréée ici.
 */
export const DETECTION: Readonly<Record<string, { debut: number; fin: number; synth?: { x: number; y: number; rayon: number } }>> = {
  flameChoke: { debut: 16, fin: 31 },
  darkDive: { debut: 10, fin: 30 },
  falconDive: { debut: 13, fin: 33 },
  // SpecialSStart de Captain Falcon : CreateSpecialHitBox à 0 dégât, frames 15 à 35, taille 4, y 3 à 14, z 6
  raptorBoost: { debut: 15, fin: 35, synth: { x: 6, y: 8.7, rayon: 7.5 } },
};

/** Spéciaux réflecteurs : zone (rayon en u, estimé) centrée à mi-hauteur. */
export const REFLECTEURS: Readonly<Record<string, number>> = { shine: 10 };

/** Spéciaux neutres et bas : B-reverse et wavebounce (P+). */
export const B_REVERSE: ReadonlySet<string> = new Set(["neutralB", "neutralBAir", "downB", "downBAir"]);
/** Fenêtre du B-reverse (frames 1 à 3 du spécial, estimé d'après P+). */
export const FENETRE_B_REVERSE = 3;

/** Spéciaux chargés (B tenu) : frames de charge maximales, gain de dégâts et dégâts au shield en plus à pleine charge (estimés). */
export const CHARGE_SPECIALE: Readonly<Record<string, { max: number; degats: number; shield: number }>> = {
  shieldbreaker: { max: 60, degats: 2, shield: 50 },
};

/** Spéciaux qui continuent au sol quand le perso atterrit pendant le coup (shine, plongeon de la prise de feu). */
export const CONTINUE_AU_SOL: ReadonlySet<string> = new Set(["shine", "flameChoke"]);

/** Lévitation (base Peach) : durée maximale par saut (2,5 s, P+). */
export const FLOTTE_MAX = 150;
