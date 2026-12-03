/**
 * La Baston du Midi EN LIGNE : contrat réseau (chemin `/baston` de serveur-fps, version propre `VERSION_BASTON`, indépendante de l'arène
 * et de Rocket). Serveur autoritaire qui joue le moteur pur à 60 frames/s ; clients à prédiction et rollback (copie adaptée du modèle de
 * Rocket Muche, aucun fichier de `lib/rocket` modifié). PUR : constantes, types et petites fonctions.
 *
 * Deux familles de trames sur la même WebSocket :
 *  - TEXTE : JSON `{ t: "<type>", … }` (salon, liste, début, fin, refus, ping…).
 *  - BINAIRE : 1er octet = type (`TRAME`), 2e = numéro du match (u8). `entrees` (client → serveur) : frame de la dernière entrée (u32), nombre
 *    d'entrées (u8), puis 9 octets par entrée, de la plus ancienne à la plus récente (redondance). `snap` (serveur → client) : le monde exact.
 */
import type { ConfigMatch } from "../config";
import type { ResultatMatch } from "../match";
import type { IdPerso } from "../persos/types";
import type { IdStage } from "../stages";

export const VERSION_BASTON = 2;
export const CHEMIN_BASTON = "/baston";

export const RESEAU_BASTON = {
  /** frames logiques par seconde */
  fps: 60,
  /** un instantané toutes les 3 frames = 20 Hz */
  cadenceSnapFrames: 3,
  /** entrées répétées dans chaque trame (pertes de paquets) */
  redondance: 6,
  /** rembobinage d'une entrée tardive (frames), refusé au travers d'une perte de stock */
  rembobinageMax: 8,
  /** une entrée plus de 120 frames en avance est écartée */
  avanceMax: 120,
  /** entrées gardées par joueur (frames) */
  tampon: 256,
  /** reprise par jeton (ms) */
  repriseMs: 20_000,
  joueursMin: 2,
  joueursMax: 6,
  longueurCode: 4,
  alphabetCode: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  sallesMax: 12,
  sallesParIp: 3,
  /** salon sans activité refermé au bout de (ms) */
  salonInactifMs: 30 * 60_000,
  /** octets max d'un message texte, d'une trame binaire du client */
  tailleMaxTexte: 4096,
  tailleMaxTrame: 128,
  /** instantané : budget à 6 joueurs, 12 projectiles, 6 objets */
  tailleMaxSnap: 4096,
  /** anti-flood : entrées / s (rafale), actions / s (rafale), coupure au-delà de (messages / s) */
  entreesParS: 120, entreesRafale: 240, actionsParS: 10, actionsRafale: 30, coupureParS: 600,
  /** délai d'entrée côté client, frames (Slippi : 0 à 4) */
  delaiDefaut: 1,
} as const;

export const TRAME = { entrees: 1, snap: 2 } as const;

/** Octets par entrée dans une trame : sticks (4 × i8), gâchettes (2 × u8), boutons (u16), octet de contrôle (frame & 0xff). */
export const OCTETS_ENTREE = 9;

export type PhaseSalle = "salon" | "match" | "fin";

export interface ReglagesSalle {
  stage: IdStage | "hasard";
  stocks: number;
  dureeMin: number | null;
  equipes: boolean;
  tirAllie: boolean;
  /** visible dans la liste des salons ouverts */
  visible: boolean;
}
export const REGLAGES_SALLE_DEFAUT = (): ReglagesSalle => ({ stage: "hasard", stocks: 4, dureeMin: 8, equipes: false, tirAllie: true, visible: true });

export interface JoueurSalon { id: number; nom: string; perso: IdPerso; couleur: number; equipe: number; connecte: boolean; hote: boolean }
export interface EtatSalon { code: string; phase: PhaseSalle; joueurs: JoueurSalon[]; reglages: ReglagesSalle; votesRevanche: number[] }
export interface ResumeSalle { code: string; hote: string; joueurs: number; places: number }

// ---- messages du client (texte) ----
export type MessageClient =
  | { t: "bonjour"; v: number; nom: string; reprise?: { code: string; joueur: number; jeton: string } }
  | { t: "liste" }
  | { t: "creer"; reglages?: Partial<ReglagesSalle>; nom?: string }
  | { t: "rejoindre"; code: string; nom?: string }
  | { t: "quitter" }
  | { t: "equipe"; equipe: number }
  | { t: "perso"; perso: IdPerso }
  | { t: "couleur"; couleur: number }
  | { t: "reglages"; reglages: Partial<ReglagesSalle> }
  | { t: "lancer" }
  | { t: "revanche" }
  | { t: "emprunt" }
  | { t: "ping"; c: number };

// ---- messages du serveur (texte) ----
export type RaisonRefus = "version" | "plein" | "inconnue" | "hote" | "joueurs" | "phase" | "limite" | "invalide" | "reprise";
export type MessageServeur =
  | { t: "bienvenue"; v: number; joueur: number }
  | { t: "session"; code: string; joueur: number; jeton: string }
  | { t: "salon"; salon: EtatSalon }
  | { t: "liste"; salles: ResumeSalle[] }
  | { t: "debut"; numero: number; config: ConfigMatch; graine: number; ports: Record<number, number>; frame: number }
  | { t: "fin"; numero: number; resultat: ResultatMatch }
  | { t: "refus"; quoi: string; raison: RaisonRefus }
  | { t: "erreur"; raison: RaisonRefus }
  | { t: "pong"; c: number; frame: number }
  | { t: "ferme" };

export const normaliserCode = (code: unknown): string | null => {
  if (typeof code !== "string") return null;
  const c = code.trim().toUpperCase();
  return c.length === RESEAU_BASTON.longueurCode && [...c].every((x) => RESEAU_BASTON.alphabetCode.includes(x)) ? c : null;
};

/** Crochet de développement (hors production) `window.__bastonReseau`, posé par la vue Palantir pendant une partie en ligne (essais de bout en bout). */
export interface CrochetBastonReseau {
  stats(): { rollbacks: number; ping: number; frame: number; autoritaire: number; derniereEnvoyee: number; connexion: string };
  /** latence ajoutée par sens (ms) */
  latence(ms: number): void;
  /** coupe la socket comme une panne réseau (reprise par jeton) */
  couper(): void;
}
declare global {
  interface Window { __bastonReseau?: CrochetBastonReseau }
}
