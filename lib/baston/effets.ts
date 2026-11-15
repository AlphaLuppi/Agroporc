/**
 * Effets visuels (three) décidés par `effets-modele.ts`. Étincelles en traits qui s'étirent selon leur vitesse (un seul `LineSegments`
 * recyclé), fumées et poussières en points doux (un seul `Points`), formes éphémères sur des géométries partagées : éclat en étoile au
 * contact, entaille des lames, ondes et anneaux, souffle du KO venu du bord de sortie, lignes de vitesse, colonne de lumière. Traînées
 * des coups : un ruban par perso, tendu entre les positions successives du membre ou de la lame qui frappe (`trainee`). Impact frames,
 * flash, secousse et coup de zoom sont exposés au rendu (inversion en post-traitement, bloom, caméra). Tout est derrière les persos
 * (z < 0) : rien ne masque une hitbox. Rendu seulement.
 */
import * as THREE from "three";
import type { Ancre, Effet } from "./effets-modele";
import type { P2 } from "./anim";

const TRAITS = 900, POINTS = 360, ECHANTILLONS = 28;

interface Trait { x: number; y: number; vx: number; vy: number; vie: number; max: number; r: number; g: number; b: number; poids: number; frein: number; long: number }
interface Forme { obj: THREE.Mesh | THREE.LineSegments; vie: number; max: number; maj(k: number, o: THREE.Object3D, m: THREE.Material & { opacity: number }): void }
interface Echantillon { ax: number; ay: number; bx: number; by: number; age: number; debut: boolean }
interface Ruban { mesh: THREE.Mesh; pos: Float32Array; col: Float32Array; pts: Echantillon[]; couleur: THREE.Color; vieMax: number }

/** Où sont les persos, de quelle couleur, tournés vers où. */
export interface ContexteEffets {
  ou(port: number, ancre?: Ancre): P2 | null;
  couleur(port: number): number;
  dir(port: number): 1 | -1;
}

export interface GestionEffets {
  groupe: THREE.Group;
  /** Ajoute les effets d'une frame. */
  ajouter(effets: readonly Effet[], ctx: ContexteEffets): void;
  /** Segment qui frappe à cette frame (monde), ou null : alimente le ruban du perso. */
  trainee(port: number, seg: { a: P2; b: P2 } | null, couleur: number, arme: boolean): void;
  /** Avance d'une frame logique. */
  avancer(): void;
  /** Force de l'inversion de couleurs (impact frames), 0..1 */
  inversion(): number;
  /** Décalage de caméra (secousse), u */
  secousse(): P2;
  /** Éclat du flash, 0..1 (bloom) */
  flash(): number;
  /** Coup de zoom, 0..1 (la caméra se rapproche) */
  zoom(): number;
  dispose(): void;
}

type RVB = [number, number, number];
/** Couleur des étincelles selon la matière du coup. */
const MATIERES: Record<string, RVB> = {
  normal: [1, 0.85, 0.5], feu: [1, 0.5, 0.15], electrique: [0.6, 0.92, 1], coupe: [0.95, 1, 1], glace: [0.6, 0.85, 1],
  tenebres: [0.75, 0.35, 1], planter: [0.7, 0.9, 0.4], reflecteur: [0.5, 0.8, 1],
};
/** Opacité de départ des cercles discrets (esquive aérienne, lancer, aura d'un coup chargé) : presque invisibles. */
export const OPACITE_DISCRETE = 0.07;
const matiere = (v?: string): RVB => MATIERES[v ?? "normal"] ?? MATIERES.normal;
const hexDe = (c: RVB) => new THREE.Color(c[0], c[1], c[2]).getHex();
const rvbDe = (hex: number, k = 1): RVB => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
const sortie = (t: number) => 1 - (1 - t) * (1 - t);

/** Disque doux pour les fumées (rien sans DOM : les points restent carrés). */
function textureDouce(): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  if (!g) return null;
  const d = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  d.addColorStop(0, "rgba(255,255,255,1)"); d.addColorStop(0.5, "rgba(255,255,255,0.45)"); d.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = d; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/** Étoile de l'éclat : branches longues et courtes alternées, rayon 1. */
