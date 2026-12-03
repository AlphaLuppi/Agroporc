import { describe, expect, it } from "vitest";
import {
  angleApresDI, angleSakurai, facteurStale, hitlag, hitstun, knockback, multiplicateurCharge, pousseeSdi, shieldstun, tumble, vitesseLancement,
} from "./formules";

describe("formules de Melee / P+", () => {
  it("knockback : formule à pourcentage (p = pourcentage après les dégâts)", () => {
    // ((((22/10 + 22*12/20) * 200/200 * 1.4) + 18) * 100/100) + 30 = 69,56
    expect(knockback({ p: 22, d: 12, poids: 100, kbg: 100, bkb: 30, wdsk: 0 })).toBeCloseTo(69.56, 6);
  });
  it("knockback : le WDSK ignore le pourcentage de la cible", () => {
    const a = knockback({ p: 0, d: 5, poids: 90, kbg: 100, bkb: 0, wdsk: 40 });
    const b = knockback({ p: 150, d: 5, poids: 90, kbg: 100, bkb: 0, wdsk: 40 });
    expect(a).toBe(b);
    expect(a).toBeCloseTo((((1 + (10 * 40) / 20) * 200 / 190 * 1.4) + 18), 6);
  });
  it("knockback : crouch cancel × 2/3, ratio, plafond 2500", () => {
    const base = knockback({ p: 50, d: 10, poids: 100, kbg: 100, bkb: 20, wdsk: 0 });
    expect(knockback({ p: 50, d: 10, poids: 100, kbg: 100, bkb: 20, wdsk: 0, crouchCancel: true })).toBeCloseTo(base * 2 / 3, 9);
    expect(knockback({ p: 50, d: 10, poids: 100, kbg: 100, bkb: 20, wdsk: 0, ratio: 1.5 })).toBeCloseTo(base * 1.5, 9);
    expect(knockback({ p: 999, d: 99, poids: 60, kbg: 300, bkb: 200, wdsk: 0 })).toBe(2500);
  });
  it("hitstun = ⌊KB × 0,4⌋, tumble à partir de 80", () => {
    expect(hitstun(80)).toBe(32);
    expect(hitstun(79.9)).toBe(31);
    expect(tumble(80)).toBe(true);
    expect(tumble(79.99)).toBe(false);
  });
  it("vitesse de lancement = KB × 0,03", () => {
    expect(vitesseLancement(100)).toBeCloseTo(3, 9);
  });
  it("hitlag = ⌊(d/3 + 3) × élec⌋, plafond 20", () => {
    expect(hitlag(30, true)).toBe(19);
    expect(hitlag(12, false)).toBe(7);
    expect(hitlag(60, true)).toBe(20);
  });
  it("angle Sakurai : 45 en l'air, 0 puis 44 au sol", () => {
    expect(angleSakurai(50, false)).toBe(45);
    expect(angleSakurai(31.9, true)).toBe(0);
    expect(angleSakurai(32, true)).toBe(44);
  });
  it("DI : 18° au plus, stick perpendiculaire au lancement", () => {
    // lancement à 0° (vers la droite) ; stick vers le haut = +18°
    expect(angleApresDI(0, 0, 1)).toBeCloseTo(18, 6);
    expect(angleApresDI(0, 0, -1)).toBeCloseTo(-18, 6);
    // stick parallèle : aucune déviation
    expect(angleApresDI(0, 1, 0)).toBeCloseTo(0, 6);
    // stick neutre
    expect(angleApresDI(45, 0, 0)).toBe(45);
  });
  it("SDI : 6 u par entrée, ASDI 3 u", () => {
    expect(pousseeSdi(1, 0, false)).toEqual([6, 0]);
    const [x, y] = pousseeSdi(0, -1, true);
    expect(x).toBeCloseTo(0, 9);
    expect(y).toBeCloseTo(-3, 9);
  });
  it("staling : file des 9 derniers coups, pleine du même coup → 0,55", () => {
    expect(facteurStale("fair", Array(9).fill("fair"))).toBeCloseTo(0.55, 9);
    expect(facteurStale("fair", [])).toBe(1);
    expect(facteurStale("fair", ["fair", "nair"])).toBeCloseTo(0.91, 9);
    expect(facteurStale("fair", ["nair", "fair"])).toBeCloseTo(0.92, 9);
  });
  it("charge des smashes : × 1,3667 à 60 frames", () => {
    expect(multiplicateurCharge(0)).toBe(1);
    expect(multiplicateurCharge(60)).toBeCloseTo(1.3667, 4);
    expect(multiplicateurCharge(90)).toBeCloseTo(1.3667, 4);
  });
  it("shieldstun de Melee", () => {
    expect(shieldstun(10, 1)).toBe(Math.floor((10 + 4.45) / 2.235));
  });
});
