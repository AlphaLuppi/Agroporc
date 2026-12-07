import { describe, expect, it } from "vitest";
import { IDS_SAISONS, SAISONS, type MelangeParticules } from "./config";
import {
  aleaGraine, avancer, creerEssaim, estMobile, majVent, nombreParticules, RAYON_CURSEUR, redimensionner, VENT,
  type Entrees,
} from "./particules";
import { fondClair, lireCouleur, peindre } from "./couleurs";

const calme = (): Entrees => ({ vent: 0, curseur: null, defilement: 0 });

describe("nombre de particules", () => {
  it("suit la taille de l'écran, plafonné, moins nombreux sur mobile", () => {
    for (const id of IDS_SAISONS) {
      const cfg = SAISONS[id].particules;
      const bureau = nombreParticules(1920, 1080, cfg, false);
      const mobile = nombreParticules(390, 844, cfg, true);
      expect(bureau).toBeLessThanOrEqual(cfg.max);
      expect(mobile).toBeLessThanOrEqual(Math.ceil(cfg.max / 2));
      expect(mobile).toBeLessThan(bureau);
      expect(mobile).toBeGreaterThanOrEqual(4);
      expect(nombreParticules(3840, 2160, cfg, false)).toBe(cfg.max);
    }
  });
  it("mobile = écran étroit ou tactile", () => {
    expect(estMobile(390, false)).toBe(true);
    expect(estMobile(1280, true)).toBe(true);
    expect(estMobile(1280, false)).toBe(false);
  });
});

describe("essaim", () => {
  it("ne contient que les genres de la saison, dans l'écran au départ", () => {
    for (const id of IDS_SAISONS) {
      const cfg = SAISONS[id].particules;
      const e = creerEssaim(cfg, 800, 600, 60, aleaGraine(1));
      const genres = new Set(cfg.melange.map((m) => m.genre));
      for (const p of e.particules) {
        expect(genres.has(p.genre)).toBe(true);
        expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(800);
        expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(600);
      }
    }
  });

  it("est déterministe avec un générateur semé", () => {
    const cfg = SAISONS.noel.particules;
    const a = creerEssaim(cfg, 800, 600, 30, aleaGraine(7));
    const b = creerEssaim(cfg, 800, 600, 30, aleaGraine(7));
    const ra = aleaGraine(9), rb = aleaGraine(9);
    for (let k = 0; k < 200; k++) { avancer(a, 1 / 60, calme(), ra); avancer(b, 1 / 60, calme(), rb); }
    expect(a.particules).toEqual(b.particules);
  });

  it("la neige tombe, la poussière dorée monte, et rien ne se perd au fil du temps", () => {
    for (const [id, sens] of [["noel", 1], ["ete", -1]] as const) {
      const e = creerEssaim(SAISONS[id].particules, 800, 600, 40, aleaGraine(3));
      const alea = aleaGraine(4);
      const y0 = e.particules.map((p) => p.y);
      avancer(e, 0.1, calme(), alea);
      const moyen = e.particules.reduce((s, p, i) => s + (p.y - y0[i]), 0) / 40;
      expect(Math.sign(moyen)).toBe(sens);
      for (let k = 0; k < 60 * 120; k++) avancer(e, 1 / 60, calme(), alea);
      expect(e.particules).toHaveLength(40);
      for (const p of e.particules) {
        expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        expect(p.y).toBeGreaterThan(-400); expect(p.y).toBeLessThan(1000);
        expect(p.x).toBeGreaterThan(-200); expect(p.x).toBeLessThan(1000);
      }
    }
  });

  it("les chauves-souris traversent et reviennent par un côté", () => {
    const cfg = { ...SAISONS.halloween.particules, melange: [SAISONS.halloween.particules.melange[0]] };
    const e = creerEssaim(cfg, 800, 600, 10, aleaGraine(5));
    const alea = aleaGraine(6);
    for (let k = 0; k < 60 * 60; k++) avancer(e, 1 / 60, calme(), alea);
    for (const p of e.particules) {
      expect(p.genre).toBe("chauve-souris");
      expect(p.x).toBeGreaterThan(-300); expect(p.x).toBeLessThan(1100);
    }
  });

  it("s'écarte du curseur", () => {
    const e = creerEssaim(SAISONS.noel.particules, 800, 600, 1, aleaGraine(2));
    const p = e.particules[0];
    const curseur = { x: p.x - 30, y: p.y };
    const sans = structuredClone(e);
    avancer(e, 1 / 60, { vent: 0, curseur, defilement: 0 }, aleaGraine(1));
    avancer(sans, 1 / 60, calme(), aleaGraine(1));
    expect(e.particules[0].x).toBeGreaterThan(sans.particules[0].x);
    // Hors du rayon : aucun effet.
    const loin = structuredClone(sans);
    avancer(loin, 1 / 60, { vent: 0, curseur: { x: loin.particules[0].x + RAYON_CURSEUR * 2, y: 0 }, defilement: 0 }, aleaGraine(1));
    avancer(sans, 1 / 60, calme(), aleaGraine(1));
    expect(loin.particules[0].x).toBeCloseTo(sans.particules[0].x, 6);
  });

  it("suit le défilement et le vent", () => {
    const base = creerEssaim(SAISONS.automne.particules, 800, 600, 1, aleaGraine(8));
    const defile = structuredClone(base), vent = structuredClone(base);
    avancer(base, 1 / 60, calme(), aleaGraine(1));
    avancer(defile, 1 / 60, { vent: 0, curseur: null, defilement: 50 }, aleaGraine(1));
    avancer(vent, 1 / 60, { vent: 120, curseur: null, defilement: 0 }, aleaGraine(1));
    expect(defile.particules[0].y).toBeLessThan(base.particules[0].y);
    expect(vent.particules[0].x).toBeGreaterThan(base.particules[0].x);
  });

  it("se redimensionne sans tout recréer", () => {
    const cfg = SAISONS.printemps.particules;
    const e = creerEssaim(cfg, 800, 600, 30, aleaGraine(1));
    redimensionner(e, cfg, 400, 300, 10, aleaGraine(2));
    expect(e.particules).toHaveLength(10);
    redimensionner(e, cfg, 1600, 900, 50, aleaGraine(3));
    expect(e.particules).toHaveLength(50);
    expect(e.largeur).toBe(1600);
  });
});

