/**
 * État d'un perso en jeu : objet PLAT (nombres, booléens, chaînes courtes), sérialisable par schéma (tâche 13).
 * Toutes les briques du moteur (mouvement, attaques, défense, rebord, spéciaux, match) lisent et écrivent cet état. Pur.
 */
import type { Vec2 } from "./contrat";
import type { Ecb } from "./collision";
import type { IdPerso, Perso } from "./persos/types";
import { PERSOS } from "./persos";
import { FLOTTE_MAX } from "./speciaux/regles";

/** Actions du moteur (machine d'actions). Les coups ont l'action "coup" et leur identifiant dans `coup`. */
export type Action =
  | "attente" | "marche" | "dash" | "course" | "demiTour" | "freinage" | "pivot"
  | "accroupi" | "jumpSquat" | "saut" | "chute" | "chuteSpeciale" | "atterrissage" | "atterrissageSpecial"
  | "airdodge" | "wavedash" | "traverser"
  | "coup" | "rebond"
  | "shield" | "shieldStun" | "shieldOff" | "shieldCasse" | "etourdi" | "roulade" | "esquive"
  | "prise" | "tenu" | "lancer" | "lance" | "lache"
  | "hitstun" | "tumble" | "couche" | "tech" | "techRoulade" | "techMur" | "techPlafond" | "releve" | "releveRoulade" | "releveAttaque"
  | "rebord" | "rebordReleve" | "rebordRoulade" | "rebordSaut" | "rebordAttaque"
  | "contre" | "elimine" | "respawn";

export interface EtatPerso {
  port: number;
  perso: IdPerso;
  equipe: number;
  couleur: number;
  // position (pieds) et vitesses : propres au perso et de knockback, en u/frame
  x: number; y: number;
  vx: number; vy: number;
  kbx: number; kby: number;
  dir: 1 | -1;
  auSol: boolean;
  /** index du sol dans `stage.sols` (−1 en l'air) */
  sol: number;
  /** frames pendant lesquelles on passe à travers les plateformes traversables */
  traverser: number;
  action: Action;
  /** frames écoulées dans l'action : 0 pendant sa première frame (la frame N de l'action se lit `fa + 1`) */
  fa: number;
  sautsAir: number;
  fastFall: boolean;
  /** frames consécutives hors de la zone morte, par axe (détection des smash inputs) */
  sxN: number; syN: number; cxN: number; cyN: number;
  /** jump squat : le bouton de saut est toujours tenu (full hop) ; airdodge mis en tampon pendant le squat */
  sautTenu: boolean;
  /** frames de landing lag restantes (atterrissage, wavedash, atterrissage spécial) */
  lag: number;
  // combat
  pourcent: number;
  stocks: number;
  coup: string;
  /** frames de charge d'un smash (tenue) */
  charge: number;
  /** numéro d'instance du coup en cours (une touche par groupe et par victime et par instance) */
  instance: number;
  /** victimes déjà touchées par l'instance : "port:groupe;port:groupe" */
  touches: string;
  hitlag: number;
  /** la frame jouée était une frame de hitlag (le perso n'a pas avancé) */
  gele: boolean;
  hitstun: number;
  /** vitesse de knockback lancée à la fin du hitlag */
  kbAttente: number;
  angleAttente: number;
  intangible: number;
  invincible: number;
  /** file de staling, la plus récente en tête : "fsmash,jab1" */
  stale: string;
  // défense
  shield: number;
  /** frame où le shield a été levé (powershield) */
  shieldDebut: number;
  shieldStun: number;
  // prises : port tenu / port qui tient (−1 : aucun)
  tient: number;
  tenuPar: number;
  /** compteur de mash pour se libérer */
  mash: number;
  // tech
  techTampon: number;
  techVerrou: number;
  // rebord : index du rebord tenu (−1), prises depuis le dernier sol, invincibilité déjà donnée
  rebord: number;
  prisesRebord: number;
  /** frames avant de pouvoir reprendre un rebord (après un lâcher ou un saut du rebord) */
  rebordDelai: number;
  // objets : id de l'objet tenu (−1)
  objet: number;
  // dernier agresseur (KO crédité) et frame du dernier coup reçu
  dernierAgresseur: number;
  // spéciaux : état libre du spécial en cours (frames, compteur), et usage en l'air (side-B, up-B une fois)
  sp1: number; sp2: number;
  speciauxAir: number;
  /** B-reverse déjà fait pendant ce spécial */
  bRev: boolean;
  /** lévitation (Durif) : frames restantes pour ce saut, et lévitation en cours */
  flotte: number;
  enFlotte: boolean;
  /** chute spéciale ralentie (cape ouverte) : vitesse de chute maximale, 0 sinon */
  capeChute: number;
}

/** ECB d'un perso (boîte centrée, des pieds jusqu'à la hauteur). */
export const ecbDe = (p: Perso): Ecb => ({ haut: p.attributs.hauteurEcb, bas: 0, demiLargeur: p.attributs.largeurEcb / 2 });

export function creerEtatPerso(p: Perso, port: number, pos: Vec2, dir: 1 | -1, equipe = port, couleur = port): EtatPerso {
  return {
    port, perso: p.id, equipe, couleur,
    x: pos.x, y: pos.y, vx: 0, vy: 0, kbx: 0, kby: 0, dir,
    auSol: true, sol: -1, traverser: 0,
    action: "attente", fa: 0, sautsAir: p.attributs.sautsAir, fastFall: false,
    sxN: 0, syN: 0, cxN: 0, cyN: 0, sautTenu: false, lag: 0,
    pourcent: 0, stocks: 4, coup: "", charge: 0, instance: 0, touches: "",
    hitlag: 0, gele: false, hitstun: 0, kbAttente: 0, angleAttente: 0, intangible: 0, invincible: 0, stale: "",
    shield: 60, shieldDebut: 0, shieldStun: 0,
    tient: -1, tenuPar: -1, mash: 0, techTampon: 0, techVerrou: 0,
    rebord: -1, prisesRebord: 0, rebordDelai: 0, objet: -1, dernierAgresseur: -1,
    sp1: 0, sp2: 0, speciauxAir: 0, bRev: false, flotte: FLOTTE_MAX, enFlotte: false, capeChute: 0,
  };
}

export const persoDe = (e: EtatPerso): Perso => PERSOS[e.perso];

/** Change d'action : la frame en cours devient la première de la nouvelle action. */
export function changerAction(e: EtatPerso, a: Action): void {
  e.action = a;
  e.fa = 0;
}

/** Actions où le perso a la main (peut lancer un coup, sauter, se protéger). */
export const AU_SOL_ACTIONNABLE: ReadonlySet<Action> = new Set<Action>(["attente", "marche", "dash", "course", "freinage", "pivot", "accroupi"]);
export const EN_AIR_ACTIONNABLE: ReadonlySet<Action> = new Set<Action>(["saut", "chute"]);
