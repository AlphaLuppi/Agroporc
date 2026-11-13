/**
 * Format des tables de persos de La Baston du Midi (plan, « Décisions communes »).
 * Chiffres repris de Project+ (P+) : attributs, frames, IASA, landing lag L-cancelé, hitboxes. Habillage au thème du site.
 * Module PUR : données seulement.
 */

export type IdPerso = "tigre" | "elsa" | "mijote" | "durif" | "trefle" | "macron";
export const ID_PERSOS: readonly IdPerso[] = ["tigre", "elsa", "mijote", "durif", "trefle", "macron"];

export type BasePerso = "Falco" | "Link" | "Ganondorf" | "Peach" | "Marth" | "Captain Falcon";

/** Coups présents chez TOUS les persos. */
export const ID_COUPS = [
  "jab1", "ftilt", "utilt", "dtilt", "dash",
  "fsmash", "usmash", "dsmash",
  "nair", "fair", "bair", "uair", "dair",
  "neutralB", "sideB", "upB", "downB",
  "neutralBAir", "sideBAir", "upBAir", "downBAir",
  "grab", "dashGrab", "pummel", "fthrow", "bthrow", "uthrow", "dthrow",
  "getupAttaque", "ledgeAttaque", "provocation",
] as const;
/** Coups qui n'existent que si la base les a (enchaînement de jab, seconde partie d'un smash). */
export const ID_COUPS_OPTIONNELS = ["jab2", "jab3", "jabRapide", "fsmash2"] as const;
export type IdCoupObligatoire = (typeof ID_COUPS)[number];
export type IdCoupOptionnel = (typeof ID_COUPS_OPTIONNELS)[number];
export type IdCoup = IdCoupObligatoire | IdCoupOptionnel;
export const AERIENS: readonly IdCoup[] = ["nair", "fair", "bair", "uair", "dair"];
export const LANCERS: readonly IdCoup[] = ["fthrow", "bthrow", "uthrow", "dthrow"];

/** Nombre marqué « estimé » : la valeur n'a pas été trouvée dans les sources ; liste dans MANQUES.md. */
export type Effet = "normal" | "feu" | "electrique" | "coupe" | "planter" | "reflecteur" | "glace" | "tenebres";
/** Partie du corps qui porte la hitbox (le rendu y guide le membre, cf. spec § 8). */
export type Os = "corps" | "tete" | "mainD" | "mainG" | "piedD" | "piedG" | "genouD" | "genouG" | "arme" | "pointeArme" | "projectile";

export interface Attributs {
  poids: number;
  gravite: number;
  chuteMax: number;
  chuteRapide: number;
  jumpSquat: number;
  vitesseSaut0Court: number;
  vitesseSaut0Long: number;
  vitesseDoubleSaut: number;
  sautsAir: number;
  /** élan horizontal au décollage : vitesse initiale, maximum, multiplicateur de l'élan au sol */
  vitesseSautH0: number;
  vitesseSautHMax: number;
  multElanSaut: number;
  multDoubleSautH: number;
  vitesseMarcheInit: number;
  accelMarche: number;
  vitesseMarcheMax: number;
  vitesseInitDash: number;
  accelCourseA: number;
  accelCourseB: number;
  vitesseCourse: number;
  /** frames du dash initial (dernière frame où tenir avant ne passe pas en course) */
  dureeDash: number;
  framesDemiTour: number;
  /** traction au sol (Ground Friction de Melee / P+) */
  friction: number;
  vitesseAirMax: number;
  mobiliteAir: number;
  mobiliteAirB: number;
  frictionAir: number;
  /** atterrissage normal (sans coup) et atterrissage à vide */
  landingLag: number;
  landingLagVide: number;
  /** 10 frames pour tout le monde dans P+ */
  wavedashLag: number;
  hauteurEcb: number;
  largeurEcb: number;
  tailleShield: number;
  /** intangibilité [début, fin] et frame actionnable */
  roulade: { intangible: [number, number]; total: number };
  esquive: { intangible: [number, number]; total: number };
  airdodge: { intangible: [number, number]; total: number };
  /** portée de la prise (sol, dash, pivot) : décalage avant et rayon */
  prise: { sol: [number, number]; dash: [number, number]; pivot: [number, number] };
  /** relevé du rebord sous 100 % : vulnérable à partir de, total ; saut du rebord : vitesses */
  rebord: { releveVulnerable: number; releveTotal: number; rouladeVulnerable: number; rouladeTotal: number; sautH: number; sautV: number };
}

