/**
 * Format des animations de coups (PUR) : poses clés datées, familles de gestes, classement des coups et retouches par coup.
 * Positions en fractions de H (hauteur du perso, `hauteurEcb × 1,15`) dans le repère du perso (x vers l'avant, y vers le haut,
 * origine aux pieds) ; angles en radians (0 : vers l'avant, positif vers le haut).
 */
import type { P2 } from "../anim";
import type { Coup, IdPerso } from "../persos/types";

/** Instant d'une pose : frame du coup, ou repère relatif (`debut` : première frame active, `fin` : dernière, `charge` : frame tenue). */
export type Instant = number | { de: "debut" | "fin" | "total" | "charge"; d?: number };

/** Courbe du segment qui ARRIVE sur la pose. */
export type Interp = "lisse" | "lineaire" | "sortie" | "entree" | "rebond" | "palier";

export type Canal = "bassin" | "buste" | "tete" | "vrille" | "bout" | "angleArme" | "mainD" | "mainG" | "piedD" | "piedG" | "etire" | "rot" | "tour";
export const CANAUX_P2 = ["bassin", "bout", "mainD", "mainG", "piedD", "piedG"] as const;
export const CANAUX_NOMBRE = ["buste", "tete", "vrille", "angleArme", "etire", "rot", "tour"] as const;

export interface PoseCle {
  /** nom stable, cible des retouches */
  nom?: string;
  t: Instant;
  interp?: Interp;
  bassin?: P2; buste?: number; tete?: number; vrille?: number;
  /** bout qui frappe : pointe de l'arme, poing ou pied */
  bout?: P2;
  /** orientation de l'arme (défaut : direction épaule → bout) */
  angleArme?: number;
  mainD?: P2; mainG?: P2; piedD?: P2; piedG?: P2;
  etire?: number; rot?: number;
  /** tour du corps entier sur lui-même autour de la verticale (rad, cumulé : 2π = un tour) */
  tour?: number;
  /** la traînée part de cette pose et dure jusqu'à la suivante */
  trainee?: boolean;
}

export type Membre = "mainD" | "mainG" | "piedD" | "piedG";

export interface ContexteCoup {
  id: IdPerso;
  coup: Coup;
  /** identifiant du coup de base (`fsmash`, `upB`…) */
  nom: string;
  H: number;
  auSol: boolean;
  /** longueur de l'arme en fraction de H (0 sans arme) */
  arme: number;
  debut: number; fin: number; total: number;
  /** membre qui frappe */
  membre: Membre;
  /** bassin au repos (fraction de H) : au sol ou en l'air, propre au perso */
  bassin0: P2;
}

export interface Famille {
  nom: string;
  /** membre qui frappe (défaut : main droite avec une arme, sinon celui de la première hitbox) */
  membre?: (cx: ContexteCoup) => Membre;
  poses(cx: ContexteCoup, p: Record<string, number>): PoseCle[];
}

export interface Classe { famille: string; p?: Record<string, number>; membre?: Membre }

export interface Retouche {
  remplacer?: Record<string, Partial<PoseCle>>;
  ajouter?: PoseCle[];
  decaler?: Record<string, number>;
  retirer?: string[];
}
