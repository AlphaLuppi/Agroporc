import { describe, expect, it } from "vitest";
import { STADE } from "./contrat";
import { placementsStade } from "./pubs-stade";

describe("placementsStade", () => {
  const pl = placementsStade();
  it("quatre panneaux, deux par mur latéral, annonces connues", () => {
    expect(pl).toHaveLength(4);
    expect(pl.every((p) => p.annonce >= 0)).toBe(true);
    expect(pl.filter((p) => p.x > 0)).toHaveLength(2);
  });
  it("sur la partie droite du mur : entre les raccords du sol et du plafond, avant les pans coupés", () => {
    for (const p of pl) {
      expect(Math.abs(p.x)).toBeLessThan(STADE.demiLargeur);
      expect(Math.abs(p.x)).toBeGreaterThan(STADE.demiLargeur - 0.2);
      expect(p.y).toBeGreaterThan(STADE.rayonSol);
      expect(p.y + p.hauteur).toBeLessThan(STADE.hauteur - STADE.rayonPlafond);
      expect(Math.abs(p.z) + p.largeur / 2).toBeLessThan(STADE.demiLongueur - STADE.panCoupe);
    }
  });
  it("tournés vers le terrain", () => {
    for (const p of pl) {
      // normale d'un panneau tourné de `angle` autour de y : (sin a, 0, cos a)
      expect(Math.sign(Math.sin(p.angle))).toBe(-Math.sign(p.x));
    }
  });
});