function geometrieEtoile(): THREE.BufferGeometry {
  const n = 10, p = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = i % 2 === 0 ? 1 : 0.55;
    p.set([Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0, Math.cos(a) * r, Math.sin(a) * r, 0], i * 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  return g;
}

export function creerEffets(parent: THREE.Object3D, reduit: boolean): GestionEffets {
  const groupe = new THREE.Group();
  parent.add(groupe);
  // traits
  const posT = new Float32Array(TRAITS * 6), colT = new Float32Array(TRAITS * 6);
  const geoT = new THREE.BufferGeometry();
  geoT.setAttribute("position", new THREE.BufferAttribute(posT, 3));
  geoT.setAttribute("color", new THREE.BufferAttribute(colT, 3));
  const matT = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const traitsObj = new THREE.LineSegments(geoT, matT);
  traitsObj.frustumCulled = false;
  groupe.add(traitsObj);
  // points doux
  const posP = new Float32Array(POINTS * 3), colP = new Float32Array(POINTS * 3);
  const geoP = new THREE.BufferGeometry();
  geoP.setAttribute("position", new THREE.BufferAttribute(posP, 3));
  geoP.setAttribute("color", new THREE.BufferAttribute(colP, 3));
  const tex = textureDouce();
  const matP = new THREE.PointsMaterial({ size: 7, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const pointsObj = new THREE.Points(geoP, matP);
  pointsObj.frustumCulled = false;
  groupe.add(pointsObj);
  // géométries partagées des formes
  const geoAnneau = new THREE.RingGeometry(0.86, 1, 48), geoAnneauFin = new THREE.RingGeometry(0.955, 1, 64), geoDisque = new THREE.CircleGeometry(1, 24), geoPlan = new THREE.PlaneGeometry(1, 1), geoEtoile = geometrieEtoile();

  const traits: Trait[] = [], fumees: Trait[] = [];
  const formes: Forme[] = [];
  const lignes: { obj: THREE.LineSegments; vie: number; max: number }[] = [];
  const rubans = new Map<number, Ruban>();
  let inv = 0, flashK = 0, sec = 0, secT = 0, zoomK = 0, zoomT = 0, graine = 1;
  const alea = () => { graine = (graine * 1664525 + 1013904223) >>> 0; return graine / 4294967296; };

  const trait = (o: P2, n: number, angle: number, ecart: number, vitesse: number, c: RVB, vie = 16, poids = 0.08, long = 1.6) => {
    for (let i = 0; i < n && traits.length < TRAITS; i++) {
      const a = angle + (alea() - 0.5) * ecart, v = vitesse * (0.35 + 0.65 * alea()), m = Math.round(vie * (0.6 + 0.4 * alea()));
      traits.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie: m, max: m, r: c[0], g: c[1], b: c[2], poids, frein: 0.94, long });
    }
  };
  const fumee = (o: P2, n: number, vx: number, vy: number, etale: number, c: RVB, vie = 20) => {
    for (let i = 0; i < n && fumees.length < POINTS; i++) {
      const m = Math.round(vie * (0.6 + 0.4 * alea()));
      fumees.push({ x: o.x + (alea() - 0.5) * 2, y: o.y + alea() * 1.2, vx: vx * (0.4 + 0.6 * alea()) + (alea() - 0.5) * etale, vy: vy + alea() * etale * 0.5, vie: m, max: m, r: c[0], g: c[1], b: c[2], poids: -0.004, frein: 0.9, long: 0 });
    }
  };
  const forme = (geo: THREE.BufferGeometry, couleur: number, o: P2, vie: number, maj: Forme["maj"], z = -2, lignesSeules = false) => {
    const obj = lignesSeules
      ? new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: couleur, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
      : new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: couleur, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    obj.position.set(o.x, o.y, z);
    obj.frustumCulled = false;
    groupe.add(obj);
    const f: Forme = { obj, vie, max: vie, maj };
    maj(0, obj, obj.material as THREE.Material & { opacity: number });
    formes.push(f);
  };
  /** Anneau qui grandit de r0 à r1 en ralentissant, aplati de `aplat` en hauteur. */
  const anneau = (o: P2, couleur: number, r0: number, r1: number, vie: number, aplat = 1, z = -2, opacite = 1) =>
    // un grand anneau garde un trait fin (l'épaisseur suit l'échelle)
    forme(r1 > 14 ? geoAnneauFin : geoAnneau, couleur, o, vie, (k, obj, m) => { const r = r0 + (r1 - r0) * sortie(k); obj.scale.set(r, r * aplat, 1); m.opacity = opacite * (1 - k) * (1 - k); }, z);
  const rayons = (o: P2, angle: number, couleur: number, vie: number, k: number, colonne = false) => {
    const n = colonne ? 6 : 18;
    const p = new Float32Array(n * 6);
    for (let i = 0; i < n; i++) {
      const a = colonne ? Math.PI / 2 : angle + Math.PI + ((i / n) - 0.5) * 1.2;
      const r1 = colonne ? 0 : 12 + (i % 3) * 4, r2 = colonne ? 300 : 40 + (i % 4) * 10 * k;
      const dx = colonne ? (i - n / 2) * 1.5 : 0;
      p.set([o.x + Math.cos(a) * r1 + dx, o.y + Math.sin(a) * r1, -3, o.x + Math.cos(a) * r2 + dx, o.y + Math.sin(a) * r2, -3], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: couleur, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    groupe.add(obj);
    lignes.push({ obj, vie, max: vie });
  };

  const ruban = (port: number): Ruban => {
    let r = rubans.get(port);
    if (r) return r;
    const pos = new Float32Array(ECHANTILLONS * 6), col = new Float32Array(ECHANTILLONS * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const idx: number[] = [];
    for (let i = 0; i < ECHANTILLONS - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    mesh.frustumCulled = false;
    mesh.position.z = -1.5;
    groupe.add(mesh);
    r = { mesh, pos, col, pts: [], couleur: new THREE.Color(0xffffff), vieMax: 8 };
    rubans.set(port, r);
    return r;
  };
  const majRuban = (r: Ruban) => {
    const n = r.pts.length;
    for (let i = 0; i < ECHANTILLONS; i++) {
      // au-delà du dernier échantillon, les quads se replient sur lui (triangles dégénérés)
      const s = r.pts[Math.min(i, n - 1)];
      if (!s) { r.pos.fill(0, i * 6, i * 6 + 6); r.col.fill(0, i * 6, i * 6 + 6); continue; }
      const k = i < n ? Math.max(0, 1 - s.age / r.vieMax) : 0, e = k * k;
      r.pos.set([s.ax, s.ay, 0, s.bx, s.by, 0], i * 6);
      r.col.set([r.couleur.r * e * 0.15, r.couleur.g * e * 0.15, r.couleur.b * e * 0.15, r.couleur.r * e, r.couleur.g * e, r.couleur.b * e], i * 6);
    }
    r.mesh.geometry.attributes.position.needsUpdate = true;
    r.mesh.geometry.attributes.color.needsUpdate = true;
  };

  return {
    groupe,
    ajouter(effets, ctx) {
      for (const f of effets) {
        const o = f.port !== undefined ? ctx.ou(f.port, f.ancre) : null;
        const a = ((f.angle ?? 0) * Math.PI) / 180;
        const i = f.intensite;
        switch (f.type) {
          case "impact": inv = Math.max(inv, f.duree); break;
          case "flash": flashK = Math.max(flashK, i); break;
          case "secousse": sec = Math.max(sec, i * 3); secT = Math.max(secT, f.duree); break;
          case "zoom": if (!reduit) { zoomK = Math.max(zoomK, i); zoomT = Math.max(zoomT, f.duree); } break;
          case "etincelles": {
            if (!o) break;
            const c = matiere(f.variante);
            // gerbe dans le sens de l'éjection, quelques éclats à contresens
            trait(o, Math.round(8 + 26 * i), a, 1.1, 2.6 + 3.4 * i, c, 16, f.variante === "electrique" ? 0 : 0.08);
            trait(o, Math.round(3 + 6 * i), a + Math.PI, 1.6, 1.6 + 2 * i, c, 10);
            if (f.variante === "feu") fumee(o, Math.round(4 + 8 * i), 0, 0.35, 0.8, [0.9, 0.35, 0.08], 26);
            if (f.variante === "tenebres") fumee(o, Math.round(4 + 8 * i), 0, 0.15, 0.9, [0.4, 0.15, 0.6], 26);
            if (f.variante === "glace") fumee(o, Math.round(3 + 5 * i), 0, -0.1, 0.7, [0.4, 0.6, 0.8], 22);
            break;
          }
          case "eclat": {
            if (!o) break;
            const c = hexDe(matiere(f.variante)), R = 5 + 10 * i, tour = a + alea() * 0.6;
            forme(geoEtoile, c, o, f.duree, (k, obj, m) => { obj.scale.setScalar(R * (0.35 + 0.65 * sortie(k))); obj.rotation.z = tour; m.opacity = 1 - k * k; }, -1.2, true);
            forme(geoDisque, c, o, Math.max(2, Math.round(f.duree * 0.35)), (k, obj, m) => { obj.scale.setScalar(R * 0.22 * (1 - k * 0.6)); m.opacity = 0.4 * (1 - k); }, -1.3);
            break;
          }
          case "entaille": {
            if (!o) break;
            const L = 26 + 26 * i, tour = a + 0.5;
            forme(geoPlan, 0xf2ffff, o, f.duree, (k, obj, m) => { obj.scale.set(L * (0.5 + 0.5 * sortie(Math.min(1, k * 3))), 0.6 * (1 - k), 1); obj.rotation.z = tour; m.opacity = 0.7 * (1 - k); }, -1.1);
            break;
          }
          case "onde": if (o) anneau(o, 0x9be9ff, 3, 16 + 22 * i, f.duree); break;
          case "anneau": {
            if (!o || f.port === undefined) break;
            if (f.variante === "saut") anneau(o, 0xcfefff, 2, 7 + 5 * i, f.duree, 0.28);
            // esquive aérienne et lancer : à peine visible (le scintillement suffit)
            else if (f.variante === "esquive") anneau(o, 0xffffff, 3, 9 + 6 * i, f.duree, 1, -2, OPACITE_DISCRETE);
            else if (f.variante === "parfait") { anneau(o, 0xffffff, 4, 14 + 8 * i, f.duree); anneau(o, 0x9be9ff, 2, 9 + 6 * i, f.duree + 4); }
            else anneau(o, ctx.couleur(f.port), 8, 12 + 6 * i, f.duree);
            break;
          }
          case "lignes": if (o && !reduit) rayons(o, a, 0xf2f7fa, f.duree, i); break;
          case "etoile": if (o) { anneau(o, 0xffd34d, 2, 34, f.duree, 1, -1); trait(o, 28, 0, Math.PI * 2, 4, [0.9, 0.8, 0.3], 30); } break;
          case "colonne": if (o && !reduit) rayons(o, 0, 0xffe7a8, f.duree, 1, true); break;
          case "souffleKo": {
            if (!o || f.port === undefined) break;
            // souffle venu du bord : trois faisceaux emboîtés de la couleur du perso qui s'affinent, gerbe et ondes
            const teinte = ctx.couleur(f.port), clair = new THREE.Color(teinte).lerp(new THREE.Color(0xffffff), 0.55).getHex();
            const L = 300, ux = Math.cos(a), uy = Math.sin(a), c: P2 = { x: o.x + ux * (L / 2 - 80), y: o.y + uy * (L / 2 - 80) };
            const faisceau = (couleur: number, large: number, z: number, retard: number, force: number) =>
              forme(geoPlan, couleur, c, f.duree, (k, obj, m) => { const u = Math.max(0, 1 - k * (1 + retard)); obj.scale.set(L, large * u * (0.7 + 0.3 * Math.sin(k * 40)), 1); obj.rotation.z = a; m.opacity = u * force; }, z);
            // (dosés bas : le bloom les amplifie)
            faisceau(teinte, 16, -3.2, 0, 0.35); faisceau(clair, 7, -3.1, 0.3, 0.4); faisceau(0xffffff, 2, -3, 0.8, 0.5);
            trait(o, reduit ? 24 : 70, a, 0.5, 9, rvbDe(clair, 0.7), 40, 0.02, 2.4);
            trait(o, reduit ? 8 : 24, a, 1.4, 4, [0.7, 0.7, 0.7], 30, 0.05);
            anneau(o, teinte, 4, 46, f.duree * 0.6);
            break;
          }
          case "eclats": if (o) { trait(o, 70, Math.PI / 2, Math.PI * 2, 4.2, [0.6, 0.9, 1], 36); fumee(o, 14, 0, 0.1, 1.6, [0.3, 0.5, 0.7], 30); } break;
          case "poussiere": {
            if (!o || f.port === undefined) break;
            const c: RVB = [0.34, 0.42, 0.48], n = Math.round(3 + 9 * i), d = ctx.dir(f.port);
            if (f.variante === "derriere") fumee(o, n, -d * (0.6 + 0.8 * i), 0.12, 0.3, c, f.duree);
            else if (f.variante === "glisse") { fumee(o, n, 1.5, 0.1, 0.5, c, f.duree); fumee(o, n, -1.5, 0.1, 0.5, c, f.duree); trait(o, 6, Math.PI / 2, 2.4, 1.6, [0.5, 0.6, 0.65], 10); }
            else { fumee(o, n, 0.5 + i, 0.1, 0.3, c, f.duree); fumee(o, n, -0.5 - i, 0.1, 0.3, c, f.duree); }
            break;
          }
          case "sillage": {
            if (!o || f.port === undefined) break;
            fumee(o, i > 0.6 ? 2 : 1, -Math.cos(a) * 0.4, -Math.sin(a) * 0.4, 0.5, rvbDe(ctx.couleur(f.port), 0.3 + 0.3 * i), f.duree);
            if (i > 0.55) trait(o, 2, a + Math.PI, 0.9, 1.5 + 2 * i, [1, 0.95, 0.8], 10, 0);
            break;
          }
          case "charge": {
            if (!o) break;
            // grains qui convergent vers la main
            const n = Math.round(2 + 4 * i);
            for (let k = 0; k < n && traits.length < TRAITS; k++) {
              const t = alea() * Math.PI * 2, r = 9 + 9 * alea(), v = r / f.duree;
              traits.push({ x: o.x + Math.cos(t) * r, y: o.y + Math.sin(t) * r, vx: -Math.cos(t) * v, vy: -Math.sin(t) * v, vie: f.duree, max: f.duree, r: 1, g: 0.92, b: 0.55, poids: 0, frein: 1, long: 2.2 });
            }
            break;
          }
          case "scintille": {
            if (!o) break;
            trait(o, Math.round(4 + 6 * i), 0, Math.PI * 2, 1.4, [1, 1, 1], f.duree, 0);
            forme(geoEtoile, 0xffffff, o, f.duree, (k, obj, m) => { obj.scale.setScalar(2 + 4 * i * sortie(k)); obj.rotation.z = k * 1.5; m.opacity = 1 - k; }, -1.2, true);
            break;
          }
          default: break;
        }
      }
    },
    trainee(port, seg, couleur, arme) {
      if (!seg) return;
      const r = ruban(port);
      r.couleur.set(couleur).lerp(new THREE.Color(0xffffff), arme ? 0.65 : 0.35);
      r.vieMax = arme ? 9 : 6;
      const dernier = r.pts[0];
      const debut = !dernier || dernier.age > 1;
      // nouveau coup : le ruban du précédent est lâché
      if (debut) r.pts.length = 0;
      if (dernier && !debut) {
        // deux échantillons intermédiaires : la lame tourne autour de la main, le ruban suit l'arc et non la corde
        const a0 = Math.atan2(dernier.by - dernier.ay, dernier.bx - dernier.ax), l0 = Math.hypot(dernier.bx - dernier.ax, dernier.by - dernier.ay);
        const a1 = Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x), l1 = Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y);
        let da = (a1 - a0) % (Math.PI * 2); if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
        if (Math.abs(da) > 0.12 || Math.hypot(seg.b.x - dernier.bx, seg.b.y - dernier.by) > 3) {
          for (const t of [1 / 3, 2 / 3]) {
            const ax = dernier.ax + (seg.a.x - dernier.ax) * t, ay = dernier.ay + (seg.a.y - dernier.ay) * t, an = a0 + da * t, l = l0 + (l1 - l0) * t;
            r.pts.unshift({ ax, ay, bx: ax + Math.cos(an) * l, by: ay + Math.sin(an) * l, age: 1 - t, debut: false });
          }
        }
      }
      r.pts.unshift({ ax: seg.a.x, ay: seg.a.y, bx: seg.b.x, by: seg.b.y, age: 0, debut });
      if (r.pts.length > ECHANTILLONS) r.pts.length = ECHANTILLONS;
    },
    avancer() {
      if (inv > 0) inv--;
      flashK *= 0.7;
      if (secT > 0) secT--; else sec *= 0.6;
      if (zoomT > 0) zoomT--; else zoomK *= 0.8;
      for (const liste of [traits, fumees]) {
        for (let i = liste.length - 1; i >= 0; i--) {
          const p = liste[i];
          p.x += p.vx; p.y += p.vy; p.vy -= p.poids; p.vx *= p.frein; p.vy *= p.frein; p.vie--;
          if (p.vie <= 0) { liste[i] = liste[liste.length - 1]; liste.pop(); }
        }
      }
      for (let i = 0; i < TRAITS; i++) {
        const p = traits[i];
        if (p) {
          const k = p.vie / p.max;
          posT.set([p.x, p.y, -1, p.x - p.vx * p.long, p.y - p.vy * p.long, -1], i * 6);
          colT.set([p.r * k, p.g * k, p.b * k, 0, 0, 0], i * 6);
        } else { posT.fill(0, i * 6, i * 6 + 6); colT.fill(0, i * 6, i * 6 + 6); }
      }
      geoT.attributes.position.needsUpdate = true;
      geoT.attributes.color.needsUpdate = true;
      for (let i = 0; i < POINTS; i++) {
        const p = fumees[i];
        if (p) {
          // la fumée s'allume puis s'éteint
          const u = p.vie / p.max, k = Math.min(1, (1 - u) * 6) * u;
          posP.set([p.x, p.y, -1.4], i * 3);
          colP.set([p.r * k, p.g * k, p.b * k], i * 3);
        } else { posP.set([0, -9999, 0], i * 3); colP.fill(0, i * 3, i * 3 + 3); }
      }
      geoP.attributes.position.needsUpdate = true;
      geoP.attributes.color.needsUpdate = true;
      for (let i = formes.length - 1; i >= 0; i--) {
        const f = formes[i];
        f.vie--;
        if (f.vie <= 0) { (f.obj.material as THREE.Material).dispose(); f.obj.removeFromParent(); formes.splice(i, 1); continue; }
        f.maj(1 - f.vie / f.max, f.obj, f.obj.material as THREE.Material & { opacity: number });
      }
      for (let i = lignes.length - 1; i >= 0; i--) {
        const l = lignes[i];
        l.vie--;
        (l.obj.material as THREE.LineBasicMaterial).opacity = l.vie / l.max;
        if (l.vie <= 0) { l.obj.geometry.dispose(); (l.obj.material as THREE.Material).dispose(); l.obj.removeFromParent(); lignes.splice(i, 1); }
      }
      for (const r of rubans.values()) {
        for (const s of r.pts) s.age++;
        while (r.pts.length && r.pts[r.pts.length - 1].age > r.vieMax) r.pts.pop();
        majRuban(r);
      }
    },
    inversion: () => (inv > 0 && !reduit ? 1 : 0),
    secousse: () => (sec > 0.01 ? { x: Math.sin(secT * 2.3) * sec, y: Math.cos(secT * 3.1) * sec } : { x: 0, y: 0 }),
    flash: () => flashK,
    zoom: () => zoomK,
    dispose() {
      geoT.dispose(); matT.dispose(); geoP.dispose(); matP.dispose(); tex?.dispose();
      geoAnneau.dispose(); geoAnneauFin.dispose(); geoDisque.dispose(); geoPlan.dispose(); geoEtoile.dispose();
      for (const f of formes) (f.obj.material as THREE.Material).dispose();
      for (const l of lignes) { l.obj.geometry.dispose(); (l.obj.material as THREE.Material).dispose(); }
      for (const r of rubans.values()) { r.mesh.geometry.dispose(); (r.mesh.material as THREE.Material).dispose(); }
      groupe.removeFromParent();
    },
  };
}
