/**
 * Accessoire de saison porté par le tigre (thème Tigre) : un petit maillage construit dans le code
 * (couronne de fleurs, chapeau de paille, feuille, chapeau de sorcière) rattaché à
 * l'os de la TÊTE de chaque tigre — il suit donc toutes les animations (course, bond, demi-tour…),
 * comme la batte suit la patte (lib/tigre3d/batte-maillage.ts).
 *
 * Placement à chaque image façon batte : on calcule la matrice MONDE voulue (posée sur le haut de
 * la tête, orientée vers le museau, inclinée avec la tête) puis on la convertit en matrice locale de
 * l'os. La taille et les décalages sont exprimés en « unités de tête » (longueur du museau), donc
 * tout s'adapte à la mère comme aux petits sans calcul d'échelle.
 *
 * Le bonnet de Noël a son propre module (lib/bonnet-noel.ts, forme dans lib/tigre3d/bonnet-noel.ts) : ajusté au crâne et souple.
 *
 * Pour ajouter une saison : un cas dans `construire` ci-dessous. Rien d'autre.
 */
import * as THREE from "three";
import type { SaisonId } from "../saisons";
import type { Tigre } from "./modele";
import { squelette } from "./squelette";
import type { BonnetNoel } from "../bonnet-noel";
import { creerBonnetNoel } from "./bonnet-noel";

/** Taille du chapeau et décalages, en multiples de la longueur du museau (dist tête → bout du museau). */
const TAILLE = 2.0;
const DECAL_HAUT = 0.62;
const DECAL_AVANT = 0.18;

/** Matériau Lambert : la scène du tigre éclaire fort (ambiance 2,1 + soleil 2,6), donc teintes modérées. */
function mat(hex: number): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ color: new THREE.Color(hex) });
}

/** Saisons dont l'accessoire est un maillage rigide construit ici. */
type SaisonRigide = Exclude<SaisonId, "noel">;

/** Un modèle d'accessoire : le groupe « patron » (cloné par tigre) et ses ressources à libérer. */
interface Modele {
  saison: SaisonRigide;
  patron: THREE.Group;
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
}

/**
 * Construit le patron d'un accessoire dans son repère canonique : origine au contact du crâne,
 * +Y vers le haut, +Z vers le museau, hauteur ≈ 1 unité.
 */
function construire(saison: SaisonRigide): Modele {
  const g = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const ajouter = (geo: THREE.BufferGeometry, materiau: THREE.Material, place: (m: THREE.Mesh) => void) => {
    geos.push(geo);
    mats.push(materiau);
    const m = new THREE.Mesh(geo, materiau);
    place(m);
    g.add(m);
  };

  switch (saison) {
    case "printemps": {
      // Couronne de fleurs : anneau vert + fleurettes roses tout autour.
      const vert = mat(0x3f7d2e);
      const anneau = new THREE.TorusGeometry(0.46, 0.07, 10, 28);
      ajouter(anneau, vert, (m) => {
        m.position.y = 0.1;
        m.rotation.x = Math.PI / 2;
      });
      const rose = mat(0xd85f94);
      const coeur = mat(0xe8c23a);
      const nFleurs = 7;
      for (let k = 0; k < nFleurs; k++) {
        const a = (k / nFleurs) * Math.PI * 2;
        const cx = Math.cos(a) * 0.46;
        const cz = Math.sin(a) * 0.46;
        // Cinq pétales + un cœur par fleur.
        for (let p = 0; p < 5; p++) {
          const pa = (p / 5) * Math.PI * 2;
          const petale = new THREE.SphereGeometry(0.1, 8, 8);
          ajouter(petale, rose, (m) => {
            m.position.set(cx + Math.cos(pa) * 0.09, 0.2, cz + Math.sin(pa) * 0.09);
            m.scale.set(1, 0.5, 1);
          });
        }
        const centre = new THREE.SphereGeometry(0.07, 8, 8);
        ajouter(centre, coeur, (m) => m.position.set(cx, 0.24, cz));
      }
      break;
    }
    case "ete": {
      // Chapeau de paille : large bord plat + petite calotte + ruban.
      const paille = mat(0xb9962f);
      const bord = new THREE.CylinderGeometry(0.95, 0.95, 0.06, 28);
      ajouter(bord, paille, (m) => (m.position.y = 0.14));
      const calotte = new THREE.CylinderGeometry(0.4, 0.46, 0.34, 24);
      ajouter(calotte, paille, (m) => (m.position.y = 0.31));
      const ruban = new THREE.TorusGeometry(0.42, 0.05, 10, 24);
      ajouter(ruban, mat(0x8a3b1b), (m) => {
        m.position.y = 0.24;
        m.rotation.x = Math.PI / 2;
      });
      break;
    }
    case "automne": {
      // Une feuille d'automne posée de travers sur la tête : lame dorée aplatie (contraste avec le
      // pelage orange), posée en biais comme si elle venait de tomber, + une tige brune.
      const feuille = mat(0xd49a1a);
      // Deux lobes qui se chevauchent pour une silhouette de feuille plutôt qu'une bille.
      const lameAvant = new THREE.SphereGeometry(0.5, 14, 10);
      ajouter(lameAvant, feuille, (m) => {
        m.position.set(0.05, 0.2, 0.18);
        m.scale.set(0.7, 0.1, 1.15); // très aplatie, allongée vers le museau
        m.rotation.set(-0.3, 0, 0.35); // posée de travers
      });
      const lameArriere = new THREE.SphereGeometry(0.34, 12, 9);
      ajouter(lameArriere, mat(0xb8661a), (m) => {
        m.position.set(-0.12, 0.17, -0.2);
        m.scale.set(0.8, 0.1, 1.0);
        m.rotation.set(-0.3, 0, 0.35);
      });
      const tige = new THREE.CylinderGeometry(0.035, 0.035, 0.5, 6);
      ajouter(tige, mat(0x6e4a22), (m) => {
        m.position.set(-0.26, 0.14, -0.5);
        m.rotation.set(1.0, 0, 0.35);
      });
      break;
    }
    case "halloween": {
      // Chapeau de sorcière : grand bord + cône noir haut, pointe courbée, ruban violet.
      const noir = mat(0x241a30);
      const bord = new THREE.CylinderGeometry(0.98, 0.98, 0.05, 28);
      ajouter(bord, noir, (m) => (m.position.y = 0.12));
      const cone = new THREE.ConeGeometry(0.46, 1.3, 22);
      ajouter(cone, noir, (m) => {
        m.position.set(0, 0.78, -0.05);
        m.rotation.x = -0.18;
      });
      const pointe = new THREE.ConeGeometry(0.16, 0.5, 16);
      ajouter(pointe, noir, (m) => {
        m.position.set(0, 1.35, -0.34);
        m.rotation.x = -0.9;
      });
      const ruban = new THREE.TorusGeometry(0.47, 0.07, 10, 24);
      ajouter(ruban, mat(0x7a3fae), (m) => {
        m.position.y = 0.18;
        m.rotation.x = Math.PI / 2;
      });
      break;
    }
  }

  g.matrixAutoUpdate = false;
  for (const m of g.children) m.updateMatrix();
  return { saison, patron: g, geos, mats };
}

