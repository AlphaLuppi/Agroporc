/**
 * Bonnet de Noël du tigre (saison « noel », lib/tigre3d/accessoire-saison.ts), construit dans le
 * code : un bord en fourrure ajusté au crâne ENTRE les oreilles, un corps en feutrine rouge dont la
 * pointe retombe sur le côté, et un pompon.
 *
 * Tout est décrit dans le repère du MODÈLE au repos (m, museau vers +Z, haut +Y) et rattaché à l'os
 * `tete` par une matrice locale constante (`matriceBonnet`) : le bonnet est solidaire du crâne, il
 * ne glisse ni sur les yeux ni en arrière quand le tigre baisse ou lève la tête.
 *
 * La pointe est souple : une chaîne de points (`EPINE`) tirés vers leur place de repos par des
 * ressorts de plus en plus mous, soumis à l'inertie, au vent de la course et à la pesanteur. Le
 * corps du bonnet est retendu sur cette chaîne à chaque image (≈ 1 000 sommets par tigre).
 *
 * Aucun DOM ni WebGL ici : testé sur le vrai maillage du crâne (bonnet-noel.test.ts).
 */
import * as THREE from "three";
import type { Tigre } from "./modele";
import { squelette, type Squelette } from "./squelette";
import { bruit, lisse } from "./ressorts";

/** Tour de tête (ellipse vue de dessus, m) : devant les oreilles et contre leur bord intérieur. */
export const TOUR = { z: 0.288, rx: 0.088, rz: 0.1 } as const;
/** Demi-largeur et demi-hauteur du bourrelet de fourrure. */
export const BORD = { largeur: 0.021, hauteur: 0.025 } as const;

/**
 * Hauteur du dessus du crâne (sans les oreilles), ajustée sur le maillage du GLB au repos : valable
 * sous le bonnet et juste autour (le test mesure l'écart).
 */
export function hauteurCrane(x: number, z: number): number {
  const d = (z - 0.29) * 10, x2 = x * x * 100;
  return 0.6687 + d * (0.0074 + d * (-0.0362 + d * (-0.0099 - 0.0053 * d)))
    + x2 * (-0.0186 - 0.0042 * d - 0.0424 * d * d - 0.0132 * x2);
}

/** Centre du bourrelet de fourrure à l'angle `a` (0 = gauche du tigre, π/2 = museau). */
export function pointTour(a: number, sortie = new THREE.Vector3()): THREE.Vector3 {
  const x = TOUR.rx * Math.cos(a), z = TOUR.z + TOUR.rz * Math.sin(a);
  return sortie.set(x, hauteurCrane(x, z) + BORD.hauteur * 0.45, z);
}

/** Place de repos de la chaîne : monte du crâne, bascule en arrière et retombe à gauche du tigre. */
export const EPINE: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0.642, 0.286], [0, 0.7, 0.277], [0.008, 0.754, 0.256], [0.031, 0.793, 0.224],
  [0.069, 0.804, 0.189], [0.107, 0.784, 0.164], [0.13, 0.742, 0.152],
];
/** Points tenus par le crâne (jamais simulés). */
const FIXES = 2;
const RAYON_POMPON = 0.036;
/** Centre et rayon (m) d'une boule logée dans le crâne : la pointe et le pompon n'y entrent pas. */
const CRANE = { c: new THREE.Vector3(0, 0.53, 0.27), r: 0.135 };

/** Pulsation (rad/s) des ressorts, du premier point libre au dernier, et amortissement réduit. */
const OMEGA_BASE = 30, OMEGA_BOUT = 9, AMORTI = 0.32;
/** Pesanteur (m/s² à l'échelle de la scène), un peu forcée : la pointe est légère mais doit se lire. */
const PESANTEUR = 22;
/** Freinage de l'air (1/s) et accélération maximale du vent (m/s²). */
const AIR = 1.7, VENT_MAX = 24;
const PAS = 1 / 120;
/** Au-delà (m/s), le tigre a été déplacé d'un coup (lasso) : la pointe suit sans être secouée. */
const VITESSE_MAX = 45;

