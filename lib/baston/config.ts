/**
 * Réglages d'un match (spec § 2) : stage, stocks (1 à 99), durée (2 à 99 min ou sans limite), équipes, tir allié, joueurs (port,
 * perso, couleur, équipe). Défaut en 1v1 = tournoi (4 stocks, 8 minutes). Pur.
 */
import { ID_STAGES, type IdStage } from "./stages";
import { ID_PERSOS, type IdPerso } from "./persos/types";

/** `tapJump` : stick vers le haut = saut (désactivé par défaut). */
export interface JoueurMatch { port: number; perso: IdPerso; couleur: number; equipe?: number; tapJump?: boolean }

export interface ConfigMatch {
  stage: IdStage;
  stocks: number;
  /** minutes, null = sans limite */
  dureeMin: number | null;
  equipes: boolean;
  tirAllie: boolean;
  joueurs: JoueurMatch[];
}

export const JOUEURS_MAX = 6;

export function configParDefaut(n: number): ConfigMatch {
  const k = Math.max(1, Math.min(JOUEURS_MAX, n));
  return {
    stage: "toit",
    stocks: 4,
    dureeMin: 8,
    equipes: false,
    tirAllie: true,
    joueurs: Array.from({ length: k }, (_, i) => ({ port: i, perso: ID_PERSOS[i % ID_PERSOS.length], couleur: i })),
  };
}

const borne = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, Math.round(v)));

/** Ramène des réglages venus d'ailleurs (lobby, réseau) dans les bornes ; ne jette jamais. */
export function normaliserConfig(c: ConfigMatch): ConfigMatch {
  const joueurs = (c.joueurs ?? []).slice(0, JOUEURS_MAX).map((j, i) => ({
    port: Number.isInteger(j.port) ? j.port : i,
    perso: (ID_PERSOS as readonly string[]).includes(j.perso) ? j.perso : ID_PERSOS[0],
    couleur: Number.isInteger(j.couleur) ? j.couleur : i,
    ...(j.equipe !== undefined ? { equipe: borne(j.equipe, 0, JOUEURS_MAX - 1) } : {}),
    ...(j.tapJump === true ? { tapJump: true } : {}),
  }));
  return {
    stage: (ID_STAGES as readonly string[]).includes(c.stage) ? c.stage : "toit",
    stocks: borne(Number.isFinite(c.stocks) ? c.stocks : 4, 1, 99),
    dureeMin: c.dureeMin === null ? null : borne(Number.isFinite(c.dureeMin) ? c.dureeMin : 8, 2, 99),
    equipes: !!c.equipes,
    tirAllie: c.tirAllie !== false,
    joueurs,
  };
}

/** Camp d'un joueur : son équipe en équipes, son port en FFA. */
export const campDe = (c: ConfigMatch, port: number): number => {
  if (!c.equipes) return port;
  return c.joueurs.find((j) => j.port === port)?.equipe ?? port;
};
