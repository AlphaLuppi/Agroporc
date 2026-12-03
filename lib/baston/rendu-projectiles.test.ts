import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { creerRenduProjectiles, genreDe } from "./rendu-projectiles";
import type { EtatProjectile } from "./projectiles";
import type { EtatObjet } from "./objets";

const proj = (o: Partial<EtatProjectile>): EtatProjectile => ({ id: 1, perso: "elsa", type: "frite", port: 0, coup: "neutralB", x: 10, y: 8, vx: 3, vy: 0, age: 4, dir: 1, mult: 1, touches: "", retour: 0, toucheProprio: false, fini: false, ...o });
const obj = (o: Partial<EtatObjet>): EtatObjet => ({ id: 9, perso: "elsa", type: "cocotte", tirage: -1, port: 0, porteur: -1, phase: "sol" as EtatObjet["phase"], x: -5, y: 0, vx: 0, vy: 0, age: 3, meche: 40, lance: false, touches: "", fini: false, ...o });

describe("projectiles et objets visibles", () => {
  it("chaque type connu a un modèle", () => {
    for (const t of ["frite", "burger", "cocotte", "rugissement", "spore", "carotte", "explosion:cocotte"]) expect(genreDe(t), t).not.toBe("inconnu");
  });
  it("un modèle par projectile et par objet, posé à sa position, retiré quand il disparaît", () => {
    const g = new THREE.Group();
    const r = creerRenduProjectiles(g);
    r.maj([proj({}), proj({ id: 2, type: "burger", x: -3 })], [obj({})], 10);
    const vus = g.children.filter((c) => c.visible);
    expect(vus).toHaveLength(3);
    const frite = g.getObjectByName("projectile-1")!;
    expect(frite.position.x).toBeCloseTo(10); expect(frite.position.y).toBeCloseTo(8);
    expect(g.getObjectByName("objet-9")!.position.x).toBeCloseTo(-5);
    r.maj([], [], 11);
    expect(g.children.filter((c) => c.visible)).toHaveLength(0);
    r.dispose();
  });
});
