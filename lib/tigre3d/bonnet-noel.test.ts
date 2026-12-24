/**
 * Bonnet de Noël : posé sur le vrai crâne du GLB (ni flottant, ni sur les yeux), et pointe souple
 * stable quelles que soient la cadence et la course.
 */
import { describe, it, expect, beforeAll } from "vitest";
import * as THREE from "three";
import { BORD, creerChaine, creerGeometrieBord, creerGeometrieCorps, creerGeometriePompon, pointTour } from "../bonnet-noel";
import { BONNET_TIGRE, hauteurCrane, matriceBonnet } from "./bonnet-noel";
import { squelette } from "./squelette";
import { maillageGLB } from "./outils-maillage";

const { epine: EPINE, tour: TOUR } = BONNET_TIGRE;

/** Repère du modèle → scène, pour un tigre adulte. */
const monde = (x = 0, lacet = 0) => new THREE.Matrix4().makeRotationY(lacet).scale(new THREE.Vector3(3.4, 3.4, 3.4)).setPosition(x, 0, 0);

describe("bonnet posé sur le crâne", () => {
  let dessus: (x: number, z: number) => number;

  beforeAll(async () => {
    const m = await maillageGLB("tete");
    const sq = squelette();
    // Maillage lié → os → modèle au repos.
    const versModele = matriceBonnet(sq).invert().multiply(new THREE.Matrix4().fromArray(m.versOs));
    const p: THREE.Vector3[] = [];
    for (let i = 0; i < m.positions.length; i += 3) p.push(new THREE.Vector3().fromArray(m.positions, i).applyMatrix4(versModele));
    const tri: THREE.Vector3[][] = [];
    for (let i = 0; i < m.indices.length; i += 3) {
      const t = [p[m.indices[i]], p[m.indices[i + 1]], p[m.indices[i + 2]]];
      if (t.every((v) => v.z > 0.12 && v.y > 0.45)) tri.push(t);
    }
    const rayon = new THREE.Ray(), touche = new THREE.Vector3();
    dessus = (x, z) => {
      rayon.set(new THREE.Vector3(x, 2, z), new THREE.Vector3(0, -1, 0));
      let y = -Infinity;
      for (const [a, b, c] of tri) if (rayon.intersectTriangle(a, b, c, false, touche)) y = Math.max(y, touche.y);
      return y;
    };
  });

  it("le bourrelet repose sur le pelage tout autour, sans flotter ni s'y noyer", () => {
    for (let k = 0; k < 48; k++) {
      const c = pointTour(BONNET_TIGRE, (k / 48) * 2 * Math.PI);
      // À hauteur des oreilles, leur base remonte dans la fourrure : le crâne y est masqué.
      if (Math.abs(c.x) > 0.062 && c.z > 0.235 && c.z < 0.335) continue;
      const peau = dessus(c.x, c.z);
      expect(Math.abs(hauteurCrane(c.x, c.z) - peau)).toBeLessThan(0.008);
      expect(c.y - BORD.hauteur).toBeLessThan(peau);
      expect(c.y + BORD.hauteur * 0.4).toBeGreaterThan(peau);
    }
  });

  it("reste au-dessus des yeux et derrière le front", () => {
    const g = creerGeometrieBord(BONNET_TIGRE);
    g.computeBoundingBox();
    const b = g.boundingBox as THREE.Box3;
    expect(b.min.y).toBeGreaterThan(0.565); // les yeux sont vers y = 0,54
    expect(b.max.z).toBeLessThan(TOUR.z + TOUR.rz + BORD.largeur + 0.02);
  });
});

describe("géométries", () => {
  it("sont finies et légères", () => {
    for (const g of [creerGeometrieBord(BONNET_TIGRE), creerGeometrieCorps(BONNET_TIGRE), creerGeometriePompon(BONNET_TIGRE)]) {
      expect(Array.from(g.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      expect(Array.from(g.getAttribute("normal").array).every(Number.isFinite)).toBe(true);
      expect(g.getAttribute("position").count).toBeLessThan(15000);
    }
  });
});

/** Part des triangles de la surface pleine (avant les mèches) tournés vers l'extérieur : à l'envers, la fourrure s'éclaire par en dessous. */
function facesDehors(g: THREE.BufferGeometry, triangles: number) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute, nor = g.getAttribute("normal") as THREE.BufferAttribute;
  const id = (g.index as THREE.BufferAttribute).array, t = new THREE.Triangle(), n = new THREE.Vector3(), m = new THREE.Vector3();
  let dehors = 0;
  for (let i = 0; i < triangles; i++) {
    t.setFromAttributeAndIndices(pos, id[3 * i], id[3 * i + 1], id[3 * i + 2]);
    if (t.getNormal(n).dot(m.fromBufferAttribute(nor, id[3 * i])) >= 0) dehors++;
  }
  return dehors / triangles;
}

describe("fourrure", () => {
  it("a ses faces tournées vers l'extérieur", () => {
    expect(facesDehors(creerGeometrieBord(BONNET_TIGRE), 72 * 12 * 2)).toBeGreaterThan(0.98);
    expect(facesDehors(creerGeometriePompon(BONNET_TIGRE), 20 * 14 * 2)).toBeGreaterThan(0.9);
  });
});

describe("pointe souple", () => {
  const bout = EPINE.length - 1;
  const repos = (m: THREE.Matrix4) => new THREE.Vector3(...EPINE[bout]).applyMatrix4(m);

  /** Court à `v` m/s pendant `duree` s ; la scène suit le tigre (origine = son abscisse). */
  function courir(v: number, duree: number, ips: number) {
    const c = creerChaine(BONNET_TIGRE);
    for (let i = 0; i <= duree * ips; i++) c.maj(monde(), i / ips, (v * i) / ips);
    return c;
  }

  it("immobile, garde sa forme de repos", () => {
    expect(courir(0, 2, 60).p[bout].distanceTo(repos(monde()))).toBeLessThan(0.02);
  });

  it("en course, part à l'opposé du mouvement, dans les deux sens", () => {
    const r = repos(monde()).x;
    expect(courir(9, 2, 60).p[bout].x).toBeLessThan(r - 0.05);
    expect(courir(-9, 2, 60).p[bout].x).toBeGreaterThan(r + 0.02); // déjà penchée de ce côté au repos
  });

  it("donne le même résultat à 30 et à 144 images par seconde", () => {
    expect(courir(9, 2, 30).p[bout].distanceTo(courir(9, 2, 144).p[bout])).toBeLessThan(0.03);
  });

  it("reste bornée, sans s'étirer, sous des secousses, un demi-tour et un déplacement d'un coup", () => {
    const c = creerChaine(BONNET_TIGRE);
    for (let i = 0; i < 600; i++) {
      const t = i / 60;
      const m = monde(0, 3 * Math.sin(t * 5));
      m.elements[13] = 0.5 * Math.sin(t * 17);
      c.maj(m, t, i > 300 ? 500 : 0, i > 400 ? t : 0);
      for (let k = 2; k <= bout; k++) {
        const l = new THREE.Vector3(...EPINE[k]).distanceTo(new THREE.Vector3(...EPINE[k - 1])) * 3.4;
        const d = c.p[k].distanceTo(c.p[k - 1]);
        expect(d).toBeGreaterThan(l * 0.5);
        expect(d).toBeLessThan(l * 1.6);
      }
    }
  });

  it("après une coupure ou une horloge remise à zéro, repart au repos", () => {
    const c = courir(9, 1, 60);
    c.maj(monde(), 0, 0);
    expect(c.p[bout].distanceTo(repos(monde()))).toBeLessThan(1e-9);
  });
});
