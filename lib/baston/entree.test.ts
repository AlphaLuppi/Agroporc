import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle } from "./contrat";
import { appuye, estSmash, normaliserStick, quantifierStick, relache } from "./entree";

describe("entrées", () => {
  it("zone morte de Melee : |v| < 0,2875 → 0", () => {
    expect(normaliserStick(22)).toBe(0);
    expect(normaliserStick(23)).toBeCloseTo(23 / 80, 9);
    expect(normaliserStick(-80)).toBe(-1);
  });
  it("quantification : angle de wavedash le plus plat (18,2°) gardé à 1° près", () => {
    const [x, y] = quantifierStick(0.95, -0.3125);
    expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
    const a = (Math.atan2(-y, x) * 180) / Math.PI;
    expect(Math.abs(a - 18.2)).toBeLessThan(1);
    expect(Math.abs(x)).toBeLessThanOrEqual(80);
  });
  it("quantification : bornée au cercle unité", () => {
    const [x, y] = quantifierStick(1, 1);
    expect(Math.hypot(x, y)).toBeLessThanOrEqual(80.5);
  });
  it("smash input : zone morte → ≥ 0,8 en 2 frames au plus", () => {
    const e = (sx: number) => ({ ...entreeNulle(), sx });
    expect(estSmash([e(0), e(40), e(70)], "x")).toBe(true);
    expect(estSmash([e(0), e(30), e(50), e(70)], "x")).toBe(false);
    expect(estSmash([e(70), e(70)], "x")).toBe(false);
  });
  it("fronts des boutons", () => {
    const a = { ...entreeNulle(), b: BOUTON.A };
    expect(appuye(a, entreeNulle(), BOUTON.A)).toBe(true);
    expect(appuye(a, a, BOUTON.A)).toBe(false);
    expect(relache(entreeNulle(), a, BOUTON.A)).toBe(true);
  });
});
