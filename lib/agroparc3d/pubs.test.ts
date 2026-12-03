import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RESTAURANTS } from "../restaurants";
import { ANNONCES, INDEX_DUEL, PIEDS_M, placerPanneauxPub } from "./pubs";
import type { SceneData } from "./types";

const data = JSON.parse(readFileSync(join(process.cwd(), "public/agroparc/scene.json"), "utf8")) as SceneData;

describe("annonces", () => {
  it("une annonce par restaurant de la liste, plus le duel", () => {
    const restos = ANNONCES.filter((a) => a.restaurant).map((a) => a.restaurant);
    expect(restos.sort()).toEqual(RESTAURANTS.map((r) => r.nom).sort());
    expect(INDEX_DUEL).toBeGreaterThanOrEqual(0);
  });
  it("clés uniques, égales aux slugs des restaurants", () => {
    const cles = ANNONCES.map((a) => a.cle);
    expect(new Set(cles).size).toBe(cles.length);
    for (const a of ANNONCES.filter((x) => x.restaurant)) expect(RESTAURANTS.find((r) => r.nom === a.restaurant)?.slug).toBe(a.cle);
  });
});

describe("placerPanneauxPub sur le vrai scene.json", () => {
  const pl = placerPanneauxPub(data);

  it("un panneau par annonce, chacun sur le toit de son bâtiment", () => {
    expect(pl.map((p) => p.annonce)).toEqual(ANNONCES.map((_, i) => i));
    for (const p of pl) expect(p.y).toBeCloseTo(data.buildings[p.batiment].h + PIEDS_M)
  });

  it("le panneau d'un restaurant est sur le bâtiment de son POI", () => {
    for (const p of pl) {
      const a = ANNONCES[p.annonce];
      const poi = data.pois.find((x) => x.name === a.restaurant && x.type === "resto");
      if (poi) expect(p.batiment).toBe(poi.b);
    }
  });

  it("deux panneaux d'un même toit ne se chevauchent pas et restent au-dessus de l'emprise", () => {
    const parBat = new Map<number, typeof pl>();
    for (const p of pl) parBat.set(p.batiment, [...(parBat.get(p.batiment) ?? []), p]);
    for (const [b, ps] of parBat) {
      for (let i = 1; i < ps.length; i++) {
        const d = Math.hypot(ps[i].x - ps[i - 1].x, ps[i].z - ps[i - 1].z);
        expect(d).toBeGreaterThanOrEqual((ps[i].largeur + ps[i - 1].largeur) / 2);
      }
      const r = data.buildings[b].r, xs = r.map((v) => v[0]), zs = r.map((v) => v[1]);
      for (const p of ps) {
        expect(p.x).toBeGreaterThan(Math.min(...xs));
        expect(p.x).toBeLessThan(Math.max(...xs));
        expect(p.z).toBeGreaterThan(Math.min(...zs));
        expect(p.z).toBeLessThan(Math.max(...zs));
      }
    }
  });

  it("tailles raisonnables, rapport 2 pour 1", () => {
    for (const p of pl) {
      expect(p.largeur).toBeGreaterThanOrEqual(6);
      expect(p.largeur).toBeLessThanOrEqual(15);
      expect(p.largeur / p.hauteur).toBeCloseTo(2);
    }
  });

  it("déterministe", () => {
    expect(placerPanneauxPub(data)).toEqual(pl);
  });

  it("boîtes exclues et bâtiments interdits retirent leurs panneaux", () => {
    const trefle = pl.find((p) => ANNONCES[p.annonce].cle === "bistrot_trefle")!;
    const c = data.buildings[trefle.batiment].c;
    const sansBoite = placerPanneauxPub(data, { exclure: [{ x0: c[0] - 1, z0: c[1] - 1, x1: c[0] + 1, z1: c[1] + 1 }] });
    expect(sansBoite.some((p) => p.batiment === trefle.batiment)).toBe(false);
    const sansBat = placerPanneauxPub(data, { sansBatiments: [trefle.batiment] });
    expect(sansBat).toHaveLength(pl.length - 1);
  });
});
