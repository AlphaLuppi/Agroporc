/**
 * Réglages du joueur de La Baston du Midi (`localStorage` `pdj-baston-reglages`) : liaisons clavier et manette, délai d'entrée en ligne
 * (0 à 4 frames, 1 par défaut, comme sur Slippi), hitboxes visibles. Pur sauf le stockage injecté ; aucune lecture ni écriture ne lève.
 */
import { normaliserLiaisons, liaisonsParDefaut, type LiaisonsBaston } from "./liaisons";

export const CLE_REGLAGES = "pdj-baston-reglages";
export const DELAI_ENTREE_MAX = 4;

export interface ReglagesBaston {
  liaisons: LiaisonsBaston;
  delaiEntree: number;
  hitboxes: boolean;
}
export interface StockageMinimal { getItem(k: string): string | null; setItem(k: string, v: string): void }

export const reglagesParDefaut = (): ReglagesBaston => ({ liaisons: liaisonsParDefaut(), delaiEntree: 1, hitboxes: false });

export function normaliserReglages(brut: unknown): ReglagesBaston {
  const src = (brut && typeof brut === "object" ? brut : {}) as Record<string, unknown>;
  const d = src.delaiEntree;
  return {
    liaisons: normaliserLiaisons(src.liaisons),
    delaiEntree: typeof d === "number" && Number.isFinite(d) ? Math.max(0, Math.min(DELAI_ENTREE_MAX, Math.round(d))) : 1,
    hitboxes: src.hitboxes === true,
  };
}

export function lireReglages(s: StockageMinimal | null): ReglagesBaston {
  try {
    const v = s?.getItem(CLE_REGLAGES);
    return v ? normaliserReglages(JSON.parse(v)) : reglagesParDefaut();
  } catch {
    return reglagesParDefaut();
  }
}

export function ecrireReglages(r: Readonly<ReglagesBaston>, s: StockageMinimal | null): void {
  try { s?.setItem(CLE_REGLAGES, JSON.stringify(r)); } catch { /* stockage indisponible */ }
}
