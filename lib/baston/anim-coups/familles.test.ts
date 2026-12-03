import { describe, expect, it } from "vitest";
import { FAMILLES } from "./familles";
import { instantDe, valeurCanal } from "./evaluer";
import type { ContexteCoup } from "./types";
import type { Coup, Hitbox } from "../persos/types";

const H = 10;
const hb = (o: Partial<Hitbox> = {}): Hitbox => ({ id: 0, debut: 8, fin: 11, os: "mainD", x: 8, y: 8, rayon: 3, degats: 5, angle: 45, bkb: 10, kbg: 50, wdsk: 0, effet: "normal", ...o });
const cx = (h: Hitbox[] = [hb()], auSol = true): ContexteCoup => {
  const c: Coup = { id: "ftilt", nom: "t", total: 30, hitboxes: h };
  return { id: "elsa", coup: c, nom: "ftilt", H, auSol, arme: 0.3, debut: Math.min(...h.map((x) => x.debut)), fin: Math.max(...h.map((x) => x.fin)), total: 30, membre: "mainD", bassin0: { x: 0, y: 0.43 } };
};

describe("familles de gestes", () => {
  it("le registre a les seize familles", () => {
    expect(Object.keys(FAMILLES).sort()).toEqual(["balayageBas", "devantDerriere", "estoc", "fouette", "garde", "parDessus", "pique", "piedArriere", "piedSorti", "pietinement", "prise", "serie", "taille", "tir", "toupie", "uppercut"].sort());
  });

  it("chaque famille : instants dans le coup, une pose sur le bout à la première frame active", () => {
    for (const [nom, f] of Object.entries(FAMILLES)) {
      const c = cx();
      const poses = f.poses(c, {});
      expect(poses.length, nom).toBeGreaterThan(1);
      for (const p of poses) { const t = instantDe(p.t, c); expect(t, nom).toBeGreaterThanOrEqual(0); expect(t, nom).toBeLessThanOrEqual(30); }
      if (nom === "tir" || nom === "prise" || nom === "garde") continue;
      expect(poses.some((p) => instantDe(p.t, c) === 8 && p.bout), nom).toBe(true);
    }
  });

  const bout = (famille: string, f: number, c = cx()) => valeurCanal(FAMILLES[famille].poses(c, {}), "bout", f, c, { x: 0.2, y: 0.5 })!;
  const canal = (famille: string, k: "bassin", f: number, c = cx()) => valeurCanal(FAMILLES[famille].poses(c, {}), k, f, c, { x: 0, y: 0.43 }) ?? { x: 0, y: 0.43 };

  it("taille : armée derrière l'épaule", () => expect(bout("taille", 5).x).toBeLessThan(0.1));
  it("par-dessus : armée au-dessus de la tête", () => expect(bout("parDessus", 6).y).toBeGreaterThan(1));
  it("uppercut : le bout monte jusqu'à la fin", () => expect(bout("uppercut", 11).y).toBeGreaterThan(bout("uppercut", 6).y));
  it("balayage bas : le bassin descend", () => expect(canal("balayageBas", "bassin", 8).y).toBeLessThanOrEqual(0.3));
  it("piqué : le bout sous le bassin", () => {
    const c = cx([hb({ x: 0, y: 0 })], false);
    expect(bout("pique", 8, c).y).toBeLessThan(canal("pique", "bassin", 8, c).y);
  });
});
