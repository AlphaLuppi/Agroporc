/**
 * Modèle de vue du lobby en ligne (PUR) : l'état que l'interface affiche, tiré des messages du serveur et de la connexion. Importable
 * statiquement par la vue Palantir (aucun réseau ici). Reprise : `{code, joueur, jeton}` gardé en `sessionStorage` (`CLE_REPRISE`).
 */
import type { EtatSalon, MessageServeur, ResumeSalle } from "./protocole";
import type { ResultatMatch } from "../match";
import type { ConfigMatch } from "../config";

export const CLE_REPRISE = "pdj-baston-reprise";
export const CLE_MODE = "pdj-baston-mode";

export type Connexion = "inactive" | "connexion" | "ouverte" | "fermee";
export interface DebutBaston { numero: number; config: ConfigMatch; graine: number; ports: Record<number, number>; frame: number }

export interface EtatLobbyEnLigne {
  connexion: Connexion;
  moi: number | null;
  salon: EtatSalon | null;
  liste: ResumeSalle[];
  debut: DebutBaston | null;
  fin: ResultatMatch | null;
  erreur: string | null;
  reprise: { code: string; joueur: number; jeton: string } | null;
}

export const etatLobbyInitial = (): EtatLobbyEnLigne => ({ connexion: "inactive", moi: null, salon: null, liste: [], debut: null, fin: null, erreur: null, reprise: null });

const RAISONS: Record<string, string> = {
  version: "Le site a été mis à jour : rechargez la page.",
  plein: "La partie est pleine (6 joueurs).",
  inconnue: "Aucune partie avec ce code.",
  hote: "Seul l'hôte peut faire ça.",
  joueurs: "Il faut au moins 2 joueurs pour lancer.",
  phase: "La partie a déjà commencé.",
  limite: "Trop de parties ouvertes, réessayez plus tard.",
  invalide: "Demande refusée.",
  reprise: "Impossible de reprendre la partie.",
};

export function appliquerMessage(e: EtatLobbyEnLigne, m: MessageServeur): EtatLobbyEnLigne {
  switch (m.t) {
    case "bienvenue": return { ...e, connexion: "ouverte", moi: m.joueur, erreur: null };
    case "session": return { ...e, moi: m.joueur, reprise: { code: m.code, joueur: m.joueur, jeton: m.jeton } };
    case "salon": return { ...e, salon: m.salon, debut: m.salon.phase === "salon" ? null : e.debut, fin: m.salon.phase === "salon" ? null : e.fin };
    case "liste": return { ...e, liste: m.salles };
    case "debut": return { ...e, debut: { numero: m.numero, config: m.config, graine: m.graine, ports: m.ports, frame: m.frame }, fin: null };
    case "fin": return { ...e, fin: m.resultat };
    case "refus": return { ...e, erreur: RAISONS[m.raison] ?? "Demande refusée." };
    case "erreur": return { ...e, erreur: RAISONS[m.raison] ?? "Erreur du serveur.", connexion: m.raison === "version" ? "fermee" : e.connexion };
    case "ferme": return { ...e, salon: null, debut: null, fin: null, reprise: null };
    default: return e;
  }
}

export const appliquerConnexion = (e: EtatLobbyEnLigne, c: Connexion): EtatLobbyEnLigne =>
  c === "fermee" ? { ...e, connexion: c, debut: null } : { ...e, connexion: c };

/** Mon port dans le match en cours (null si je ne joue pas). */
export const monPort = (e: EtatLobbyEnLigne): number | null => (e.debut && e.moi !== null ? e.debut.ports[e.moi] ?? null : null);
export const suisHote = (e: EtatLobbyEnLigne): boolean => !!e.salon?.joueurs.find((j) => j.id === e.moi)?.hote;

interface StockageSession { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

/** Session mémorisée pour la reprise après un rechargement : rendue seulement si elle a moins de `repriseMs` (20 s). */
export function lireReprise(s: StockageSession | null, maintenantMs: number, repriseMs = 20_000): { code: string; joueur: number; jeton: string } | null {
  try {
    const v = JSON.parse(s?.getItem(CLE_REPRISE) ?? "null") as { code?: unknown; joueur?: unknown; jeton?: unknown; vu?: unknown } | null;
    if (!v || typeof v.code !== "string" || typeof v.jeton !== "string" || !Number.isInteger(v.joueur) || typeof v.vu !== "number") return null;
    if (maintenantMs - v.vu > repriseMs || maintenantMs < v.vu) return null;
    return { code: v.code, joueur: v.joueur as number, jeton: v.jeton };
  } catch { return null; }
}
export function ecrireReprise(r: { code: string; joueur: number; jeton: string }, maintenantMs: number, s: StockageSession | null): void {
  try { s?.setItem(CLE_REPRISE, JSON.stringify({ ...r, vu: maintenantMs })); } catch { /* stockage indisponible */ }
}
export function effacerReprise(s: StockageSession | null): void {
  try { s?.removeItem(CLE_REPRISE); } catch { /* stockage indisponible */ }
}

/** Quitter le salon côté client sans attendre le serveur. */
export const quitterLocalement = (e: EtatLobbyEnLigne): EtatLobbyEnLigne => ({ ...e, salon: null, debut: null, fin: null, reprise: null, erreur: null });
