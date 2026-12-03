/**
 * Figures des persos (three). Chaque perso a un squelette filaire construit dans le code, posé par `anim.ts` (bras droit devant, gauche
 * derrière). Tous reçoivent un modèle plein (données de `peaux.ts`) : Macron celui du site (GLB par `chargerModele`, texturé, sans
 * éclairage), les cinq autres les modèles low poly du pack CC0 de Quaternius (`public/baston/`, `chargerModeleBaston`, facettes éclairées,
 * couleurs par matériau), posés par visée des os sur le squelette de `anim.ts` ; caches partagés, jamais libérés. Tant que le modèle n'est
 * pas là, ou s'il ne charge pas, la figure filaire reste seule avec ses accessoires ; modèle chargé, seuls restent l'arme, le halo de
 * Sylvain Durif et la cravate de Macron. Rendu seulement.
 */
import * as THREE from "three";
import { clone as clonerSquelette } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ARMES, type Joint, type P2, type Pose } from "./anim";
import { creerModeleArme, libererArme, type NomArme } from "./armes-modeles";
import { sansHalo } from "../fps/rendu";
import type { IdPerso } from "./persos/types";
import { PEAUX, type Chaine, type DefPeau } from "./peaux";

/** Couleurs des ports (FFA) et des équipes, lisibles sur le fond sombre du Palantir. */
export const COULEURS_PORTS = [0xff5a5a, 0x5aa8ff, 0xffd34d, 0x5aff8c, 0xd77bff, 0xff9d3d];

/** Segments du squelette : [de, vers, côté (−1 gauche derrière, 0 axe, 1 droite devant)]. */
const OS: [Joint, Joint, number][] = [
  ["bassin", "torse", 0], ["torse", "cou", 0], ["cou", "tete", 0],
  ["epauleD", "coudeD", 1], ["coudeD", "mainD", 1], ["epauleG", "coudeG", -1], ["coudeG", "mainG", -1],
  ["hancheD", "genouD", 1], ["genouD", "piedD", 1], ["hancheG", "genouG", -1], ["genouG", "piedG", -1],
];
const SEGMENTS_MAX = 96;

export interface EtatAffiche {
  x: number; y: number; dir: 1 | -1; frame: number; hauteur: number; intangible: boolean; visible: boolean;
  /** éclat blanc du perso (gel d'un coup reçu, charge d'un smash), 0..1 */
  flash: number;
}

/**
 * Chaîne à ressort (queue, cravate, cheveux, tablier, toque) : ses points vivent dans le repère du MONDE et rattrapent leur place de
 * repos avec du retard, elle traîne donc derrière le perso qui court, saute ou se fait éjecter. Un pas par frame logique.
 */
class ChaineRessort {
  private pts: { x: number; y: number; vx: number; vy: number }[] = [];
  private frame = -1;
  constructor(private n: number, private raideur: number, private poids: number) {}
  /** `ancre` et `repos(i)` (place de repos du point i, 1..n) dans le monde ; rend les points du monde, ancre comprise. */
  maj(frame: number, ancre: P2, repos: (i: number) => P2, longueur: number): P2[] {
    const saut = this.pts.length === 0 || Math.hypot(this.pts[0].x - repos(1).x, this.pts[0].y - repos(1).y) > longueur * this.n * 4;
    if (saut) this.pts = Array.from({ length: this.n }, (_, i) => ({ ...repos(i + 1), vx: 0, vy: 0 }));
    const pas = this.frame < 0 || saut ? 0 : Math.max(0, Math.min(3, frame - this.frame));
    this.frame = frame;
    for (let k = 0; k < pas; k++) {
      let prec = ancre;
      for (let i = 0; i < this.n; i++) {
        const p = this.pts[i], r = repos(i + 1), raide = this.raideur / (1 + i * 0.35);
        p.vx = (p.vx + (r.x - p.x) * raide) * 0.72; p.vy = (p.vy + (r.y - p.y) * raide - this.poids) * 0.72;
        p.x += p.vx; p.y += p.vy;
        // longueur du maillon tenue
        const dx = p.x - prec.x, dy = p.y - prec.y, d = Math.hypot(dx, dy) || 1;
        p.x = prec.x + (dx / d) * longueur; p.y = prec.y + (dy / d) * longueur;
        prec = p;
      }
    }
    return [ancre, ...this.pts.map((p) => ({ x: p.x, y: p.y }))];
  }
}