export interface AccessoireSaison {
  /**
   * Pose (ou met à jour) l'accessoire sur la tête d'un tigre pour l'image courante. `saison` null le
   * cache. À appeler après que la pose du tigre est posée sur ses os (comme la batte). `temps` :
   * horloge du tigre (s) ; `origine` : abscisse absolue de l'origine de la scène (m) ; `angle` :
   * rotation du canvas (lasso). Ils font vivre la pointe du bonnet de Noël.
   */
  maj(t: Tigre, saison: SaisonId | null, temps: number, origine: number, angle: number): void;
  /** Point le plus haut du bonnet de Noël (scène), null sans lui : la bulle passe au-dessus. */
  sommet(t: Tigre): THREE.Vector3 | null;
  dispose(): void;
}

export function creerAccessoireSaison(): AccessoireSaison {
  const sq = squelette();
  let modele: Modele | null = null;
  let bonnet: BonnetNoel | null = null;
  const teteDe = (t: Tigre) => t.os[sq.i.tete];
  const parTigre = new Map<Tigre, THREE.Group>();

  const vTete = new THREE.Vector3();
  const vBout = new THREE.Vector3();
  const forward = new THREE.Vector3();
  const right = new THREE.Vector3();
  const up = new THREE.Vector3();
  const HAUT = new THREE.Vector3(0, 1, 0);
  const anchor = new THREE.Vector3();
  const base = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const monde = new THREE.Matrix4();
  const inv = new THREE.Matrix4();
  const echelle = new THREE.Vector3();

  const libererModele = () => {
    if (!modele) return;
    for (const [, grp] of parTigre) grp.removeFromParent();
    parTigre.clear();
    for (const g of modele.geos) g.dispose();
    for (const m of modele.mats) m.dispose();
    modele = null;
  };

  const chapeauDe = (t: Tigre): THREE.Group => {
    let grp = parTigre.get(t);
    if (!grp && modele) {
      grp = modele.patron.clone(true);
      grp.matrixAutoUpdate = false;
      parTigre.set(t, grp);
    }
    return grp!;
  };

  return {
    maj(t, saison, temps, origine, angle) {
      if (saison === "noel") {
        libererModele();
        bonnet ??= creerBonnetNoel();
        bonnet.maj(teteDe(t), temps, origine, angle);
        return;
      }
      bonnet?.cacher(teteDe(t));
      // Hors saison : cacher l'accessoire éventuel et sortir.
      if (!saison) {
        const grp = parTigre.get(t);
        if (grp) grp.visible = false;
        return;
      }
      // Changement de saison : reconstruire le patron (et donc les clones).
      if (!modele || modele.saison !== saison) {
        libererModele();
        modele = construire(saison);
      }
      const grp = chapeauDe(t);
      const osTete = t.os[sq.i.tete];
      if (grp.parent !== osTete) osTete.add(grp);
      grp.visible = true;

      // Repère de la tête à partir de deux os : museau (forward) et haut (incline avec la tête).
      t.groupe.updateMatrixWorld(true);
      osTete.getWorldPosition(vTete);
      t.os[sq.i.bout_tete].getWorldPosition(vBout);
      forward.copy(vBout).sub(vTete);
      const dist = forward.length() || 0.1;
      forward.multiplyScalar(1 / dist);
      right.copy(HAUT).cross(forward);
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0); // museau quasi vertical : repli
      right.normalize();
      up.copy(forward).cross(right).normalize();
      // Point d'ancrage : au-dessus de la tête, un peu vers le museau.
      anchor.copy(vTete).addScaledVector(up, DECAL_HAUT * dist).addScaledVector(forward, DECAL_AVANT * dist);
      base.makeBasis(right, up, forward);
      q.setFromRotationMatrix(base);
      const s = TAILLE * dist;
      monde.compose(anchor, q, echelle.set(s, s, s));
      // Enfant de l'os : matrice locale = (monde de l'os)⁻¹ · monde voulu.
      inv.copy(osTete.matrixWorld).invert();
      grp.matrix.multiplyMatrices(inv, monde);
      grp.matrixWorldNeedsUpdate = true;
    },
    sommet: (t) => bonnet?.sommet(teteDe(t)) ?? null,
    dispose() {
      libererModele();
      bonnet?.dispose();
      bonnet = null;
    },
  };
}
