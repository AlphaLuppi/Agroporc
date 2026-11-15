/**
 * Armes tenues en main (three) : louche d'Elsa, couteau de chef du Trèfle, cocotte de La Mijote. Géométries construites dans le code,
 * poignée à l'origine (dans la main), axe +x vers le bout, longueur totale 1 (mise à l'échelle par `ArmeTenue.longueur`), « haut » de
 * l'arme vers +y (cuilleron ouvert, dos de la lame). Matériaux à facettes éclairés comme les modèles low poly des persos, hors halo.
 * Rendu seulement.
 */
import * as THREE from "three";
import { sansHalo } from "../fps/rendu";

export const NOMS_ARMES = ["louche", "couteau", "cocotte"] as const;
export type NomArme = (typeof NOMS_ARMES)[number];

const matiere = (couleur: number, metal = 0, rugosite = 0.6): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ color: couleur, metalness: metal, roughness: rugosite, flatShading: true, side: THREE.DoubleSide });
  sansHalo(m);
  return m;
};
const INOX = () => matiere(0xe3e9ee, 0.55, 0.35);

/** Cylindre couché le long de x, de x0 à x1. */
function barre(x0: number, x1: number, r: number, mat: THREE.Material, cotes = 6): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, x1 - x0, cotes), mat);
  m.rotation.z = -Math.PI / 2;
  m.position.x = (x0 + x1) / 2;
  return m;
}

function louche(): THREE.Group {
  const g = new THREE.Group();
  const inox = INOX();
  // manche fin, légèrement plus large au bout tenu, crochet de suspension
  g.add(barre(0, 0.68, 0.034, inox));
  const crochet = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 4, 10, Math.PI * 1.2), inox);
  crochet.position.set(0.0, -0.03, 0);
  crochet.rotation.z = Math.PI * 0.4;
  g.add(crochet);
  // col qui descend vers le cuilleron
  const col = barre(0.64, 0.74, 0.028, inox);
  col.rotation.z = -Math.PI / 2 - 0.5;
  col.position.y = -0.02;
  g.add(col);
  // cuilleron : demi-sphère ouverte vers le haut
  const bol = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), inox);
  bol.position.set(0.85, -0.03, 0);
  g.add(bol);
  const bord = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.014, 4, 14), inox);
  bord.rotation.x = Math.PI / 2;
  bord.position.copy(bol.position);
  g.add(bord);
  return g;
}

function couteau(): THREE.Group {
  const g = new THREE.Group();
  const manche = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.06), matiere(0x222222, 0.1, 0.5));
  manche.position.x = 0.15;
  g.add(manche);
  const inox = INOX();
  for (const x of [0.06, 0.15, 0.24]) {
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 6), inox);
    rivet.rotation.x = Math.PI / 2;
    rivet.position.set(x, 0, 0);
    g.add(rivet);
  }
  // mitre puis lame : dos droit, tranchant courbe jusqu'à la pointe
  const mitre = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.05), inox);
  mitre.position.x = 0.32;
  g.add(mitre);
  const s = new THREE.Shape();
  s.moveTo(0.34, 0.05);
  s.lineTo(0.84, 0.045);
  s.quadraticCurveTo(0.95, 0.035, 1.0, -0.01);
  s.quadraticCurveTo(0.84, -0.1, 0.6, -0.12);
  s.lineTo(0.34, -0.12);
  s.closePath();
  const lame = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false }), matiere(0xe8eef2, 0.45, 0.3));
  lame.position.z = -0.01;
  g.add(lame);
  return g;
}

function cocotte(): THREE.Group {
  const g = new THREE.Group();
  const email = matiere(0xb3261e, 0.1, 0.45), noir = matiere(0x1f1f22, 0.3, 0.6);
  // anse tenue en main, puis le corps
  const anse = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 5, 10, Math.PI), noir);
  anse.rotation.z = Math.PI / 2;
  anse.position.set(0.15, 0.08, 0);
  g.add(anse);
  g.add(barre(0, 0.16, 0.025, noir));
  const r = 0.41, cx = 1 - r;
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.95, 0.42, 14), email);
  corps.position.set(cx, -0.05, 0);
  g.add(corps);
  const couvercle = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 1.01, 0.07, 14), email);
  couvercle.position.set(cx, 0.2, 0);
  g.add(couvercle);
  const bouton = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.07, 8), noir);
  bouton.position.set(cx, 0.27, 0);
  g.add(bouton);
  return g;
}

/** Modèle d'une arme, à poser par position, angle (rotation z) et longueur (échelle). */
export function creerModeleArme(nom: NomArme): THREE.Group {
  const g = nom === "louche" ? louche() : nom === "couteau" ? couteau() : cocotte();
  g.name = "arme";
  return g;
}

/** Libère géométries et matériaux d'une arme. */
export function libererArme(g: THREE.Object3D): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });
}
