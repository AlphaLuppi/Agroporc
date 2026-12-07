/**
 * Accessoires de saison en 3D (bonnet, couronne de fleurs, chapeau de paille, feuille, chapeau de
 * sorcière), construits dans le code avec three et portés par les personnages 3D : le tigre du
 * thème Tigre (mère et petits, lib/tigre3d/scene.ts) et le coureur de l'easter egg « macron »
 * (lib/macron3d/scene.ts).
 *
 * Un accessoire est un enfant de l'os de la tête : il suit donc la course, les gestes, la chute
 * et le lasso sans rien calculer. Son socle est placé UNE fois, à partir de la pose de REPOS de
 * l'os dans le repère du modèle (indépendant de la pose courante) ; le placement de chaque
 * personnage (`PlacementAccessoire`) est exprimé dans ce repère (haut +Y, avant +Z), en unités du
 * modèle. Seule la pointe souple (bonnet, chapeau de sorcière) a un ressort, coupé avec
 * prefers-reduced-motion.
 *
 * Repère d'un accessoire construit : base posée sur le crâne au centre (origine), haut +Y,
 * avant +Z, largeur hors tout ≈ 1.
 */
import * as THREE from "three";
import type { GenreAccessoire } from "./config";
import { SAISONS, type IdSaison } from "./config";

export interface PlacementAccessoire {
  /** Point du crâne où pose la base de l'accessoire (repère du modèle). */
  point: readonly [number, number, number];
  /** Largeur de l'accessoire (unités du modèle). */
  taille: number;
  /** Inclinaison (rad) : tangage (+ = vers l'arrière), lacet, roulis (+ = penché vers la gauche du personnage). */
  tangage?: number;
  lacet?: number;
  roulis?: number;
  /**
   * Multiplicateur des couleurs (linéaires) : la scène du tigre éclaire très fort et sans
   * correction de tons, celle de Macron en ACES ; chacun règle le sien pour un rendu proche.
   */
  gain?: number;
}

/** Repos de l'os porteur dans le repère du modèle : position, rotation, échelle uniforme des os. */
export interface ReposOs {
  p: THREE.Vector3;
  q: THREE.Quaternion;
  s: number;
}

export interface PorteAccessoire {
  /** Met l'accessoire de la saison (null : aucun) ; ne reconstruit que si elle change. */
  saison(id: IdSaison | null): void;
  /** Ressort de la pointe (dt en s) ; à appeler à chaque image, après la pose des os. */
  animer(dt: number): void;
  /** Retire l'accessoire de l'os et libère sa géométrie et ses matériaux. */
  dispose(): void;
}

// ── Construction ─────────────────────────────────────────────────────────────

/** Matériau mat (Lambert) d'une couleur sRGB « #rrggbb », multipliée par `gain`. */
function matiere(hex: string, gain: number, mats: THREE.Material[]): THREE.MeshLambertMaterial {
  const c = new THREE.Color(hex);
  c.multiplyScalar(gain);
  const m = new THREE.MeshLambertMaterial({ color: c });
  mats.push(m);
  return m;
}

interface Construit {
  racine: THREE.Group;
  /** Partie souple (pointe du bonnet, du chapeau de sorcière) : son pivot porte le ressort. */
  pointe: THREE.Object3D | null;
  materiaux: THREE.Material[];
}

/** Bonnet du Père Noël : cône rouge qui retombe vers l'arrière, bordure duveteuse et pompon blancs. */
function bonnet([rouge, blanc, liseré]: readonly string[], gain: number): Construit {
  const mats: THREE.Material[] = [];
  const racine = new THREE.Group();
  const mRouge = matiere(rouge, gain, mats), mBlanc = matiere(blanc, gain, mats), mLisere = matiere(liseré, gain, mats);
  // Bordure : tore épais, un peu aplati.
  const bord = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.1, 10, 28), mBlanc);
  bord.rotation.x = Math.PI / 2;
  bord.scale.set(1, 1, 0.85);
  bord.position.y = 0.06;
  racine.add(bord);
  // Bas du cône (fixe), puis pointe articulée qui retombe vers l'arrière.
  const bas = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.37, 0.34, 20, 1, true), mRouge);
  bas.position.y = 0.26;
  racine.add(bas);
  const couvercle = new THREE.Mesh(new THREE.CircleGeometry(0.37, 20), mLisere);
  couvercle.rotation.x = -Math.PI / 2;
  couvercle.position.y = 0.08;
  racine.add(couvercle);
  const pivot = new THREE.Group();
  pivot.position.y = 0.42;
  pivot.rotation.x = -1.05; // vers l'arrière (-Z) : le bonnet retombe derrière la tête.
  racine.add(pivot);
  const haut = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 18, 1, true), mRouge);
  haut.position.y = 0.25;
  pivot.add(haut);
  const pompon = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 2), mBlanc);
  pompon.position.y = 0.52;
  pivot.add(pompon);
  return { racine, pointe: pivot, materiaux: mats };
}

