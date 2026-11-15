import { describe, expect, it } from "vitest";
import { accrocher, fusionner, instantDe, trainee, valeurCanal } from "./evaluer";
import type { ContexteCoup, PoseCle } from "./types";
import type { Coup, Hitbox } from "../persos/types";

const hb = (o: Partial<Hitbox>): Hitbox => ({ id: 0, debut: 9, fin: 12, os: "mainD", x: 10, y: 8, rayon: 4, degats: 5, angle: 45, bkb: 10, kbg: 50, wdsk: 0, effet: "normal", ...o });
const coup = (o: Partial<Coup> = {}): Coup => ({ id: "ftilt", nom: "test", total: 30, hitboxes: [hb({})], ...o });
const cx = (c = coup()): ContexteCoup => ({ id: "elsa", coup: c, nom: c.id, H: 10, auSol: true, arme: 0, debut: 9, fin: 12, total: c.total, membre: "mainD", bassin0: { x: 0, y: 0.43 } });

describe("instants", () => {
  it("repères relatifs", () => {
    expect(instantDe({ de: "debut", d: -2 }, cx())).toBe(7);
    expect(instantDe({ de: "fin" }, cx())).toBe(12);
    expect(instantDe({ de: "total" }, cx())).toBe(30);
    expect(instantDe({ de: "charge" }, cx())).toBe(9);
    expect(instantDe({ de: "charge", d: 1 }, cx(coup({ charge: 5 })))).toBe(6);
    expect(instantDe(4, cx())).toBe(4);
  });
});

describe("valeurCanal", () => {
  const P: PoseCle[] = [{ t: 4, buste: 0, interp: "lineaire" }, { t: 8, buste: 1, interp: "lineaire" }];
  it("interpole entre deux poses", () => {
    expect(valeurCanal(P, "buste", 6, cx(), 0.2)).toBeCloseTo(0.5);
    expect(valeurCanal(P, "buste", 8, cx(), 0.2)).toBeCloseTo(1);
  });
  it("palier : tient la valeur précédente jusqu'à la pose", () => {
    const Q: PoseCle[] = [{ t: 4, buste: 0 }, { t: 8, buste: 1, interp: "palier" }];
    expect(valeurCanal(Q, "buste", 7, cx(), 0)).toBeCloseTo(0);
    expect(valeurCanal(Q, "buste", 8, cx(), 0)).toBeCloseTo(1);
  });
  it("avant la première pose : depuis le repos ; après la dernière : retour au repos au total", () => {
    expect(valeurCanal(P, "buste", 0, cx(), 0.2)).toBeCloseTo(0.2);
    expect(valeurCanal(P, "buste", 2, cx(), 0.2)).toBeGreaterThan(0);
    expect(valeurCanal(P, "buste", 2, cx(), 0.2)).toBeLessThan(0.2);
    expect(valeurCanal(P, "buste", 30, cx(), 0.2)).toBeCloseTo(0.2);
    const m = valeurCanal(P, "buste", 19, cx(), 0.2) as number;
    expect(m).toBeLessThan(1); expect(m).toBeGreaterThan(0.2);
  });
  it("canal absent : undefined ; points : interpolés par axe", () => {
    expect(valeurCanal(P, "tete", 5, cx(), 0)).toBeUndefined();
    const Q: PoseCle[] = [{ t: 0, bout: { x: 0, y: 0 } }, { t: 10, bout: { x: 1, y: 2 }, interp: "lineaire" }];
    expect(valeurCanal(Q, "bout", 5, cx(), { x: 0, y: 0 })).toEqual({ x: 0.5, y: 1 });
  });
  it("rebond : dépasse puis revient", () => {
    const Q: PoseCle[] = [{ t: 0, buste: 0 }, { t: 10, buste: 1, interp: "rebond" }];
    let max = 0;
    for (let f = 0; f <= 10; f++) max = Math.max(max, valeurCanal(Q, "buste", f, cx(), 0) as number);
    expect(max).toBeGreaterThan(1.02); expect(max).toBeLessThan(1.2);
    expect(valeurCanal(Q, "buste", 10, cx(), 0)).toBeCloseTo(1);
  });
});

describe("fusionner", () => {
  const P: PoseCle[] = [
    { nom: "arme", t: 3, bout: { x: -0.2, y: 0.8 }, buste: -0.2 },
    { nom: "frappe", t: { de: "debut" }, bout: { x: 0.8, y: 0.6 }, buste: 0.3 },
    { nom: "suite", t: { de: "fin" }, bout: { x: 0.6, y: 0.3 } },
  ];
  it("remplace un canal d'une pose nommée, décale, retire, ajoute", () => {
    const r = fusionner(P, { remplacer: { frappe: { bout: { x: 0.5, y: 0.5 } } }, decaler: { frappe: 2 }, retirer: ["suite"], ajouter: [{ nom: "x", t: 1, tete: 0.3 }] });
    expect(r.map((p) => p.nom).sort()).toEqual(["arme", "frappe", "x"]);
    const f = r.find((p) => p.nom === "frappe")!;
    expect(f.bout).toEqual({ x: 0.5, y: 0.5 });
    expect(f.buste).toBe(0.3);
    expect(instantDe(f.t, cx())).toBe(11);
    expect(fusionner(P, undefined)).toEqual(P);
  });
  it("traînée : de la pose marquée à la suivante", () => {
    const Q: PoseCle[] = [{ t: 2 }, { t: 5, trainee: true }, { t: 9 }];
    expect(trainee(Q, 4, cx())).toBe(false);
    expect(trainee(Q, 5, cx())).toBe(true);
    expect(trainee(Q, 8, cx())).toBe(true);
    expect(trainee(Q, 9, cx())).toBe(false);
  });
});

describe("accrocher", () => {
  it("ramène le bout dans la hitbox la plus proche", () => {
    const h = hb({ x: 0, y: 0, rayon: 4 });
    const a = accrocher({ x: 10, y: 0 }, [h], 0.3);
    expect(Math.hypot(a.x, a.y)).toBeCloseTo(3.7);
    expect(accrocher({ x: 1, y: 1 }, [h], 0.3)).toEqual({ x: 1, y: 1 });
    const b = accrocher({ x: 15, y: 0 }, [h, hb({ x: 20, y: 0, rayon: 2 })], 0.3);
    expect(b.x).toBeCloseTo(18.3);
    expect(accrocher({ x: 3, y: 3 }, [], 0.3)).toEqual({ x: 3, y: 3 });
  });
});