export interface Hitbox {
  id: number;
  debut: number;
  fin: number;
  os: Os;
  /** position en u par rapport au pied du perso (x vers l'avant), placée à la main (spec § 4.1) */
  x: number;
  y: number;
  rayon: number;
  degats: number;
  angle: number;
  bkb: number;
  kbg: number;
  wdsk: number;
  effet: Effet;
  /** hitboxes d'un même groupe ne touchent qu'une fois la même victime (set de P+) */
  groupe?: number;
  tipper?: boolean;
  /** multiplicateur de hitlag (P+ : hitlag_mult), 1 par défaut */
  hitlag?: number;
  /** ne fait que les persos au sol / en l'air (les deux si absent) */
  cible?: "sol" | "air";
  /** la hitbox ne se heurte pas aux autres (pas de clank) */
  sansClank?: boolean;
}

export interface Coup {
  id: IdCoup;
  /** nom rigolo (spec § 4.1) */
  nom: string;
  total: number;
  iasa?: number;
  /** landing lag L-cancelé (aériens), appliqué sans input */
  landingLag?: number;
  /** landing lag sans L-cancel de P+ (référence, jamais appliqué) */
  landingLagNormal?: number;
  autoCancel?: [number, number][];
  hitboxes: Hitbox[];
  intangible?: [number, number][];
  /** frames d'une prise (grab) actives */
  prise?: [number, number];
  /** lancer : frame où la victime part ; coup de lancer (dégâts, angle…) */
  lancer?: { frame: number; degats: number; angle: number; bkb: number; kbg: number; wdsk: number; effet: Effet };
  /** smash : frame où la charge commence (on tient la frame) */
  charge?: number;
  /** frames où le coup fait apparaître un projectile ou un objet (rugissement, flèche, carotte…) */
  apparitions?: number[];
  /** comportement propre, lu par lib/baston/speciaux (tâche 8) */
  special?: string;
  /** contre (parade) : fenêtre où un coup reçu déclenche la riposte */
  contre?: { fenetre: [number, number]; riposte: Coup };
  /** coups enchaînés propres au spécial (enchaînement à 4 coups : S2Hi, S2Lw, S3Hi…) */
  suites?: Record<string, Coup>;
  /** jeux de hitboxes tirés au hasard (smash avant à trois ustensiles) ; `hitboxes` = le premier */
  variantes?: { nom: string; hitboxes: Hitbox[] }[];
  /** chiffres pas trouvés dans les sources (cf. MANQUES.md) */
  estime?: string[];
}

/** Projectile ou objet créé par un coup (articles de P+, lus sur dragdown.wiki). */
export interface Projectile {
  id: string;
  /** nom rigolo */
  nom: string;
  /** coup qui le fait apparaître */
  coup: string;
  /** hitboxes : `debut`/`fin` comptés en frames de vie du projectile, x/y relatifs à son centre */
  hitboxes: Hitbox[];
  /** vitesse de départ (u/frame) ; minimum et maximum si elle dépend de la charge */
  vitesse: number;
  vitesseMax?: number;
  /** angle de départ en degrés (0 = devant) */
  angle: number;
  gravite: number;
  /** durée de vie maximale en frames */
  duree: number;
  /** revient vers le lanceur (burger boomerang), avec ses hitboxes du retour */
  retour?: boolean;
  retourHitboxes?: Hitbox[];
  /** objet qu'on ramasse, rattrape, relance et Z-drop */
  objet?: boolean;
  /** se réfléchit ou s'annule contre un réflecteur (true par défaut) */
  reflechissable?: boolean;
  /** tirages (carottes) : poids relatifs, hitbox propre */
  tirages?: { id: string; nom: string; poids: number; hitbox: Hitbox; objet?: boolean }[];
  estime?: string[];
}

export interface Hurtbox {
  os: Os;
  /** capsule de (x1, y1) à (x2, y2), rayon */
  x1: number; y1: number; x2: number; y2: number; rayon: number;
}

export interface Lore {
  provocation: string;
  victoire: string;
  entree: string;
  /** bulles de texte courtes, par circonstance (tipper, KO, parade…) */
  bulles: Partial<Record<string, string>>;
}

export interface Perso {
  id: IdPerso;
  nom: string;
  sousTitre: string;
  base: BasePerso;
  /** source des chiffres, citée en tête de chaque table */
  source: string;
  attributs: Attributs;
  hurtboxes: Hurtbox[];
  coups: Record<IdCoupObligatoire, Coup> & Partial<Record<IdCoupOptionnel, Coup>>;
  projectiles: Projectile[];
  lore: Lore;
}