/** Matrice locale (repère de l'os `tete`) d'un objet décrit dans le repère du modèle au repos. */
export function matriceBonnet(sq: Squelette): THREE.Matrix4 {
  const k = sq.i.tete, s = sq.racine.s;
  return new THREE.Matrix4().compose(sq.pModele[k], sq.qModele[k], new THREE.Vector3(s, s, s)).invert();
}

/** Chaîne souple de la pointe, en mètres de scène. */
export interface ChaineBonnet {
  p: THREE.Vector3[];
  v: THREE.Vector3[];
  /**
   * Avance la chaîne. `monde` : repère du modèle au repos → scène ; `origine` : abscisse absolue de
   * l'origine de la scène (m, la scène suit le tigre) ; `angle` : rotation du canvas (lasso).
   */
  maj(monde: THREE.Matrix4, temps: number, origine?: number, angle?: number): void;
}

export function creerChaine(): ChaineBonnet {
  const n = EPINE.length;
  const vecteurs = () => EPINE.map(() => new THREE.Vector3());
  const p = vecteurs(), v = vecteurs(), cible = vecteurs(), prec = vecteurs(), but = vecteurs(), vBut = vecteurs();
  const longueurs = EPINE.map((e, i) => (i ? new THREE.Vector3(...e).distanceTo(new THREE.Vector3(...EPINE[i - 1])) : 0));
  const a = new THREE.Vector3(), d = new THREE.Vector3(), centre = new THREE.Vector3(), g = new THREE.Vector3();
  let temps: number | null = null, origine = 0;

  return {
    p, v,
    maj(monde, t, org = 0, angle = 0) {
      const echelle = monde.getMaxScaleOnAxis();
      EPINE.forEach((e, i) => cible[i].set(...e).applyMatrix4(monde));
      const dt = temps == null ? -1 : t - temps;
      temps = t;
      const glisse = org - origine;
      origine = org;
      if (dt < 0 || dt > 0.3) {
        // Premier passage, ou reprise après une coupure : au repos.
        cible.forEach((c, i) => { p[i].copy(c); prec[i].copy(c); v[i].set(0, 0, 0); });
        return;
      }
      if (dt === 0) {
        for (let i = 0; i < FIXES; i++) p[i].copy(cible[i]);
        return;
      }
      // La scène a avancé de `glisse` avec le tigre : ce qui est immobile dans l'air y recule d'autant.
      for (let i = 0; i < n; i++) { p[i].x -= glisse; prec[i].x -= glisse; }
      if (d.subVectors(cible[0], prec[0]).length() / dt > VITESSE_MAX) {
        for (let i = 0; i < n; i++) { p[i].add(d); prec[i].add(d); }
      }
      // Pesanteur : la forme de repos tient déjà compte d'une tête droite, seul l'écart agit.
      g.set(0, 1, 0).transformDirection(monde);
      g.set(g.x + Math.sin(angle), g.y - Math.cos(angle), g.z).multiplyScalar(PESANTEUR);
      centre.copy(CRANE.c).applyMatrix4(monde);

      const pas = Math.max(1, Math.ceil(dt / PAS - 1e-6)), h = dt / pas;
      for (let i = 0; i < n; i++) vBut[i].subVectors(cible[i], prec[i]).divideScalar(dt);
      for (let k = 1; k <= pas; k++) {
        for (let i = 0; i < n; i++) but[i].lerpVectors(prec[i], cible[i], k / pas);
        for (let i = 0; i < FIXES; i++) { p[i].copy(but[i]); v[i].copy(vBut[i]); }
        for (let i = FIXES; i < n; i++) {
          const u = (i - FIXES) / (n - 1 - FIXES);
          const w = OMEGA_BASE + (OMEGA_BOUT - OMEGA_BASE) * Math.sqrt(u);
          a.copy(v[i]).multiplyScalar(-AIR).clampLength(0, VENT_MAX).add(g);
          a.addScaledVector(d.subVectors(but[i], p[i]), w * w);
          a.addScaledVector(d.subVectors(vBut[i], v[i]), 2 * AMORTI * w);
          v[i].addScaledVector(a, h);
          but[i].copy(p[i]); // position avant le pas : la vitesse finale en est déduite
          p[i].addScaledVector(v[i], h);
        }
        // Tissu presque inextensible, puis hors du crâne ; la vitesse suit la position corrigée.
        for (let i = FIXES; i < n; i++) {
          d.subVectors(p[i], p[i - 1]).setLength(longueurs[i] * echelle);
          p[i].addVectors(p[i - 1], d);
          const r = (CRANE.r + (i === n - 1 ? RAYON_POMPON : 0.02)) * echelle;
          d.subVectors(p[i], centre);
          if (d.length() < r) p[i].copy(centre).add(d.setLength(r));
          v[i].subVectors(p[i], but[i]).divideScalar(h);
        }
      }
      cible.forEach((c, i) => prec[i].copy(c));
    },
  };
}