export interface FigurePerso {
  groupe: THREE.Group;
  poser(p: Pose, e: EtatAffiche): void;
  dispose(): void;
}

/** Nom d'os comparé sans le suffixe numérique ni le préfixe Mixamo (« mixamorig:Hips_3 » → « Hips »). */
const memeNom = (nom: string, cle: string) => nom.replace(/_\d+$/, "").replace(/^mixamorig:?/, "") === cle;
/** three retire les points des noms de nœuds (`PropertyBinding.sanitizeNodeName`) : « LowerLeg.R » devient « LowerLegR ». */
const sansPoint = (n: string) => n.replace(/[.\s\[\]:/]/g, "");

/** Peau GLB posée par visée des os. `charger` remplace le chargement par url (tests). */
export class Peau {
  racine = new THREE.Group();
  private os = new Map<string, THREE.Bone>();
  private repos = new Map<THREE.Bone, THREE.Quaternion>();
  private reposP = new Map<THREE.Bone, THREE.Vector3>();
  pret = false;
  private echelle = 1;
  private mats: (THREE.MeshBasicMaterial | THREE.MeshStandardMaterial)[] = [];
  private bases: THREE.Color[] = [];
  private blanc = new THREE.Color(2.4, 2.4, 2.4);
  /** ensemble chargé : `pret` passe à vrai (tests) */
  charge: Promise<void>;
  constructor(private def: DefPeau, parent: THREE.Group, couleur: number, chargeur?: Promise<THREE.Object3D>) {
    const charger: Promise<THREE.Object3D> = chargeur ?? (def.url.startsWith("/baston/")
      ? import("./modeles").then((m) => m.chargerModeleBaston(def.url))
      : import("../macron3d/modele").then((m) => m.chargerModele()).then((m) => m.scene));
    this.charge = charger.then((scene) => {
      const copie = clonerSquelette(scene);
      // le pack Quaternius garde ses nœuds dans une pose d'animation : on repart de la pose de liaison
      copie.traverse((o) => { const sk = o as THREE.SkinnedMesh; if (sk.isSkinnedMesh) sk.skeleton.pose(); });
      const caches = new Set(def.caches ?? []);
      copie.traverse((o) => {
        if ((o as THREE.Bone).isBone) {
          const b = o as THREE.Bone;
          this.os.set(b.name, b);
          this.repos.set(b, b.quaternion.clone());
          this.reposP.set(b, b.position.clone());
        }
        const sk = o as THREE.SkinnedMesh;
        if (sk.isSkinnedMesh) {
          sk.frustumCulled = false;
          const origine = (Array.isArray(sk.material) ? sk.material[0] : sk.material) as THREE.MeshStandardMaterial;
          if (caches.has(origine.name)) { sk.visible = false; return; }
          // teinte de la couleur du joueur, légère (deux joueurs du même perso se distinguent) ; opaque et hors du halo du bloom
          const propre = def.couleurs?.[origine.name];
          // (pack : teinte plus marquée, sinon deux clones du même perso se confondent sur un costume sombre)
          const teinte = new THREE.Color(0xffffff).lerp(new THREE.Color(couleur), def.eclaire ? 0.38 : 0.22);
          if (propre !== undefined) teinte.multiply(new THREE.Color(propre));
          else if (!origine.map && origine.color) teinte.multiply(origine.color);
          // modèle du site (Macron) : texture d'origine sans éclairage ; pack : facettes éclairées
          const mat: THREE.MeshBasicMaterial | THREE.MeshStandardMaterial = def.eclaire
            ? new THREE.MeshStandardMaterial({ color: teinte, flatShading: true, roughness: 1, metalness: 0 })
            : new THREE.MeshBasicMaterial({ map: origine.map ?? null, color: teinte });
          sansHalo(mat);
          this.bases.push(mat.color.clone());
          this.mats.push(mat);
          sk.material = mat;
        }
      });
      for (const [nom, k] of Object.entries(def.etire ?? {})) { const b = this.trouver(nom); if (b) b.scale.y *= k; }
      this.racine.add(copie);
      parent.add(this.racine);
      this.pret = !!this.trouver(def.bassin) && !!this.trouver(def.tete);
    }).catch(() => { this.pret = false; });
  }
  private trouver(cle: string): THREE.Bone | undefined {
    const direct = this.os.get(cle) ?? this.os.get(sansPoint(cle));
    if (direct) return direct;
    for (const [n, b] of this.os) if (memeNom(n, cle)) return b;
    return undefined;
  }
  private estDescendant(b: THREE.Object3D, ancetre: THREE.Object3D): boolean {
    for (let o = b.parent; o; o = o.parent) if (o === ancetre) return true;
    return false;
  }
  /** Place l'os à une position du monde, dans le repère de son parent. */
  private placerMonde(b: THREE.Bone, p: THREE.Vector3): void {
    const parent = b.parent ?? this.racine;
    parent.updateWorldMatrix(true, false);
    b.position.copy(parent.worldToLocal(p.clone()));
    b.updateWorldMatrix(false, true);
  }
  private monde(b: THREE.Bone): THREE.Vector3 { b.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); }
  /** Oriente l'os pour que le segment os → enfant prenne la direction `cible` (monde, normée). */
  private viser(os: THREE.Bone, enfant: THREE.Bone, cible: THREE.Vector3): void {
    const reposDir = this.monde(enfant).sub(this.monde(os)).normalize();
    const mondeQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion();
    os.getWorldQuaternion(mondeQ);
    mondeQ.premultiply(new THREE.Quaternion().setFromUnitVectors(reposDir, cible));
    (os.parent ?? this.racine).getWorldQuaternion(parentQ);
    os.quaternion.copy(parentQ.invert().multiply(mondeQ));
    os.updateWorldMatrix(false, true);
  }
  /**
   * Pose la peau dans le repère du MONDE (pas sous le groupe miroir du perso : une échelle négative fausse les quaternions).
   * Le modèle n'a pas les proportions du squelette de `anim.ts` : il est mis à l'échelle sur sa hauteur totale (jambes + buste), son
   * bassin est remonté ou descendu d'autant que ses jambes sont plus longues ou plus courtes, et bras et jambes sont résolus par une
   * cinématique inverse à deux os avec SES longueurs vers les mains et les pieds de la pose : les pieds sont posés sur le sol, jamais
   * dessous, et les mains sont là où la pose les met (arme, hitbox).
   */
  poser(p: Pose, e: EtatAffiche, H: number): void {
    if (!this.pret) return;
    for (const [b, q] of this.repos) b.quaternion.copy(q);
    for (const [b, p0] of this.reposP) b.position.copy(p0);
    const r = this.racine;
    r.position.set(0, 0, 0); r.quaternion.identity(); r.scale.setScalar(1);
    r.updateWorldMatrix(true, true);
    const bassin = this.trouver(this.def.bassin)!, tete = this.trouver(this.def.tete)!;
    // mesures au repos : buste (bassin → tête), jambe (hanche → genou → pied), hauteur de la cheville
    const hRepos = this.monde(bassin).distanceTo(this.monde(tete));
    const cuisse = this.def.chaines.find((c) => c.vers === "genouD"), tibia = this.def.chaines.find((c) => c.vers === "piedD");
    const oc = cuisse && this.trouver(cuisse.os), og = tibia && this.trouver(tibia.os), op = tibia && this.trouver(tibia.enfant);
    const jambe = oc && og && op ? this.monde(oc).distanceTo(this.monde(og)) + this.monde(og).distanceTo(this.monde(op)) : hRepos;
    this.echelle = hRepos + jambe > 1e-6 ? (0.97 * H) / (hRepos + jambe) : 1;
    const semelle = this.def.debout || !op ? 0.04 * H : Math.min(0.08 * H, Math.max(0, this.monde(op).y * this.echelle));
    r.scale.setScalar(this.echelle);
    r.updateWorldMatrix(true, true);
    // orientation : le corps suit le buste de la pose (du bassin au cou : il penche, culbute et se couche avec elle), le ventre tourné
    // vers l'adversaire. Le tigre se dresse : son échine (pattes arrière → pattes avant) prend la place du buste.
    const bx = (p.j.cou.x - p.j.bassin.x) * e.dir, by = p.j.cou.y - p.j.bassin.y, bn = Math.hypot(bx, by) || 1;
    const buste = new THREE.Vector3(bx / bn, by / bn, 0);
    if (this.def.debout) {
      const moy = (noms: string[]) => noms.map((n) => this.trouver(n)).filter((b): b is THREE.Bone => !!b)
        .reduce((s, b) => s.add(this.monde(b)), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, noms.length));
      const arriere = moy(this.def.debout.arriere), avant = moy(this.def.debout.avant);
      const axe = avant.clone().sub(arriere).normalize();
      // ventre au repos : des épaules et des hanches vers les quatre pattes
      const pattes = moy(this.def.debout.pattes).sub(avant.clone().add(arriere).multiplyScalar(0.5));
      const q1 = new THREE.Quaternion().setFromUnitVectors(axe, buste);
      const ventre = pattes.applyQuaternion(q1);
      ventre.addScaledVector(buste, -ventre.dot(buste)).normalize();
      // le ventre vise devant le perso, perpendiculaire au buste dans le plan du jeu
      const devant = new THREE.Vector3(buste.y * e.dir, -buste.x * e.dir, 0);
      const tour = Math.atan2(buste.dot(new THREE.Vector3().crossVectors(ventre, devant)), ventre.dot(devant));
      r.quaternion.copy(q1).premultiply(new THREE.Quaternion().setFromAxisAngle(buste, tour));
    } else {
      r.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      r.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), buste));
    }
    r.updateWorldMatrix(true, true);
    const versMonde = (j: P2, z = 0) => new THREE.Vector3(e.x + j.x * e.dir, e.y + j.y, z);
    // bassin : à la hauteur de la pose, corrigée du rapport entre la jambe du modèle et celle de la pose (0,5 H), depuis le pied le plus bas
    const k = (jambe * this.echelle) / (0.5 * H), bas = Math.min(p.j.piedD.y, p.j.piedG.y);
    const cibleBassin = versMonde({ x: p.j.bassin.x, y: bas + (p.j.bassin.y - bas) * k + semelle });
    r.position.copy(cibleBassin.sub(this.monde(bassin)));
    r.updateWorldMatrix(true, true);
    const faites = new Set<Chaine>();
    for (const haut of this.def.chaines) {
      // membre à deux os (bras, jambe) : cinématique inverse vers la main ou le pied de la pose
      const bas2 = this.def.chaines.find((c) => c.de === haut.vers && (c.vers.startsWith("main") || c.vers.startsWith("pied")));
      if (!bas2 || faites.has(haut)) continue;
      const o1 = this.trouver(haut.os), o2 = this.trouver(bas2.os), o3 = this.trouver(bas2.enfant);
      if (!o1 || !o2 || !o3) continue;
      faites.add(haut); faites.add(bas2);
      const z = haut.z * 0.08 * H, jambeIk = bas2.vers.startsWith("pied");
      const o = this.monde(o1), l1 = o.distanceTo(this.monde(o2)), l2 = this.monde(o2).distanceTo(this.monde(o3));
      const t = versMonde(p.j[bas2.vers], z);
      if (jambeIk) t.y += semelle;
      const d = t.clone().sub(o), n = d.length() || 1e-6, u = d.clone().multiplyScalar(1 / n);
      const dist = Math.max(Math.abs(l1 - l2) + 1e-4, Math.min((l1 + l2) * 0.999, n));
      const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
      // le coude ou le genou plie du côté où la pose le plie
      const perp = new THREE.Vector3(-u.y, u.x, 0);
      if (perp.lengthSq() < 1e-9) perp.set(1, 0, 0); else perp.normalize();
      const milieu = versMonde(p.j[haut.vers], z).sub(versMonde(p.j[haut.de], z));
      const cote = milieu.dot(perp) >= 0 ? 1 : -1;
      const genou = o.clone().addScaledVector(u, a).addScaledVector(perp, h * cote);
      // bout du membre hors de la chaîne (pieds du pack Quaternius, rattachés à la racine) : il ne suit pas la cuisse, on le fait suivre
      // avant de viser le tibia, sinon la visée part d'une direction fausse dès que le genou plie
      const detache = !this.estDescendant(o3, o2);
      const decalage = detache ? o2.worldToLocal(this.monde(o3)) : null;
      this.viser(o1, o2, genou.sub(o).normalize());
      if (decalage) this.placerMonde(o3, o2.localToWorld(decalage));
      const o2m = this.monde(o2);
      const dir3 = t.sub(o2m).normalize();
      this.viser(o2, o3, dir3);
      // puis posé au bout du tibia
      if (detache) this.placerMonde(o3, o2m.addScaledVector(dir3, l2));
    }
    for (const c of this.def.chaines) {
      if (faites.has(c)) continue;
      const os = this.trouver(c.os), enfant = this.trouver(c.enfant);
      if (!os || !enfant) continue;
      const cible = versMonde(p.j[c.vers], c.z * 0.08 * H).sub(versMonde(p.j[c.de], c.z * 0.08 * H));
      if (cible.lengthSq() < 1e-9) continue;
      this.viser(os, enfant, cible.normalize());
    }
    // coup qui tourne sur lui-même : tout le modèle pivote autour de la verticale qui passe par les pieds du perso
    if (p.tour) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.tour);
      const pivot = new THREE.Vector3(e.x, 0, 0);
      r.position.sub(pivot).applyQuaternion(q).add(pivot);
      r.quaternion.premultiply(q);
      r.updateWorldMatrix(true, true);
    }
  }
  set visible(v: boolean) { this.racine.visible = v; }
  /** Transparence (intangibilité qui clignote), 1 = opaque. */
  opacite(v: number): void {
    for (const m of this.mats) { const t = v < 1; if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; } m.opacity = v; }
  }
  /** Éclat blanc (coup reçu, charge). */
  flash(k: number): void { this.mats.forEach((m, i) => m.color.copy(this.bases[i]).multiplyScalar(1 + 1.6 * k).lerp(this.blanc, k * 0.3)); }
  /** Libère les matériaux de la peau (les textures restent au modèle partagé). */
  dispose(): void { for (const m of this.mats) m.dispose(); this.racine.removeFromParent(); }
}

