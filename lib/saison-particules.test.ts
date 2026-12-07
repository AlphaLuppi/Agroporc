import { describe, expect, it } from "vitest";
import { CONFIG } from "./saison-config";
import {
  avancer,
  creerParticule,
  nombreParticules,
  RAYON_SOURIS,
  type ContexteAvance,
  type Particule,
} from "./saison-particules";

/** Générateur déterministe (congruentiel) : des particules reproductibles dans les tests. */
function alea(graine: number): () => number {
  let s = graine >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

const ctx = (over: Partial<ContexteAvance> = {}): ContexteAvance => ({
  w: 1000,
  h: 800,
  ventX: 0,
  souris: { x: 0, y: 0, actif: false },
  defilement: 0,
  alea: () => 0.5,
  ...over,
});

describe("nombreParticules", () => {
  it("borne le nombre et réduit sur mobile", () => {
    const desktop = nombreParticules(1280, 800, 1, false);
    const mobile = nombreParticules(390, 780, 1, true);
    expect(desktop).toBe(90);
    expect(mobile).toBeLessThan(desktop);
    // Jamais moins de 12, jamais plus que le plafond.
    expect(nombreParticules(100, 100, 1, true)).toBeGreaterThanOrEqual(12);
    expect(nombreParticules(6000, 4000, 3, false)).toBeLessThanOrEqual(180);
  });
});

describe("creerParticule", () => {
  it("place les particules dans l'écran au premier remplissage", () => {
    const a = alea(1);
    for (let i = 0; i < 50; i++) {
      const p = creerParticule(1000, 800, CONFIG.noel.particules, ["#fff"], a, true);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(1000);
      expect(p.y).toBeGreaterThanOrEqual(-20); // marge = r + 12, r jusqu'à ~4.2
      expect(p.y).toBeLessThanOrEqual(820);
    }
  });

  it("la poussière d'été monte (vy < 0)", () => {
    const p = creerParticule(1000, 800, CONFIG.ete.particules, ["#fff"], alea(2), true);
    expect(p.vy).toBeLessThan(0);
  });

  it("la neige tombe (vy > 0) et ne tourne pas", () => {
    const p = creerParticule(1000, 800, CONFIG.noel.particules, ["#fff"], alea(3), true);
    expect(p.vy).toBeGreaterThan(0);
    expect(p.rotV).toBe(0);
  });

  it("halloween mêle quelques feuilles aux chauves-souris", () => {
    const a = alea(7);
    const genres = new Set<string>();
    for (let i = 0; i < 200; i++) {
      genres.add(creerParticule(1000, 800, CONFIG.halloween.particules, ["#fff"], a, true).genre);
    }
    expect(genres.has("chauves-souris")).toBe(true);
    expect(genres.has("feuilles")).toBe(true);
  });
});

describe("avancer", () => {
  it("fait tomber une particule et la recycle en haut quand elle sort", () => {
    const p: Particule = {
      genre: "neige", x: 500, y: 795, vy: 1000, r: 3, rot: 0, rotV: 0,
      phase: 0, vitOsc: 0, ampOsc: 0, prof: 1, teinte: "#fff",
    };
    avancer(p, 0.1, ctx()); // descend de 100 px → bien en dessous du bord → recyclée en haut
    expect(p.y).toBeLessThan(0);
  });

  it("recycle une particule montante par le bas", () => {
    const p: Particule = {
      genre: "poussiere", x: 500, y: 5, vy: -1000, r: 2, rot: 0, rotV: 0,
      phase: 0, vitOsc: 0, ampOsc: 0, prof: 1, teinte: "#fff",
    };
    avancer(p, 0.2, ctx());
    expect(p.y).toBeGreaterThan(800);
  });

  it("le vent pousse horizontalement", () => {
    const p: Particule = {
      genre: "neige", x: 500, y: 400, vy: 0, r: 3, rot: 0, rotV: 0,
      phase: 0, vitOsc: 0, ampOsc: 0, prof: 1, teinte: "#fff",
    };
    avancer(p, 0.1, ctx({ ventX: 300 }));
    expect(p.x).toBeGreaterThan(500);
  });

  it("le curseur écarte les particules proches", () => {
    const p: Particule = {
      genre: "neige", x: 520, y: 400, vy: 0, r: 3, rot: 0, rotV: 0,
      phase: 0, vitOsc: 0, ampOsc: 0, prof: 1, teinte: "#fff",
    };
    const avant = p.x;
    avancer(p, 0.05, ctx({ souris: { x: 500, y: 400, actif: true } }));
    // Curseur à gauche de la particule (x=500 < 520) → poussée vers la droite.
    expect(p.x).toBeGreaterThan(avant);
  });

  it("un curseur lointain ne change rien à la trajectoire horizontale", () => {
    const p: Particule = {
      genre: "neige", x: 500, y: 400, vy: 0, r: 3, rot: 0, rotV: 0,
      phase: 0, vitOsc: 0, ampOsc: 0, prof: 1, teinte: "#fff",
    };
    avancer(p, 0.05, ctx({ souris: { x: 500 + RAYON_SOURIS + 50, y: 400, actif: true } }));
    expect(p.x).toBeCloseTo(500, 5);
  });
});