/** Une fleur à cinq pétales (disques aplatis) et son cœur, tournée vers `normale`. */
function fleur(rayon: number, mPetale: THREE.Material, mCoeur: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const geoPetale = new THREE.SphereGeometry(rayon * 0.55, 8, 6);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    const p = new THREE.Mesh(geoPetale, mPetale);
    p.position.set(Math.cos(a) * rayon * 0.62, Math.sin(a) * rayon * 0.62, 0);
    p.scale.set(1, 1, 0.35);
    g.add(p);
  }
  const coeur = new THREE.Mesh(new THREE.SphereGeometry(rayon * 0.38, 8, 6), mCoeur);
  coeur.position.z = rayon * 0.12;
  g.add(coeur);
  return g;
}

/** Couronne de fleurs : anneau de feuillage, fleurs roses régulièrement réparties, plus grosses devant. */
function couronne([vert, rose, jaune]: readonly string[], gain: number): Construit {
  const mats: THREE.Material[] = [];
  const racine = new THREE.Group();
  const mVert = matiere(vert, gain, mats), mRose = matiere(rose, gain, mats), mJaune = matiere(jaune, gain, mats);
  const blanc = matiere("#fff6fa", gain, mats);
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 32), mVert);
  anneau.rotation.x = Math.PI / 2;
  anneau.position.y = 0.05;
  racine.add(anneau);
  const geoFeuille = new THREE.SphereGeometry(0.07, 6, 4);
  const n = 9;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const devant = Math.max(0, Math.cos(a)); // a = 0 : vers +Z, l'avant.
    const f = fleur(0.1 + 0.05 * devant, k % 3 === 1 ? blanc : mRose, mJaune);
    f.position.set(Math.sin(a) * 0.42, 0.09, Math.cos(a) * 0.42);
    // Fleur tournée vers l'extérieur et un peu vers le haut.
    f.lookAt(new THREE.Vector3(Math.sin(a) * 2, 0.9, Math.cos(a) * 2));
    racine.add(f);
    const feuille = new THREE.Mesh(geoFeuille, mVert);
    const b = a + Math.PI / n;
    feuille.position.set(Math.sin(b) * 0.43, 0.06, Math.cos(b) * 0.43);
    feuille.scale.set(1.6, 0.5, 0.9);
    feuille.rotation.y = b;
    racine.add(feuille);
  }
  return { racine, pointe: null, materiaux: mats };
}

/** Chapeau de paille : large bord légèrement relevé, calotte bombée, ruban rouge. */
function paille([paille_, ruban, tresse]: readonly string[], gain: number): Construit {
  const mats: THREE.Material[] = [];
  const racine = new THREE.Group();
  const mPaille = matiere(paille_, gain, mats), mRuban = matiere(ruban, gain, mats), mTresse = matiere(tresse, gain, mats);
  // Bord : profil de révolution (rayon, hauteur), un peu relevé au bout.
  // Bord tombant (plus bas au bout) : vu d'un peu au-dessus, on en voit le dessus tressé.
  const profilBord = [[0.2, 0.07], [0.32, 0.045], [0.44, 0.0], [0.52, -0.04], [0.52, -0.02], [0.44, 0.025], [0.32, 0.07], [0.2, 0.1]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const bord = new THREE.Mesh(new THREE.LatheGeometry(profilBord, 32), mPaille);
  racine.add(bord);
  const calotte = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mPaille);
  calotte.scale.set(1, 1.15, 1);
  calotte.position.y = 0.08;
  racine.add(calotte);
  const bande = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.245, 0.07, 24, 1, true), mRuban);
  bande.position.y = 0.12;
  racine.add(bande);
  // Tresse : anneau plus sombre au raccord du bord.
  const raccord = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.012, 6, 32), mTresse);
  raccord.rotation.x = Math.PI / 2;
  raccord.position.y = 0.065;
  racine.add(raccord);
  // Nœud du ruban sur le côté.
  const noeud = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mRuban);
  noeud.position.set(0.24, 0.12, -0.05);
  noeud.scale.set(0.6, 1, 1.4);
  racine.add(noeud);
  return { racine, pointe: null, materiaux: mats };
}

