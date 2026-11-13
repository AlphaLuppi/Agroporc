/**
 * Effets visuels (three) décidés par `effets-modele.ts` : étincelles et éclats en particules (un seul `Points` recyclé), onde de choc et
 * étoile en anneaux, lignes de vitesse, colonne de lumière au KO, poussière, bulle filaire du shield, aura de charge ; impact frames,
 * flash et secousse exposés au rendu (inversion en post-traitement, bloom, décalage de caméra). Les particules sont derrière les persos
 * (z < 0) : rien ne masque une hitbox. Rendu seulement.
 */
import * as THREE from "three";
import type { Effet } from "./effets-modele";
import type { P2 } from "./anim";

const PARTICULES = 600;

interface Particule { x: number; y: number; vx: number; vy: number; vie: number; max: number; r: number; g: number; b: number }
interface Anneau { mesh: THREE.Mesh; vie: number; max: number; croissance: number }

export interface GestionEffets {
  groupe: THREE.Group;
  /** Ajoute les effets d'une frame ; `ou(port)` donne la position (centre du corps) du perso concerné. */
  ajouter(effets: readonly Effet[], ou: (port: number) => P2 | null): void;
  /** Avance d'une frame logique. */
  avancer(): void;
  /** Force de l'inversion de couleurs (impact frames), 0..1 */
  inversion(): number;
  /** Décalage de caméra (secousse), u */
  secousse(): P2;
  /** Éclat du flash, 0..1 (bloom) */
  flash(): number;
  dispose(): void;
}

export function creerEffets(parent: THREE.Object3D, reduit: boolean): GestionEffets {
  const groupe = new THREE.Group();
  parent.add(groupe);
  const pos = new Float32Array(PARTICULES * 3), col = new Float32Array(PARTICULES * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 1.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  groupe.add(points);
  const parts: Particule[] = [];
  const anneaux: Anneau[] = [];
  const lignes: { obj: THREE.LineSegments; vie: number; max: number }[] = [];
  let inv = 0, flashK = 0, sec = 0, secT = 0;

  const emettre = (o: P2, n: number, angle: number, ecart: number, vitesse: number, couleur: [number, number, number], vie = 18) => {
    for (let i = 0; i < n && parts.length < PARTICULES; i++) {
      const a = angle + (Math.sin(i * 12.9898 + parts.length) * 0.5) * ecart;
      const v = vitesse * (0.5 + 0.5 * Math.abs(Math.sin(i * 78.233)));
      parts.push({ x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vie, max: vie, r: couleur[0], g: couleur[1], b: couleur[2] });
    }
  };
  const anneau = (o: P2, couleur: number, r0: number, croissance: number, vie: number, z = -2) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r0, r0 + 0.6, 40), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(o.x, o.y, z);
    groupe.add(m);
    anneaux.push({ mesh: m, vie, max: vie, croissance });
  };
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

  return {
    groupe,
    ajouter(effets, ou) {
      for (const f of effets) {
        const o = f.port !== undefined ? ou(f.port) : null;
        const a = ((f.angle ?? 0) * Math.PI) / 180;
        switch (f.type) {
          case "impact": inv = Math.max(inv, f.duree); break;
          case "flash": flashK = Math.max(flashK, f.intensite); break;
          case "secousse": sec = Math.max(sec, f.intensite * 3); secT = Math.max(secT, f.duree); break;
          case "etincelles": if (o) emettre(o, Math.round(8 + 30 * f.intensite), a, 1.2, 2.5 + 3 * f.intensite, [1, 0.85, 0.5]); break;
          case "onde": if (o) anneau(o, 0x9be9ff, 3, 1.6 + f.intensite, f.duree); break;
          case "lignes": if (o && !reduit) rayons(o, a, 0xf2f7fa, f.duree, f.intensite); break;
          case "etoile": if (o) { anneau(o, 0xffd34d, 2, 2.5, f.duree, -1); emettre(o, 40, 0, Math.PI * 2, 4, [1, 0.9, 0.3], 30); } break;
          case "colonne": if (o && !reduit) rayons(o, 0, 0xffe7a8, f.duree, 1, true); break;
          case "eclats": if (o) emettre(o, 60, Math.PI / 2, Math.PI * 2, 3.5, [0.6, 0.9, 1], 36); break;
          case "poussiere": if (o) emettre({ x: o.x, y: o.y - 6 }, Math.round(6 + 10 * f.intensite), Math.PI / 2, 2.6, 0.9, [0.45, 0.55, 0.6], 22); break;
          default: break;
        }
      }
    },
    avancer() {
      if (inv > 0) inv--;
      flashK *= 0.7;
      if (secT > 0) secT--; else sec *= 0.6;
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.x += p.vx; p.y += p.vy; p.vy -= 0.08; p.vx *= 0.96; p.vie--;
        if (p.vie <= 0) parts.splice(i, 1);
      }
      for (let i = 0; i < PARTICULES; i++) {
        const p = parts[i];
        if (p) {
          const k = p.vie / p.max;
          pos.set([p.x, p.y, -1], i * 3);
          col.set([p.r * k, p.g * k, p.b * k], i * 3);
        } else pos.set([0, -9999, 0], i * 3);
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      for (let i = anneaux.length - 1; i >= 0; i--) {
        const a = anneaux[i];
        a.vie--;
        a.mesh.scale.multiplyScalar(1 + a.croissance * 0.06);
        (a.mesh.material as THREE.MeshBasicMaterial).opacity = a.vie / a.max;
        if (a.vie <= 0) { a.mesh.geometry.dispose(); (a.mesh.material as THREE.Material).dispose(); a.mesh.removeFromParent(); anneaux.splice(i, 1); }
      }
      for (let i = lignes.length - 1; i >= 0; i--) {
        const l = lignes[i];
        l.vie--;
        (l.obj.material as THREE.LineBasicMaterial).opacity = l.vie / l.max;
        if (l.vie <= 0) { l.obj.geometry.dispose(); (l.obj.material as THREE.Material).dispose(); l.obj.removeFromParent(); lignes.splice(i, 1); }
      }
    },
    inversion: () => (inv > 0 && !reduit ? 1 : 0),
    secousse: () => (sec > 0.01 ? { x: Math.sin(secT * 2.3) * sec, y: Math.cos(secT * 3.1) * sec } : { x: 0, y: 0 }),
    flash: () => flashK,
    dispose() {
      geo.dispose(); mat.dispose();
      for (const a of anneaux) { a.mesh.geometry.dispose(); (a.mesh.material as THREE.Material).dispose(); }
      for (const l of lignes) { l.obj.geometry.dispose(); (l.obj.material as THREE.Material).dispose(); }
      groupe.removeFromParent();
    },
  };
}