describe("vent de la souris", () => {
  it("monte avec le geste, borné, puis retombe", () => {
    let v = 0;
    for (let k = 0; k < 30; k++) v = majVent(v, 200, 1 / 60);
    expect(v).toBeGreaterThan(50);
    expect(v).toBeLessThanOrEqual(VENT.max);
    const fort = v;
    for (let k = 0; k < 180; k++) v = majVent(v, 0, 1 / 60);
    expect(Math.abs(v)).toBeLessThan(fort * 0.2);
    expect(majVent(10, 0, 0)).toBe(10);
  });
});

describe("couleurs selon le thème", () => {
  it("lit les fonds des thèmes", () => {
    expect(lireCouleur("#fff")).toEqual([255, 255, 255]);
    expect(lireCouleur(" #0b0f1a ")).toEqual([11, 15, 26]);
    expect(lireCouleur("rgb(250, 245, 235)")).toEqual([250, 245, 235]);
    expect(lireCouleur("n'importe quoi")).toBeNull();
    expect(fondClair("#f6efe2")).toBe(true);
    expect(fondClair("#0b0f1a")).toBe(false);
    expect(fondClair("")).toBe(false);
  });
  it("contour fin sur fond clair seulement, pour chaque mélange qui en a un", () => {
    for (const id of IDS_SAISONS) {
      for (const m of SAISONS[id].particules.melange as readonly MelangeParticules[]) {
        expect(peindre(m, 0.5, false).contour).toBeNull();
        expect(peindre(m, 0.5, true).contour).toBe(m.contourClair ?? null);
        expect(m.couleurs.clair).toContain(peindre(m, 0.99, true).couleur);
      }
    }
    expect(SAISONS.noel.particules.melange[0].contourClair).toBeTruthy();
  });
});