/** Anneaux et côtés du corps. */
const ANNEAUX = 30, COTES = 36;

/**
 * Corps du bonnet tendu sur la chaîne `points` (repère du modèle au repos) : écrit les positions
 * dans `geo`, puis ses normales. Plis au creux de la courbure et godets, plus marqués vers la pointe.
 */
export function tendreCorps(geo: THREE.BufferGeometry, points: readonly THREE.Vector3[]): void {
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const courbe = new THREE.CatmullRomCurve3(points as THREE.Vector3[]);
  const c = new THREE.Vector3(), t = new THREE.Vector3(), n = new THREE.Vector3(1, 0, 0), b = new THREE.Vector3();
  const suivant = new THREE.Vector3(), creux = new THREE.Vector3(), q = new THREE.Vector3();
  for (let j = 0; j <= ANNEAUX; j++) {
    const u = j / ANNEAUX;
    courbe.getPoint(u, c);
    courbe.getTangent(u, t);
    n.addScaledVector(t, -n.dot(t)).normalize();
    b.crossVectors(n, t);
    // Côté intérieur du virage : le tissu s'y tasse.
    courbe.getTangent(Math.min(1, u + 0.06), suivant);
    creux.subVectors(suivant, t);
    const virage = Math.min(1, creux.length() * 3.2);
    if (virage > 1e-4) creux.normalize();
    // La base suit le tour de tête, le reste devient rond.
    const rond = lisse(u / 0.45);
    const taille = 0.155 + 0.845 * Math.pow(1 - u, 0.92) + 0.07 * Math.sin(Math.PI * Math.min(1, u * 1.7));
    const rx = (TOUR.rx + (0.092 - TOUR.rx) * rond) * taille, rz = (TOUR.rz + (0.092 - TOUR.rz) * rond) * taille;
    const plis = lisse(u / 0.2) * (1 - 0.6 * u);
    for (let i = 0; i < COTES; i++) {
      const a = (i / COTES) * 2 * Math.PI;
      q.set(0, 0, 0).addScaledVector(n, Math.cos(a) * rx).addScaledVector(b, Math.sin(a) * rz);
      const dedans = Math.max(0, q.dot(creux) / Math.max(rx, rz)) * virage;
      const k = 1 + plis * (relief(u, a) + 0.17 * dedans * Math.sin(u * 62 + Math.sin(a * 2) * 0.8) - 0.12 * dedans);
      q.multiplyScalar(k).add(c);
      // Tout en bas, le tissu rentre dans la fourrure en suivant le crâne.
      if (j < 3) q.y += (pointTour(a, t).y - EPINE[0][1]) * (1 - j / 3);
      pos.setXYZ(j * COTES + i, q.x, q.y, q.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
}

/** Godets du tissu, figés (part du rayon). */
function relief(u: number, a: number): number {
  return 0.05 * Math.sin(3 * a + 7 * u) + 0.035 * Math.sin(5 * a - 11 * u + 1.3) + 0.04 * Math.sin(17 * u + 2 * Math.sin(a + 0.6));
}

/**
 * Couleurs linéaires. La scène du tigre éclaire fort (≈ 1,8 × la teinte en plein soleil, 0,8 à
 * l'ombre) : teintes modérées, pour garder un vrai modelé au lieu d'un aplat saturé.
 */
const ROUGE = new THREE.Color().setRGB(0.36, 0.008, 0.012);
const FOURRURE = new THREE.Color().setRGB(0.68, 0.665, 0.635);

export function creerGeometrieCorps(): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const n = (ANNEAUX + 1) * COTES;
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const couleurs = new Float32Array(n * 3), indices: number[] = [];
  for (let j = 0; j <= ANNEAUX; j++) for (let i = 0; i < COTES; i++) {
    const u = j / ANNEAUX, a = (i / COTES) * 2 * Math.PI;
    // Ombre dans le creux des godets, au ras de la fourrure et sous le pompon.
    const ombre = (1 + 3.4 * relief(u, a) * lisse(u / 0.2)) * (0.5 + 0.5 * lisse((u - 0.06) / 0.16)) * (1 - 0.4 * lisse((u - 0.88) / 0.12));
    couleurs.set([ROUGE.r * ombre, ROUGE.g * ombre, ROUGE.b * ombre], (j * COTES + i) * 3);
    if (j === ANNEAUX) continue;
    const k = j * COTES + i, k2 = j * COTES + ((i + 1) % COTES);
    indices.push(k, k + COTES, k2, k2, k + COTES, k2 + COTES);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(couleurs, 3));
  geo.setIndex(indices);
  tendreCorps(geo, EPINE.map((e) => new THREE.Vector3(...e)));
  return geo;
}

/** Hasard reproductible dans [0, 1[. */
const hasard = (i: number, graine: number) => bruit(i, graine) * 0.5 + 0.5;

/** Un point de la surface à garnir de fourrure : position, normale unitaire, ombre (0 à 1). */
type Surface = (u: number, v: number, p: THREE.Vector3, n: THREE.Vector3) => number;

/**
 * Fourrure : une surface pleine un peu bosselée, garnie de mèches (pointes effilées à trois faces,
 * racine sombre, bout clair). Les mèches gardent la normale de la surface : le modelé reste doux et
 * le contour, lui, est vraiment ébouriffé.
 */
function creerFourrure(surface: Surface, nu: number, nv: number, meches: number, longueur: number, graine: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], coul: number[] = [], idx: number[] = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), bout = new THREE.Vector3();
  const sommet = (s: THREE.Vector3, normale: THREE.Vector3, l: number) => {
    pos.push(s.x, s.y, s.z); nor.push(normale.x, normale.y, normale.z);
    coul.push(FOURRURE.r * l, FOURRURE.g * l, FOURRURE.b * l);
    return pos.length / 3 - 1;
  };
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const ombre = surface(i / nu, j / nv, p, n);
    const k = sommet(p, n, 0.8 * ombre);
    if (i < nu && j < nv) idx.push(k, k + nv + 1, k + 1, k + 1, k + nv + 1, k + nv + 2);
  }
  for (let m = 0; m < meches; m++) {
    // Suite à faible discrépance : mèches réparties sans trou ni grille visible.
    const ombre = surface((m * 0.7548776662) % 1, (m * 0.5698402910) % 1, p, n);
    t.set(hasard(m, graine) - 0.5, hasard(m, graine + 1) - 0.5, hasard(m, graine + 2) - 0.5);
    t.addScaledVector(n, -t.dot(n));
    if (t.lengthSq() < 1e-6) continue;
    t.normalize();
    b.crossVectors(n, t);
    const l = longueur * (0.65 + 0.7 * hasard(m, graine + 3)), r = l * 0.27;
    const clair = ombre * (0.88 + 0.2 * hasard(m, graine + 4));
    bout.copy(p).addScaledVector(n, l).addScaledVector(t, l * 0.75);
    const base = [0, 1, 2].map((k) => {
      const a = (k / 3) * 2 * Math.PI;
      q.copy(p).addScaledVector(n, -l * 0.12).addScaledVector(t, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r);
      return sommet(q, n, 0.8 * clair);
    });
    const s = sommet(bout, q.copy(n).addScaledVector(t, 0.5).normalize(), 1.04 * clair);
    for (let k = 0; k < 3; k++) idx.push(base[(k + 1) % 3], base[k], s); // (n, t, b) est indirect
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(coul, 3));
  geo.setIndex(idx);
  return geo;
}

