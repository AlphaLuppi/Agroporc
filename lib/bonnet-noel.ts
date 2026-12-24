/**
 * Bonnet de Noël en 3D, construit dans le code : un bord en fourrure ajusté à la tête, un corps en
 * feutrine rouge dont la pointe retombe, et un pompon. Porté par le tigre
 * (lib/tigre3d/bonnet-noel.ts) et par le coureur « macron » (lib/macron3d/bonnet-noel.ts), qui en
 * donnent chacun la FORME (`FormeBonnet`) : tour de tête, courbe de la pointe, teintes, pesanteur.
 *
 * Tout est décrit dans le repère du MODÈLE au repos (m, visage vers +Z, haut +Y) et rattaché à l'os
 * de la tête par une matrice locale constante : le bonnet est solidaire du crâne, il ne glisse ni
 * sur les yeux ni en arrière quand la tête s'incline.
 *
 * La pointe est souple : une chaîne de points (`epine`) tirés vers leur place de repos par des
 * ressorts de plus en plus mous, soumis à l'inertie, au vent de la course et à la pesanteur. Le
 * corps du bonnet est retendu sur cette chaîne à chaque image (≈ 1 000 sommets par bonnet).
 *
 * Aucun DOM ni WebGL ici : testé sur les vrais maillages (bonnet-noel.test.ts des deux modèles).
 */
import * as THREE from "three";
import { bruit, lisse } from "./tigre3d/ressorts";

/** Ce qui change d'une tête à l'autre (repère du modèle au repos, m). */
export interface FormeBonnet {
  /** Tour de tête : ellipse vue de dessus, centrée en (0, z). */
  tour: { z: number; rx: number; rz: number };
  /** Hauteur de la peau (ou des cheveux) sous le bourrelet. */
  hauteur(x: number, z: number): number;
  /** Rayon du corps là où il devient rond, au-dessus du tour de tête. */
  rayonCorps: number;
  /** Place de repos de la chaîne, du crâne au pompon : 7 points. */
  epine: ReadonlyArray<readonly [number, number, number]>;
  /** Boule logée dans le crâne : la pointe et le pompon n'y entrent pas. */
  crane: { c: readonly [number, number, number]; r: number };
  /** Pesanteur et accélération maximale du vent (m/s², à l'échelle de la scène). */
  pesanteur: number;
  ventMax: number;
  /** Teintes linéaires, réglées sur l'éclairage de la scène. */
  rouge: THREE.Color;
  fourrure: THREE.Color;
  /** Ombre de contact peinte autour du bourrelet, sur la surface `hauteur` : pour un modèle sans éclairage. */
  ombre: boolean;
}

/** Demi-largeur et demi-hauteur du bourrelet de fourrure. */
export const BORD = { largeur: 0.021, hauteur: 0.025 } as const;
/** Points tenus par le crâne (jamais simulés). */
const FIXES = 2;
const RAYON_POMPON = 0.036;

/** Centre du bourrelet de fourrure à l'angle `a` (0 = gauche du personnage, π/2 = visage). */
export function pointTour(f: FormeBonnet, a: number, sortie = new THREE.Vector3()): THREE.Vector3 {
  const x = f.tour.rx * Math.cos(a), z = f.tour.z + f.tour.rz * Math.sin(a);
  return sortie.set(x, f.hauteur(x, z) + BORD.hauteur * 0.45, z);
}

/** Pulsation (rad/s) des ressorts, du premier point libre au dernier, et amortissement réduit. */
const OMEGA_BASE = 30, OMEGA_BOUT = 9, AMORTI = 0.32;
/** Freinage de l'air (1/s). */
const AIR = 1.7;
const PAS = 1 / 120;
/** Au-delà (m/s), la tête a été déplacée d'un coup (lasso) : la pointe suit sans être secouée. */
const VITESSE_MAX = 45;

/** Chaîne souple de la pointe, en mètres de scène. */
export interface ChaineBonnet {
  p: THREE.Vector3[];
  v: THREE.Vector3[];
  /**
   * Avance la chaîne. `monde` : repère du modèle au repos → scène ; `origine` : abscisse absolue de
   * l'origine de la scène (m, la scène suit le personnage) ; `angle` : rotation du canvas (lasso).
   */
  maj(monde: THREE.Matrix4, temps: number, origine?: number, angle?: number): void;
}