/** `filaireSeul` : sans modèle plein (atelier d'animation). */
export function creerFigure(perso: IdPerso, couleur: number, parent: THREE.Object3D, filaireSeul = false): FigurePerso {
  const groupe = new THREE.Group();
  parent.add(groupe);
  const pos = new Float32Array(SEGMENTS_MAX * 6);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color: couleur, transparent: true, opacity: 1 });
  const lignes = new THREE.LineSegments(geo, mat);
  lignes.frustumCulled = false;
  const corps = new THREE.Group();
  corps.add(lignes);
  groupe.add(corps);
  const defPeau = PEAUX[perso];
  const peau = defPeau && !filaireSeul ? new Peau(defPeau, parent as THREE.Group, couleur) : null;

  const teinte = new THREE.Color(couleur), blanc = new THREE.Color(0xffffff);
  // vraie arme en main (louche, couteau, cocotte)
  const defArme = ARMES[perso];
  const arme = defArme ? creerModeleArme(defArme.nom as NomArme) : null;
  const matsArme: THREE.MeshStandardMaterial[] = [];
  if (arme) { arme.visible = false; groupe.add(arme); arme.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) matsArme.push(m.material as THREE.MeshStandardMaterial); }); }
  // accessoires à ressort
  const cravate = new ChaineRessort(3, 0.4, 0.05), tablier = new ChaineRessort(2, 0.4, 0.05);
  const toque = new ChaineRessort(1, 0.35, 0), meches = [new ChaineRessort(3, 0.3, 0.05), new ChaineRessort(3, 0.24, 0.05), new ChaineRessort(3, 0.36, 0.05)];

  let n = 0;
  const seg = (a: P2, b: P2, za = 0, zb = za) => {
    if (n >= SEGMENTS_MAX) return;
    pos.set([a.x, a.y, za, b.x, b.y, zb], n * 6);
    n++;
  };
  const cercle = (c: P2, r: number, z = 0, k = 10) => {
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2, b = ((i + 1) / k) * Math.PI * 2;
      seg({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r }, { x: c.x + Math.cos(b) * r, y: c.y + Math.sin(b) * r }, z);
    }
  };

  return {
    groupe,
    poser(p, e) {
      groupe.visible = e.visible;
      if (peau && !e.visible) peau.visible = false;
      if (!e.visible) return;
      groupe.position.set(e.x, e.y, 0);
      groupe.scale.set(e.dir, 1, 1);
      groupe.rotation.y = p.tour ?? 0;
      mat.opacity = e.intangible && Math.floor(e.frame / 3) % 2 === 0 ? 0.45 : 1;
      peau?.opacite(mat.opacity);
      const H = e.hauteur;
      const avecPeau = !!peau?.pret;
      n = 0;
      if (!avecPeau) {
        for (const [a, b, cote] of OS) seg(p.j[a], p.j[b], cote * 0.08 * H);
        cercle(p.j.tete, 0.07 * H);
      }
      mat.color.copy(teinte).lerp(blanc, e.flash);
      peau?.flash(e.flash);
      const t = p.j.tete, cou = p.j.cou;
      const z0 = 0.09 * H;
      // repère du perso ↔ monde (le groupe est en miroir quand le perso regarde à gauche)
      const monde = (q: P2): P2 => ({ x: e.x + q.x * e.dir, y: e.y + q.y });
      const local = (q: P2): P2 => ({ x: (q.x - e.x) * e.dir, y: q.y - e.y });
      /** Chaîne dessinée depuis `ancre` (repère du perso), au repos dans la direction (dx, dy) par maillon. */
      const chaine = (c: ChaineRessort, ancre: P2, dx: number, dy: number, z: number, courbe = 0): P2[] => {
        const l = Math.hypot(dx, dy);
        const pts = c.maj(e.frame, monde(ancre), (i) => monde({ x: ancre.x + dx * i, y: ancre.y + dy * i + courbe * i * i }), l).map(local);
        for (let i = 0; i < pts.length - 1; i++) seg(pts[i], pts[i + 1], z);
        return pts;
      };
      // buste du perso : direction du bassin vers le cou (les accessoires suivent le corps qui penche ou culbute)
      const hx = cou.x - p.j.bassin.x, hy = cou.y - p.j.bassin.y, hn = Math.hypot(hx, hy) || 1, ux = hx / hn, uy = hy / hn;
      switch (perso) {
        case "elsa":
          if (avecPeau) break;
          // tablier : pend devant le bassin
          seg(p.j.torse, { x: p.j.bassin.x + 0.05 * H, y: p.j.bassin.y }, z0);
          chaine(tablier, { x: p.j.bassin.x + 0.05 * H, y: p.j.bassin.y }, 0.012 * H, -0.085 * H, z0);
          break;
        case "mijote": case "trefle": {
          if (avecPeau) break; // le modèle de La Mijote porte sa toque ; celui du Trèfle a ses cheveux et le liseré vert
          // toque : sa base tient à la tête, son sommet bouffant penche avec du retard
          const haut = perso === "mijote" ? 0.16 * H : 0.1 * H;
          const base = { x: t.x + ux * 0.06 * H, y: t.y + uy * 0.06 * H };
          const [, sommet] = toque.maj(e.frame, monde(base), () => monde({ x: base.x + ux * haut, y: base.y + uy * haut }), haut).map(local);
          const nx = -uy * 0.06 * H, ny = ux * 0.06 * H;
          seg({ x: base.x - nx, y: base.y - ny }, { x: sommet.x - nx, y: sommet.y - ny });
          seg({ x: base.x + nx, y: base.y + ny }, { x: sommet.x + nx, y: sommet.y + ny });
          seg({ x: base.x - nx, y: base.y - ny }, { x: base.x + nx, y: base.y + ny });
          cercle(sommet, 0.08 * H, 0, 8);
          break;
        }
        case "durif": {
          // cheveux longs et barbe : trois mèches à ressort, halo au-dessus de la tête
          if (!avecPeau) {
            const dos = { x: t.x - 0.05 * H, y: t.y + 0.03 * H };
            chaine(meches[0], dos, -0.02 * H, -0.075 * H, -z0);
            chaine(meches[1], { x: dos.x + 0.025 * H, y: dos.y + 0.02 * H }, -0.03 * H, -0.08 * H, -z0);
            chaine(meches[2], { x: t.x + 0.03 * H, y: t.y - 0.05 * H }, 0.004 * H, -0.045 * H, z0);
          }
          const pouls = 1 + Math.sin(e.frame * 0.08) * 0.06;
          cercle({ x: t.x + ux * 0.14 * H, y: t.y + uy * 0.14 * H }, 0.09 * H * pouls, 0, 14);
          break;
        }
        case "macron":
          // cravate : flotte derrière lui quand il court
          chaine(cravate, { x: cou.x + 0.02 * H, y: cou.y - 0.02 * H }, 0.01 * H, -0.075 * H, z0);
          break;
      }
      if (arme) {
        arme.visible = !!p.arme;
        if (p.arme) {
          arme.position.set(p.arme.x, p.arme.y, z0);
          arme.rotation.z = p.arme.angle;
          arme.scale.setScalar(p.arme.longueur);
          for (const m of matsArme) { m.emissive.setRGB(e.flash * 0.7, e.flash * 0.7, e.flash * 0.7); m.opacity = mat.opacity; m.transparent = mat.opacity < 1; }
        }
      }
      geo.setDrawRange(0, n * 2);
      geo.attributes.position.needsUpdate = true;
      if (peau) {
        peau.visible = avecPeau && e.visible;
        if (avecPeau) peau.poser(p, e, H);
      }
    },
    dispose() {
      geo.dispose();
      mat.dispose();
      if (arme) libererArme(arme);
      peau?.dispose();
      groupe.removeFromParent();
    },
  };
}