/** Bourrelet de fourrure posé sur le crâne. */
export function creerGeometrieBord(): THREE.BufferGeometry {
  const c = new THREE.Vector3(), c2 = new THREE.Vector3(), tan = new THREE.Vector3(), dehors = new THREE.Vector3(), haut = new THREE.Vector3();
  return creerFourrure((u, v, p, n) => {
    const a = u * 2 * Math.PI, f = v * 2 * Math.PI;
    pointTour(a, c);
    tan.subVectors(pointTour(a + 0.01, c2), c).normalize();
    dehors.set(Math.cos(a) / TOUR.rx, 0, Math.sin(a) / TOUR.rz);
    dehors.addScaledVector(tan, -dehors.dot(tan)).normalize();
    haut.crossVectors(dehors, tan).normalize();
    if (haut.y < 0) haut.negate();
    const bosse = 1 + 0.07 * Math.sin(9 * a + 2 * Math.sin(f)) + 0.05 * Math.sin(14 * a - f);
    n.set(0, 0, 0).addScaledVector(dehors, Math.cos(f)).addScaledVector(haut, Math.sin(f)).normalize();
    p.copy(c).addScaledVector(dehors, Math.cos(f) * BORD.largeur * bosse).addScaledVector(haut, Math.sin(f) * BORD.hauteur * bosse);
    // Dessous du bourrelet, contre le pelage : à l'ombre.
    return 0.62 + 0.38 * lisse((Math.sin(f) + 1) / 1.2);
  }, 72, 12, 3200, 0.0115, 31);
}

