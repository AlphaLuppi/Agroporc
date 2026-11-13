/**
 * Choix du lobby de La Baston du Midi gardés entre deux visites (`localStorage` `pdj-baston-config`) : stage (ou hasard), stocks, durée,
 * équipes, tir allié, perso, pseudo. Pur sauf le stockage injecté ; importé statiquement par la vue Palantir (aucune dépendance au jeu).
 */
import { ID_STAGES, type IdStage } from "./stages";
import { ID_PERSOS, type IdPerso } from "./persos/types";
import type { StockageMinimal } from "./reglages";

export const CLE_CONFIG = "pdj-baston-config";
export const PSEUDO_MAX = 16;

export interface ConfigLobby {
  stage: IdStage | "hasard";
  stocks: number;
  dureeMin: number | null;
  equipes: boolean;
  tirAllie: boolean;
  perso: IdPerso;
  pseudo: string;
}

export const configLobbyParDefaut = (): ConfigLobby => ({
  stage: "hasard", stocks: 4, dureeMin: 8, equipes: false, tirAllie: true, perso: "tigre", pseudo: "",
});

const borne = (v: unknown, a: number, b: number, d: number): number =>
  typeof v === "number" && Number.isFinite(v) ? Math.max(a, Math.min(b, Math.round(v))) : d;

export function nettoyerPseudo(v: unknown): string {
  if (typeof v !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, PSEUDO_MAX);
}

export function normaliserConfigLobby(brut: unknown): ConfigLobby {
  const d = configLobbyParDefaut();
  const s = (brut && typeof brut === "object" && !Array.isArray(brut) ? brut : {}) as Record<string, unknown>;
  return {
    stage: (ID_STAGES as readonly string[]).includes(s.stage as string) ? (s.stage as IdStage) : "hasard",
    stocks: borne(s.stocks, 1, 99, d.stocks),
    dureeMin: s.dureeMin === null ? null : borne(s.dureeMin, 2, 99, 8),
    equipes: s.equipes === true,
    tirAllie: s.tirAllie !== false,
    perso: (ID_PERSOS as readonly string[]).includes(s.perso as string) ? (s.perso as IdPerso) : d.perso,
    pseudo: nettoyerPseudo(s.pseudo),
  };
}

export function lireConfigLobby(s: StockageMinimal | null): ConfigLobby {
  try {
    const v = s?.getItem(CLE_CONFIG);
    return v ? normaliserConfigLobby(JSON.parse(v)) : configLobbyParDefaut();
  } catch {
    return configLobbyParDefaut();
  }
}

export function ecrireConfigLobby(c: Readonly<ConfigLobby>, s: StockageMinimal | null): void {
  try { s?.setItem(CLE_CONFIG, JSON.stringify(c)); } catch { /* stockage indisponible */ }
}