/** Feuille d'érable posée à plat sur la tête, sa tige vers l'arrière. */
function feuilleErable([orange, clair, tige]: readonly string[], gain: number): Construit {
  const mats: THREE.Material[] = [];
  const racine = new THREE.Group();
  const forme = new THREE.Shape();
  // Contour d'une feuille d'érable (5 lobes), dans le plan XY, pointe vers +Y.
  const pts: Array<[number, number]> = [
    [0, -0.22], [0.06, -0.14], [0.2, -0.18], [0.16, -0.06], [0.36, 0.04], [0.28, 0.08], [0.32, 0.2],
    [0.18, 0.16], [0.16, 0.3], [0.08, 0.22], [0, 0.42], [-0.08, 0.22], [-0.16, 0.3], [-0.18, 0.16],
    [-0.32, 0.2], [-0.28, 0.08], [-0.36, 0.04], [-0.16, -0.06], [-0.2, -0.18], [-0.06, -0.14],
  ];
  forme.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) forme.lineTo(x, y);
  forme.closePath();
  const geo = new THREE.ExtrudeGeometry(forme, { depth: 0.02, bevelEnabled: false });
  const mOrange = matiere(orange, gain, mats);
  mOrange.side = THREE.DoubleSide;
  const f = new THREE.Mesh(geo, mOrange);
  // Plantée sur le crâne, face tournée vers les côtés et pointe penchée vers l'arrière : les
  // personnages passent de profil, la feuille se lit ainsi de quel côté qu'ils courent. Les
  // nervures, plus claires, sont enfants de la feuille, contre ses deux faces.
  const pose = new THREE.Group();
  pose.rotation.set(-0.65, Math.PI / 2, 0);
  pose.position.set(0, 0.2, -0.04);
  racine.add(pose);
  pose.add(f);
  const mClair = matiere(clair, gain, mats);
  for (const a of [0, 0.95, -0.95, 1.7, -1.7]) {
    const l = a === 0 ? 0.5 : 0.26;
    const n = new THREE.Mesh(new THREE.BoxGeometry(0.016, l, 0.01), mClair);
    for (const z of [0.024, -0.004]) {
      const nn = n.clone();
      nn.position.set(-Math.sin(a) * l / 2, -0.12 + Math.cos(a) * l / 2 + (a === 0 ? 0 : 0.1), z);
      nn.rotation.z = a;
      pose.add(nn);
    }
  }
  // Tige, qui part du bas de la feuille.
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.18, 6), matiere(tige, gain, mats));
  t.position.set(0, -0.3, 0.01);
  pose.add(t);
  return { racine, pointe: null, materiaux: mats };
}

/** Chapeau de sorcière : large bord, cône haut dont la pointe plie vers l'arrière, ruban et boucle. */
function sorciere([violet, ruban, boucle]: readonly string[], gain: number): Construit {
  const mats: THREE.Material[] = [];
  const racine = new THREE.Group();
  const mViolet = matiere(violet, gain, mats), mRuban = matiere(ruban, gain, mats), mBoucle = matiere(boucle, gain, mats);
  mViolet.side = THREE.DoubleSide;
  const bord = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.025, 36), mViolet);
  bord.position.y = 0.03;
  racine.add(bord);
  const bas = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.26, 0.42, 24, 1, true), mViolet);
  bas.position.y = 0.25;
  racine.add(bas);
  const bande = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.262, 0.07, 24, 1, true), mRuban);
  bande.position.y = 0.09;
  racine.add(bande);
  const carre = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.02), mBoucle);
  carre.position.set(0, 0.09, 0.262);
  racine.add(carre);
  const pivot = new THREE.Group();
  pivot.position.y = 0.46;
  pivot.rotation.x = -0.55;
  racine.add(pivot);
  const pointe = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.42, 20, 1, true), mViolet);
  pointe.position.y = 0.2;
  pivot.add(pointe);
  return { racine, pointe: pivot, materiaux: mats };
}

