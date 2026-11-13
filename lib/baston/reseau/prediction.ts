/**
 * Prédiction côté client (PUR) : le client joue le monde en avance avec ses propres entrées, répète la dernière entrée connue des autres
 * (celle de l'instantané : `entreesPrec`), et à chaque instantané du serveur repart de l'état exact reçu puis rejoue jusqu'à la frame
 * prédite (au plus un rollback par image). Modèle de Rocket Muche en ligne, adapté au moteur de la Baston (60 frames/s).
 */
import { entreeNulle, type EntreeFrame } from "../contrat";
import type { ConfigMatch } from "../config";
import { creerMonde, pasMonde, type EvenementMatch, type MondeBaston } from "../match";
import { lireMonde } from "./serialisation";
import { RESEAU_BASTON } from "./protocole";

export interface Predicteur {
  readonly monde: MondeBaston;
  /** frame du dernier instantané appliqué */
  readonly frameAutoritaire: number;
  /** rollbacks faits (diagnostic) */
  readonly rollbacks: number;
  /** Instantané reçu (octets du monde, sans l'en-tête de trame). Rend faux s'il est plus ancien que le dernier. */
  recevoirSnap(octets: Uint8Array, frame: number): boolean;
  /** Entrée locale pour une frame (la sienne, avec le délai d'entrée). */
  entreeLocale(frame: number, e: EntreeFrame): void;
  /** Rejoue depuis le dernier instantané si besoin, puis avance jusqu'à `frame` ; rend les événements des frames NOUVELLES. */
  avancerJusqua(frame: number): EvenementMatch[];
}

export function creerPredicteur(config: ConfigMatch, graine: number, port: number): Predicteur {
  const monde: MondeBaston = creerMonde(config, graine);
  const locales = new Map<number, EntreeFrame>();
  let snap: { octets: Uint8Array; frame: number } | null = null;
  let appliquee = 0, rollbacks = 0, plusLoin = 0;

  const entreeDe = (p: number, f: number, autres: readonly EntreeFrame[]): EntreeFrame => {
    if (p !== port) return autres[monde.persos.findIndex((x) => x.port === p)] ?? entreeNulle();
    const e = locales.get(f);
    if (e) return e;
    for (let k = f - 1; k >= f - RESEAU_BASTON.tampon && k >= 1; k--) { const x = locales.get(k); if (x) return x; }
    return entreeNulle();
  };
  const pas = (autres: readonly EntreeFrame[]) => pasMonde(monde, monde.persos.map((p) => entreeDe(p.port, monde.frame + 1, autres)));

  return {
    monde,
    get frameAutoritaire() { return appliquee; },
    get rollbacks() { return rollbacks; },
    recevoirSnap(octets, frame) {
      if (snap && frame <= snap.frame) return false;
      snap = { octets, frame };
      return true;
    },
    entreeLocale(frame, e) { locales.set(frame, e); for (const k of locales.keys()) if (k < frame - RESEAU_BASTON.tampon) locales.delete(k); },
    avancerJusqua(frame) {
      const ev: EvenementMatch[] = [];
      if (snap && snap.frame > appliquee) {
        const cible = monde.frame;
        Object.assign(monde, lireMonde(snap.octets, monde.config));
        appliquee = snap.frame;
        const autres = monde.entreesPrec.map((e) => ({ ...e }));
        while (monde.frame < cible) pas(autres);
        rollbacks++;
      }
      const autres = monde.entreesPrec.map((e) => ({ ...e }));
      while (monde.frame < frame) {
        const e = pas(autres);
        if (monde.frame > plusLoin) { ev.push(...e); plusLoin = monde.frame; }
      }
      return ev;
    },
  };
}
