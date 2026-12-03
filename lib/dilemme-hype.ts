/**
 * Habillage « promo de combat » du duel du jour (bannière de l'accueil et /dilemme) : surnoms de
 * combattant par restaurant, commentaire du score, compte à rebours jusqu'à minuit Paris, lignes du
 * bandeau défilant. Pur : client et serveur, testé.
 */
import type { Resume } from "./dilemme";
import { restoParNom } from "./restaurants";

/** Surnom de combattant d'un restaurant (par slug), « l'Outsider » pour un restaurant inconnu. */
const SURNOMS: Record<string, string> = {
  bistrot_trefle: "le Trèfle à quatre poings",
  pause_gourmande: "la Pause qui casse",
  truck_muche: "le Poids lourd du parking",
  basilic_ngo: "le Basilic qui pique",
  dubble: "le Double Uppercut",
  la_mijote: "la Cocotte-minute",
  vival: "le Panier piégé",
};

export function surnomResto(nom: string): string {
  const def = restoParNom(nom);
  return (def && SURNOMS[def.slug]) ?? "l'Outsider";
}

/** Commentaire du score, du point de vue de celui qui mène. */
export function commentaireScore(r: Pick<Resume, "total" | "pctA" | "pctB">): string {
  if (r.total === 0) return "Personne n'a encore frappé";
  const tete = Math.max(r.pctA, r.pctB);
  if (tete >= 80) return "C'est un massacre";
  if (tete >= 60) return "Ça cogne fort d'un côté";
  if (tete > 52) return "Combat serré";
  return "Coude-à-coude";
}

/** Secondes avant minuit à Paris (fin des votes du duel du jour), entre 1 et 86 400. */
export function secondesAvantMinuitParis(maintenant: Date): number {
  const parts = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(maintenant);
  const v = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return 86_400 - (v("hour") * 3600 + v("minute") * 60 + v("second"));
}

/** « 05:12:33 ». */
export function formatCompteARebours(secondes: number): string {
  const s = Math.max(0, Math.floor(secondes));
  const deux = (n: number) => String(n).padStart(2, "0");
  return `${deux(Math.floor(s / 3600))}:${deux(Math.floor((s % 3600) / 60))}:${deux(s % 60)}`;
}

/** Lignes du bandeau défilant, séparées par des étoiles à l'affichage. */
export function lignesBandeau(a: string, b: string): string[] {
  return [
    "Main event",
    `${a} contre ${b}`,
    "Un seul repartira avec la ceinture",
    "Les votes ferment à minuit",
    "Interdit aux estomacs sensibles",
    "Le combat le plus attendu depuis hier",
    "Aucun remboursement",
  ];
}