const CONSTRUCTEURS: Record<GenreAccessoire, (couleurs: readonly string[], gain: number) => Construit> = {
  bonnet, couronne, paille, feuille: feuilleErable, sorciere,
};

// ── Port de l'accessoire ─────────────────────────────────────────────────────

/** Ressort de la pointe : raideur (s⁻²), amortissement (s⁻¹), part de l'accélération ressentie, débattement (rad). */
const RESSORT = { raideur: 140, amorti: 9, prise: 0.06, max: 0.45 };

/**
 * Pose un socle sur l'os `os` (dont `repos` est la pose de repos dans le repère du modèle) et y met
 * l'accessoire de la saison demandée. `souple` : la pointe réagit aux mouvements (ressort).
 */
export function creerPorteAccessoire(
  os: THREE.Object3D, repos: ReposOs, placement: PlacementAccessoire, souple = true,
): PorteAccessoire {
  const socle = new THREE.Group();
  socle.name = "accessoire-saison";
  const qInv = repos.q.clone().invert();
  const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(
    -(placement.tangage ?? 0), placement.lacet ?? 0, placement.roulis ?? 0, "YXZ",
  ));
  socle.position.set(...placement.point).sub(repos.p).applyQuaternion(qInv).divideScalar(repos.s);
  socle.quaternion.copy(qInv).multiply(orientation);
  socle.scale.setScalar(placement.taille / repos.s);
  os.add(socle);

  let actuel: IdSaison | null = null;
  let construit: Construit | null = null;
  // Ressort de la pointe : angles (x : avant/arrière, z : côtés), vitesses, repos.
  const angle = new THREE.Vector2(), vitesse = new THREE.Vector2();
  let repos0: THREE.Euler | null = null;
  const pos = new THREE.Vector3(), avant = new THREE.Vector3(), vit = new THREE.Vector3(), vitAvant = new THREE.Vector3();
  const acc = new THREE.Vector3(), qMonde = new THREE.Quaternion();
  let premier = true;

  const vider = () => {
    if (!construit) return;
    socle.remove(construit.racine);
    construit.racine.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
    for (const m of construit.materiaux) m.dispose();
    construit = null;
  };

  return {
    saison(id) {
      if (id === actuel) return;
      actuel = id;
      vider();
      if (!id) return;
      const { genre, couleurs } = SAISONS[id].accessoire;
      construit = CONSTRUCTEURS[genre](couleurs, placement.gain ?? 1);
      socle.add(construit.racine);
      repos0 = construit.pointe ? construit.pointe.rotation.clone() : null;
      angle.set(0, 0); vitesse.set(0, 0); premier = true;
    },
    animer(dt) {
      const pointe = construit?.pointe;
      if (!pointe || !repos0 || !souple || dt <= 0) return;
      // Image très espacée (onglet repris, scène gelée) : on repart de la position courante.
      if (dt > 0.1) premier = true;
      // Accélération du socle dans son propre repère : la pointe part dans l'autre sens.
      socle.getWorldPosition(pos);
      if (premier) { avant.copy(pos); vitAvant.set(0, 0, 0); premier = false; return; }
      vit.copy(pos).sub(avant).divideScalar(dt);
      acc.copy(vit).sub(vitAvant).divideScalar(dt);
      avant.copy(pos); vitAvant.copy(vit);
      socle.getWorldQuaternion(qMonde);
      acc.applyQuaternion(qMonde.invert());
      // Échelle : accélération en « tailles d'accessoire » par s².
      const k = RESSORT.prise / Math.max(1e-6, socle.getWorldScale(pos).x);
      const fx = -acc.z * k, fz = acc.x * k;
      vitesse.x += (fx - RESSORT.raideur * angle.x - RESSORT.amorti * vitesse.x) * dt;
      vitesse.y += (fz - RESSORT.raideur * angle.y - RESSORT.amorti * vitesse.y) * dt;
      angle.x = THREE.MathUtils.clamp(angle.x + vitesse.x * dt, -RESSORT.max, RESSORT.max);
      angle.y = THREE.MathUtils.clamp(angle.y + vitesse.y * dt, -RESSORT.max, RESSORT.max);
      pointe.rotation.set(repos0.x + angle.x, repos0.y, repos0.z + angle.y);
    },
    dispose() {
      vider();
      os.remove(socle);
    },
  };
}
