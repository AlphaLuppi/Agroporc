/**
 * Anti-flood de La Baston du Midi en ligne (PUR, horloge passée à chaque appel) : deux seaux à jetons par connexion, les ENTRÉES du jeu
 * et les ACTIONS du salon ; l'excédent est jeté, seul un débit brut aberrant coupe la socket. Adapté de `lib/rocket/reseau/limiteur.ts`.
 */
import { RESEAU_BASTON } from "./protocole";

export interface Limiteur { entrees: number; actions: number; t: number; fenetreT: number; fenetreNb: number }
export type Decision = "ok" | "jeter" | "couper";

export const creerLimiteur = (ms: number): Limiteur => ({ entrees: RESEAU_BASTON.entreesRafale, actions: RESEAU_BASTON.actionsRafale, t: ms, fenetreT: ms, fenetreNb: 0 });

export function admettre(e: Limiteur, classe: "entrees" | "actions", ms: number): Decision {
  if (ms - e.fenetreT >= 1000) { e.fenetreT = ms; e.fenetreNb = 0; }
  if (++e.fenetreNb > RESEAU_BASTON.coupureParS) return "couper";
  const dt = Math.max(0, (ms - e.t) / 1000);
  e.t = Math.max(e.t, ms);
  e.entrees = Math.min(RESEAU_BASTON.entreesRafale, e.entrees + RESEAU_BASTON.entreesParS * dt);
  e.actions = Math.min(RESEAU_BASTON.actionsRafale, e.actions + RESEAU_BASTON.actionsParS * dt);
  const cle = classe === "entrees" ? "entrees" : "actions";
  if (e[cle] < 1) return "jeter";
  e[cle] -= 1;
  return "ok";
}
