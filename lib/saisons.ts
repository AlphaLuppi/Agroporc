/**
 * Calendrier des « saisons » festives d'Agroporc : une ambiance qui se superpose à TOUS les thèmes
 * (ce n'est pas un thème de plus, l'utilisateur ne peut pas l'enlever). La saison est choisie à
 * chaque chargement d'après la date du jour, sans mise à jour à faire.
 *
 * Module PUR (aucune dépendance au DOM) : testé dans lib/saisons.test.ts. La config visuelle de
 * chaque saison (particules, accessoire, couleurs) est dans lib/saison-config.ts.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 *  POUR AJOUTER UNE SAISON : une ligne dans CALENDRIER ci-dessous, un bloc dans
 *  CONFIG (lib/saison-config.ts), et, si besoin, un accessoire dans
 *  lib/tigre3d/accessoire-saison.ts. Rien d'autre.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type SaisonId = "noel" | "printemps" | "ete" | "automne" | "halloween";

/** Une plage de dates (premier et dernier jour INCLUS), au format "MM-JJ". */
export interface PlageSaison {
  id: SaisonId;
  debut: string;
  fin: string;
}

/**
 * LE CALENDRIER : une seule liste, facile à modifier. L'ordre compte : si deux plages se
 * chevauchent, la PREMIÈRE de la liste gagne. Une plage peut passer le 1er janvier
 * (ex. debut "12-26", fin "01-02") : la comparaison gère le passage d'année.
 */
export const CALENDRIER: readonly PlageSaison[] = [
  { id: "noel", debut: "12-01", fin: "01-10" },
  { id: "printemps", debut: "03-20", fin: "03-31" },
  { id: "ete", debut: "06-21", fin: "07-04" },
  { id: "automne", debut: "09-22", fin: "10-04" },
  { id: "halloween", debut: "10-27", fin: "10-31" },
];

/** Tous les identifiants connus (dérivés du calendrier). */
export const SAISONS: readonly SaisonId[] = CALENDRIER.map((p) => p.id);

/** "MM-JJ" → MM*100 + JJ, comparable numériquement (ex. "03-20" → 320). */
function versCle(mmjj: string): number {
  const [m, j] = mmjj.split("-").map(Number);
  return m * 100 + j;
}

/** `jour` (MM*100+JJ) est-il dans la plage [debut, fin] (bornes incluses) ? Gère le passage d'année. */
function dansPlage(jour: number, debut: number, fin: number): boolean {
  return debut <= fin
    ? jour >= debut && jour <= fin // plage normale (ex. 320..331)
    : jour >= debut || jour <= fin; // plage qui passe le 1er janvier (ex. 1226..102)
}

/** Saison active pour une date donnée, d'après le calendrier seul, ou null hors saison. */
export function saisonPourDate(d: Date): SaisonId | null {
  const jour = (d.getMonth() + 1) * 100 + d.getDate();
  for (const p of CALENDRIER) {
    if (dansPlage(jour, versCle(p.debut), versCle(p.fin))) return p.id;
  }
  return null;
}

const CONNUES = new Set<string>(SAISONS);

/**
 * Interprète le paramètre d'URL `?saison=` :
 * - un identifiant connu → force cette saison ;
 * - "aucune" → coupe la saison ;
 * - absent ou inconnu → null (on retombe sur le calendrier).
 */
export function saisonDemandee(param: string | null | undefined): SaisonId | "aucune" | null {
  if (!param) return null;
  if (param === "aucune") return "aucune";
  return CONNUES.has(param) ? (param as SaisonId) : null;
}

/**
 * Saison effective : le paramètre d'URL l'emporte sur le calendrier ("aucune" coupe tout),
 * sinon on prend celle de la date du jour. null = aucune saison (appli normale).
 */
export function saisonCourante(d: Date, param: string | null | undefined): SaisonId | null {
  const forcee = saisonDemandee(param);
  if (forcee === "aucune") return null;
  if (forcee) return forcee;
  return saisonPourDate(d);
}
