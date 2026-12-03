/** Rappel du duel du jour sur l'accueil : a-t-on déjà voté ? Pur, client et serveur. */
import type { Cote } from "./dilemme";

export type StatutVote =
  /** Rendu serveur ou avant l'hydratation : le personnage (localStorage) n'est pas encore connu. */
  | { statut: "inconnu" }
  /** Duel clos : plus de vote possible, pas de rappel. */
  | { statut: "clos" }
  /** Duel ouvert, aucun personnage choisi ou pas de vote à son nom. */
  | { statut: "a-voter" }
  | { statut: "vote"; choix: Cote };

interface DuelLu {
  ouvert: boolean;
  votes: ReadonlyArray<{ votant: string; choix: Cote }>;
}

/**
 * Statut du vote du personnage mémorisé pour ce duel. Sans personnage choisi, on n'a pas
 * voté : le rappel s'affiche (le choix du personnage se fait au moment du vote).
 */
export function statutVote(duel: DuelLu, votant: string | null, pret: boolean): StatutVote {
  if (!pret) return { statut: "inconnu" };
  if (!duel.ouvert) return { statut: "clos" };
  const vote = votant ? duel.votes.find((v) => v.votant === votant) : undefined;
  return vote ? { statut: "vote", choix: vote.choix } : { statut: "a-voter" };
}
