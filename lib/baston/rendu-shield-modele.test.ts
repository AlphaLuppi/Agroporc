import { describe, expect, it } from "vitest";
import { etatBulle } from "./rendu-shield-modele";

describe("etatBulle", () => {
  it("usure de 0 (plein) à 1 (vide), bornée", () => {
    expect(etatBulle(60, 60, 0).usure).toBe(0);
    expect(etatBulle(0, 60, 0).usure).toBe(1);
    expect(etatBulle(-5, 60, 0).usure).toBe(1);
  });
  it("un bouclier usé est plus opaque au centre et vire au rouge", () => {
    const plein = etatBulle(60, 60, 0), use = etatBulle(6, 60, 0);
    expect(use.coeur).toBeGreaterThan(plein.coeur);
    expect(use.alerte).toBeGreaterThan(plein.alerte);
    expect(plein.alerte).toBe(0);
  });
  it("le cœur reste discret : le perso se voit toujours au travers", () => {
    for (const s of [0, 10, 30, 60]) for (const f of [0, 7, 33]) expect(etatBulle(s, 60, f).coeur).toBeLessThanOrEqual(0.22);
  });
});