export function creerChaine(f: FormeBonnet): ChaineBonnet {
  const { epine } = f;
  const n = epine.length;
  const vecteurs = () => epine.map(() => new THREE.Vector3());
  const p = vecteurs(), v = vecteurs(), cible = vecteurs(), prec = vecteurs(), but = vecteurs(), vBut = vecteurs();
  const longueurs = epine.map((e, i) => (i ? new THREE.Vector3(...e).distanceTo(new THREE.Vector3(...epine[i - 1])) : 0));
  const a = new THREE.Vector3(), d = new THREE.Vector3(), centre = new THREE.Vector3(), g = new THREE.Vector3();
  let temps: number | null = null, origine = 0;

  return {
    p, v,
    maj(monde, t, org = 0, angle = 0) {
      const echelle = monde.getMaxScaleOnAxis();
      epine.forEach((e, i) => cible[i].set(...e).applyMatrix4(monde));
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
      // La scène a avancé de `glisse` avec le personnage : ce qui est immobile dans l'air y recule d'autant.
      for (let i = 0; i < n; i++) { p[i].x -= glisse; prec[i].x -= glisse; }
      if (d.subVectors(cible[0], prec[0]).length() / dt > VITESSE_MAX) {
        for (let i = 0; i < n; i++) { p[i].add(d); prec[i].add(d); }
      }
      // Pesanteur : la forme de repos tient déjà compte d'une tête droite, seul l'écart agit.
      g.set(0, 1, 0).transformDirection(monde);
      g.set(g.x + Math.sin(angle), g.y - Math.cos(angle), g.z).multiplyScalar(f.pesanteur);
      centre.set(...f.crane.c).applyMatrix4(monde);

      const pas = Math.max(1, Math.ceil(dt / PAS - 1e-6)), h = dt / pas;
      for (let i = 0; i < n; i++) vBut[i].subVectors(cible[i], prec[i]).divideScalar(dt);
      for (let k = 1; k <= pas; k++) {
        for (let i = 0; i < n; i++) but[i].lerpVectors(prec[i], cible[i], k / pas);
        for (let i = 0; i < FIXES; i++) { p[i].copy(but[i]); v[i].copy(vBut[i]); }
        for (let i = FIXES; i < n; i++) {
          const u = (i - FIXES) / (n - 1 - FIXES);
          const w = OMEGA_BASE + (OMEGA_BOUT - OMEGA_BASE) * Math.sqrt(u);
          a.copy(v[i]).multiplyScalar(-AIR).clampLength(0, f.ventMax).add(g);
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
          const r = (f.crane.r + (i === n - 1 ? RAYON_POMPON : 0.02)) * echelle;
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
export function tendreCorps(f: FormeBonnet, geo: THREE.BufferGeometry, points: readonly THREE.Vector3[]): void {
  const { tour, rayonCorps } = f;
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
    const rx = (tour.rx + (rayonCorps - tour.rx) * rond) * taille, rz = (tour.rz + (rayonCorps - tour.rz) * rond) * taille;
    const plis = lisse(u / 0.2) * (1 - 0.6 * u);
    for (let i = 0; i < COTES; i++) {
      const a = (i / COTES) * 2 * Math.PI;
      q.set(0, 0, 0).addScaledVector(n, Math.cos(a) * rx).addScaledVector(b, Math.sin(a) * rz);
      const dedans = Math.max(0, q.dot(creux) / Math.max(rx, rz)) * virage;
      const k = 1 + plis * (relief(u, a) + 0.17 * dedans * Math.sin(u * 62 + Math.sin(a * 2) * 0.8) - 0.12 * dedans);
      q.multiplyScalar(k).add(c);
      // Tout en bas, le tissu rentre dans la fourrure en suivant le crâne.
      if (j < 3) q.y += (pointTour(f, a, t).y - f.epine[0][1]) * (1 - j / 3);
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

export function creerGeometrieCorps(f: FormeBonnet): THREE.BufferGeometry {
  const { rouge } = f;
  const geo = new THREE.BufferGeometry();
  const n = (ANNEAUX + 1) * COTES;
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const couleurs = new Float32Array(n * 3), indices: number[] = [];
  for (let j = 0; j <= ANNEAUX; j++) for (let i = 0; i < COTES; i++) {
    const u = j / ANNEAUX, a = (i / COTES) * 2 * Math.PI;
    // Ombre dans le creux des godets, au ras de la fourrure et sous le pompon.
    const ombre = (1 + 3.4 * relief(u, a) * lisse(u / 0.2)) * (0.5 + 0.5 * lisse((u - 0.06) / 0.16)) * (1 - 0.4 * lisse((u - 0.88) / 0.12));
    couleurs.set([rouge.r * ombre, rouge.g * ombre, rouge.b * ombre], (j * COTES + i) * 3);
    if (j === ANNEAUX) continue;
    const k = j * COTES + i, k2 = j * COTES + ((i + 1) % COTES);
    indices.push(k, k + COTES, k2, k2, k + COTES, k2 + COTES);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(couleurs, 3));
  geo.setIndex(indices);
  tendreCorps(f, geo, f.epine.map((e) => new THREE.Vector3(...e)));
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
function creerFourrure(teinte: THREE.Color, surface: Surface, nu: number, nv: number, meches: number, longueur: number, graine: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], coul: number[] = [], idx: number[] = [];
  const p = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), bout = new THREE.Vector3();
  const sommet = (s: THREE.Vector3, normale: THREE.Vector3, l: number) => {
    pos.push(s.x, s.y, s.z); nor.push(normale.x, normale.y, normale.z);
    coul.push(teinte.r * l, teinte.g * l, teinte.b * l);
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
    for (let k = 0; k < 3; k++) idx.push(base[k], base[(k + 1) % 3], s);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(coul, 3));
  geo.setIndex(idx);
  return geo;
}

/** Bourrelet de fourrure posé sur le crâne. */
export function creerGeometrieBord(f: FormeBonnet): THREE.BufferGeometry {
  const { tour } = f;
  const c = new THREE.Vector3(), c2 = new THREE.Vector3(), tan = new THREE.Vector3(), dehors = new THREE.Vector3(), haut = new THREE.Vector3();
  return creerFourrure(f.fourrure, (u, v, p, n) => {
    // Tour parcouru à rebours : les faces du bourrelet regardent vers l'extérieur.
    const a = -u * 2 * Math.PI, b = v * 2 * Math.PI;
    pointTour(f, a, c);
    tan.subVectors(pointTour(f, a + 0.01, c2), c).normalize();
    dehors.set(Math.cos(a) / tour.rx, 0, Math.sin(a) / tour.rz);
    dehors.addScaledVector(tan, -dehors.dot(tan)).normalize();
    haut.crossVectors(dehors, tan).normalize();
    if (haut.y < 0) haut.negate();
    const bosse = 1 + 0.07 * Math.sin(9 * a + 2 * Math.sin(b)) + 0.05 * Math.sin(14 * a - b);
    n.set(0, 0, 0).addScaledVector(dehors, Math.cos(b)).addScaledVector(haut, Math.sin(b)).normalize();
    p.copy(c).addScaledVector(dehors, Math.cos(b) * BORD.largeur * bosse).addScaledVector(haut, Math.sin(b) * BORD.hauteur * bosse);
    // Dessous du bourrelet, contre la tête : à l'ombre.
    return 0.62 + 0.38 * lisse((Math.sin(b) + 1) / 1.2);
  }, 72, 12, 3200, 0.0115, 31);
}

/** Pompon centré sur l'origine. */
export function creerGeometriePompon(f: FormeBonnet): THREE.BufferGeometry {
  return creerFourrure(f.fourrure, (u, v, p, n) => {
    const a = u * 2 * Math.PI, y = 1 - 2 * v, r = Math.sqrt(Math.max(0, 1 - y * y));
    n.set(Math.cos(a) * r, y, Math.sin(a) * r);
    p.copy(n).multiplyScalar(RAYON_POMPON * (0.84 + 0.05 * Math.sin(4 * a + 5 * y)));
    return 0.76 + 0.24 * lisse((y + 1) / 1.3);
  }, 20, 14, 1100, 0.012, 57);
}

/** Ombre de contact sur la peau, du bourrelet vers l'extérieur : sans elle, sur un modèle non éclairé, le bonnet flotte. */
export function creerGeometrieOmbre(f: FormeBonnet): THREE.BufferGeometry {
  const { tour } = f;
  const N = 72, bandes = [[0.85, 0.5], [1.16, 0.5], [1.24, 0.22], [1.34, 0]] as const;
  const pos: number[] = [], coul: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * 2 * Math.PI;
    bandes.forEach(([k, alpha], j) => {
      const x = tour.rx * k * Math.cos(a), z = tour.z + tour.rz * k * Math.sin(a);
      pos.push(x, f.hauteur(x, z) + 0.002, z);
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
  /** Pose le bonnet sur l'os `tete` (os déjà posés) et fait vivre sa pointe ; cf. `ChaineBonnet.maj`. */
  maj(tete: THREE.Object3D, temps: number, origine: number, angle: number): void;
  /** Point le plus haut du bonnet dans la scène (la bulle se pose au-dessus), null s'il est caché. */
  sommet(tete: THREE.Object3D): THREE.Vector3 | null;
  cacher(tete: THREE.Object3D): void;
  /** Retire les bonnets des têtes (le modèle, gardé en cache, redevient intact) et libère tout. */
  dispose(): void;
}

interface Porte { groupe: THREE.Group; corps: THREE.BufferGeometry; pompon: THREE.Mesh; chaine: ChaineBonnet }

/** Bonnets d'une forme. `locale` : repère du modèle au repos → repère de l'os de la tête. */
export function creerBonnet(f: FormeBonnet, locale: THREE.Matrix4): BonnetNoel {
  const geoBord = creerGeometrieBord(f), geoPompon = creerGeometriePompon(f), geoOmbre = f.ombre ? creerGeometrieOmbre(f) : null;
  const matBonnet = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const matOmbre = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const echelle = locale.getMaxScaleOnAxis();
  const portes = new Map<THREE.Object3D, Porte>();
  const monde = new THREE.Matrix4(), inverse = new THREE.Matrix4();
  const points = f.epine.map(() => new THREE.Vector3());
  const sommet = new THREE.Vector3(), dir = new THREE.Vector3(), BAS = new THREE.Vector3(0, -1, 0);

  const creerPorte = (tete: THREE.Object3D): Porte => {
    const groupe = new THREE.Group();
    groupe.name = "bonnet-noel";
    groupe.matrixAutoUpdate = false;
    groupe.matrix.copy(locale);
    const corps = creerGeometrieCorps(f);
    const pompon = new THREE.Mesh(geoPompon, matBonnet);
    if (geoOmbre) groupe.add(new THREE.Mesh(geoOmbre, matOmbre));
    groupe.add(new THREE.Mesh(corps, matBonnet), new THREE.Mesh(geoBord, matBonnet), pompon);
    // Le corps bouge à chaque image : pas de boîte englobante à tenir à jour.
    for (const m of groupe.children) m.frustumCulled = false;
    tete.add(groupe);
    const p = { groupe, corps, pompon, chaine: creerChaine(f) };
    portes.set(tete, p);
    return p;
  };

  return {
    maj(tete, temps, origine, angle) {
      const p = portes.get(tete) ?? creerPorte(tete);
      p.groupe.visible = true;
      tete.updateWorldMatrix(true, false);
      monde.multiplyMatrices(tete.matrixWorld, locale);
      p.chaine.maj(monde, temps, origine, angle);
      inverse.copy(monde).invert();
      points.forEach((q, i) => q.copy(p.chaine.p[i]).applyMatrix4(inverse));
      tendreCorps(f, p.corps, points);
      const n = points.length;
      dir.subVectors(points[n - 1], points[n - 2]).normalize();
      p.pompon.position.copy(points[n - 1]).addScaledVector(dir, RAYON_POMPON * 0.55);
      p.pompon.quaternion.setFromUnitVectors(BAS, dir);
    },
    sommet(tete) {
      const p = portes.get(tete);
      if (!p?.groupe.visible) return null;
      const haut = p.chaine.p.reduce((a, b) => (b.y > a.y ? b : a));
      // La chaîne passe au milieu du tissu : son épaisseur (≈ le rayon du pompon) en plus.
      return sommet.copy(haut).setY(haut.y + RAYON_POMPON * 1.3 * tete.matrixWorld.getMaxScaleOnAxis() * echelle);
    },
    cacher(tete) {
      const p = portes.get(tete);
      if (p) p.groupe.visible = false;
    },
    dispose() {
      for (const p of portes.values()) { p.groupe.removeFromParent(); p.corps.dispose(); }
      portes.clear();
      for (const g of [geoBord, geoPompon, geoOmbre]) g?.dispose();
      matBonnet.dispose();
      matOmbre.dispose();
    },
  };
}
