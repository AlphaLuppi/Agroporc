/** Générateur xorshift32 déterministe (même suite sous Node et dans le navigateur : entiers 32 bits seulement). */
import type { Rng } from "./contrat";

const GRAINE_ZERO = 0x9e3779b9;

/** Un pas de xorshift32 sur un état entier : rend la valeur dans [0, 1) et l'état suivant. */
export function tirer(etat: number): { valeur: number; etat: number } {
  let x = etat | 0;
  if (x === 0) x = GRAINE_ZERO | 0;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  const suivant = x >>> 0;
  return { valeur: suivant / 4294967296, etat: suivant };
}

export function rngDepuisEtat(etat: number): Rng {
  let e = etat >>> 0;
  return {
    suivant() { const t = tirer(e); e = t.etat; return t.valeur; },
    get etat() { return e; },
  };
}

export const creerRng = (graine: number): Rng => rngDepuisEtat((graine >>> 0) || GRAINE_ZERO);
