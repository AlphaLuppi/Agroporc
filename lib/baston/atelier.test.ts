import { describe, expect, it } from "vitest";
import { etatAtelier, framesCles, infoAtelier } from "./atelier";
import { PERSOS } from "./persos";
import { hitboxesActives } from "./attaques";
import { distancePoses } from "./anim";

describe("atelier d'animation", () => {
  it("frames clés : armement, détente, frappe, milieu, suite", () => {
    expect(framesCles(PERSOS.elsa.coups.ftilt)).toEqual([0, 8, 13, 14, 16, 20]);
    for (const c of Object.values(PERSOS.mijote.coups)) {
      if (!c) continue;
      const f = framesCles(c);
      expect(f.length).toBeLessThanOrEqual(6);
      expect([...f].sort((a, b) => a - b)).toEqual(f);
      expect(new Set(f).size).toBe(f.length);
      for (const x of f) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(c.total); }
    }
  });
  it("deux persos identiques au même coup, à la même frame", () => {
    const { monde, poses } = etatAtelier("elsa", "ftilt", 14);
    expect(monde.persos).toHaveLength(2);
    expect(distancePoses(poses.get(0)!, poses.get(1)!)).toBeLessThan(1e-9);
    expect(hitboxesActives(monde.persos[0]).length).toBeGreaterThan(0);
    expect(monde.persos.every((e) => e.dir === 1 && e.fa === 14)).toBe(true);
  });
  it("info : famille et retouche", () => {
    expect(infoAtelier("elsa", "ftilt")).toMatchObject({ famille: "estoc", debut: 14, fin: 17, total: 39 });
    expect(infoAtelier("kirk", "provocation").famille).toBeNull();
  });
});