/** Pompon centré sur l'origine. */
export function creerGeometriePompon(): THREE.BufferGeometry {
  return creerFourrure((u, v, p, n) => {
    const a = u * 2 * Math.PI, y = 1 - 2 * v, r = Math.sqrt(Math.max(0, 1 - y * y));
    n.set(Math.cos(a) * r, y, Math.sin(a) * r);
    p.copy(n).multiplyScalar(RAYON_POMPON * (0.84 + 0.05 * Math.sin(4 * a + 5 * y)));
    return 0.76 + 0.24 * lisse((y + 1) / 1.3);
  }, 20, 14, 1100, 0.012, 57);
}

/** Ombre de contact sur le pelage, du bourrelet vers l'extérieur : le tigre n'est pas éclairé, sans elle le bonnet flotte. */
export function creerGeometrieOmbre(): THREE.BufferGeometry {
  const N = 72, bandes = [[0.85, 0.5], [1.16, 0.5], [1.24, 0.22], [1.34, 0]] as const;
  const pos: number[] = [], coul: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * 2 * Math.PI;
    bandes.forEach(([k, alpha], j) => {
      const x = TOUR.rx * k * Math.cos(a), z = TOUR.z + TOUR.rz * k * Math.sin(a);
      pos.push(x, hauteurCrane(x, z) + 0.002, z);
      coul.push(0.06, 0.02, 0.01, alpha);
      const q = i * bandes.length + j;
      if (i < N && j < bandes.length - 1) idx.push(q, q + 1, q + bandes.length, q + 1, q + bandes.length + 1, q + bandes.length);
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(coul, 4));
  geo.setIndex(idx);
  return geo;
}

export interface BonnetNoel {
  /** Pose le bonnet sur la tête de `t` (os déjà posés) et fait vivre sa pointe ; cf. `ChaineBonnet.maj`. */
  maj(t: Tigre, temps: number, origine: number, angle: number): void;
  /** Point le plus haut du bonnet dans la scène (la bulle se pose au-dessus), null s'il est caché. */
  sommet(t: Tigre): THREE.Vector3 | null;
  cacher(t: Tigre): void;
  dispose(): void;
}

interface Porte { groupe: THREE.Group; corps: THREE.BufferGeometry; pompon: THREE.Mesh; chaine: ChaineBonnet }

export function creerBonnetNoel(): BonnetNoel {
  const sq = squelette();
  const locale = matriceBonnet(sq);
  const geoBord = creerGeometrieBord(), geoPompon = creerGeometriePompon(), geoOmbre = creerGeometrieOmbre();
  const matBonnet = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const matOmbre = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const portes = new Map<Tigre, Porte>();
  const monde = new THREE.Matrix4(), inverse = new THREE.Matrix4();
  const points = EPINE.map(() => new THREE.Vector3());
  const sommet = new THREE.Vector3(), dir = new THREE.Vector3(), BAS = new THREE.Vector3(0, -1, 0);

  const creerPorte = (t: Tigre): Porte => {
    const groupe = new THREE.Group();
    groupe.name = "bonnet-noel";
    groupe.matrixAutoUpdate = false;
    groupe.matrix.copy(locale);
    const corps = creerGeometrieCorps();
    const pompon = new THREE.Mesh(geoPompon, matBonnet);
    groupe.add(new THREE.Mesh(geoOmbre, matOmbre), new THREE.Mesh(corps, matBonnet), new THREE.Mesh(geoBord, matBonnet), pompon);
    // Le corps bouge à chaque image : pas de boîte englobante à tenir à jour.
    for (const m of groupe.children) m.frustumCulled = false;
    t.os[sq.i.tete].add(groupe);
    const p = { groupe, corps, pompon, chaine: creerChaine() };
    portes.set(t, p);
    return p;
  };

  return {
    maj(t, temps, origine, angle) {
      const p = portes.get(t) ?? creerPorte(t);
      p.groupe.visible = true;
      t.groupe.updateMatrixWorld(true);
      monde.multiplyMatrices(t.os[sq.i.tete].matrixWorld, locale);
      p.chaine.maj(monde, temps, origine, angle);
      inverse.copy(monde).invert();
      points.forEach((q, i) => q.copy(p.chaine.p[i]).applyMatrix4(inverse));
      tendreCorps(p.corps, points);
      const n = points.length;
      dir.subVectors(points[n - 1], points[n - 2]).normalize();
      p.pompon.position.copy(points[n - 1]).addScaledVector(dir, RAYON_POMPON * 0.55);
      p.pompon.quaternion.setFromUnitVectors(BAS, dir);
    },
    sommet(t) {
      const p = portes.get(t);
      if (!p?.groupe.visible) return null;
      const haut = p.chaine.p.reduce((a, b) => (b.y > a.y ? b : a));
      // La chaîne passe au milieu du tissu : son épaisseur (≈ le rayon du pompon) en plus.
      return sommet.copy(haut).setY(haut.y + RAYON_POMPON * 1.3 * p.groupe.matrixWorld.getMaxScaleOnAxis());
    },
    cacher(t) {
      const p = portes.get(t);
      if (p) p.groupe.visible = false;
    },
    dispose() {
      for (const p of portes.values()) { p.groupe.removeFromParent(); p.corps.dispose(); }
      portes.clear();
      for (const g of [geoBord, geoPompon, geoOmbre]) g.dispose();
      matBonnet.dispose();
      matOmbre.dispose();
    },
  };
}
