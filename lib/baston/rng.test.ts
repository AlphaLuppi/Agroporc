import { describe, expect, it } from "vitest";
import { creerRng, rngDepuisEtat, tirer } from "./rng";

describe("rng", () => {
  it("même graine, même suite ; dans [0, 1)", () => {
    const a = creerRng(42), b = creerRng(42);
    for (let i = 0; i < 100; i++) {
      const x = a.suivant();
      expect(x).toBe(b.suivant());
      expect(x >= 0 && x < 1).toBe(true);
    }
  });
  it("l'état se sérialise et reprend", () => {
    const a = creerRng(7);
    a.suivant();
    const b = rngDepuisEtat(a.etat);
    expect(b.suivant()).toBe(a.suivant());
  });
  it("tirer sur un état numérique pur", () => {
    const r1 = tirer(123), r2 = tirer(123);
    expect(r1).toEqual(r2);
    expect(r1.etat).not.toBe(123);
  });
  it("graine 0 ne bloque pas le générateur", () => {
    const a = creerRng(0);
    expect(a.suivant()).not.toBe(a.suivant());
  });
});
