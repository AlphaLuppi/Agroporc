/**
 * Figures des persos (three). Chaque perso a un squelette filaire construit dans le code, posé par `anim.ts` (bras droit devant, gauche
 * derrière) avec ses accessoires : oreilles et queue à ressort du Tigre, louche et tablier d'Elsa, toque et cocotte du chef de La Mijote,
 * cheveux, barbe, tenue blanche et halo de Sylvain Durif, toque et couteau du chef du Trèfle, cravate de Macron. Le Tigre et Macron
 * reçoivent en plus les modèles du site (GLB par `chargerModele`, cache partagé, jamais `libererModele`) posés par visée des os sur le
 * squelette de `anim.ts` ; tant que le GLB n'est pas là, ou s'il ne charge pas, la figure filaire reste seule. Rendu seulement.
 */
import * as THREE from "three";
import { clone as clonerSquelette } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { Joint, P2, Pose } from "./anim";
import type { IdPerso } from "./persos/types";

/** Couleurs des ports (FFA) et des équipes, lisibles sur le fond sombre du Palantir. */
export const COULEURS_PORTS = [0xff5a5a, 0x5aa8ff, 0xffd34d, 0x5aff8c, 0xd77bff, 0xff9d3d];

/** Segments du squelette : [de, vers, côté (−1 gauche derrière, 0 axe, 1 droite devant)]. */
const OS: [Joint, Joint, number][] = [
  ["bassin", "torse", 0], ["torse", "cou", 0], ["cou", "tete", 0],
  ["epauleD", "coudeD", 1], ["coudeD", "mainD", 1], ["epauleG", "coudeG", -1], ["coudeG", "mainG", -1],
  ["hancheD", "genouD", 1], ["genouD", "piedD", 1], ["hancheG", "genouG", -1], ["genouG", "piedG", -1],
];
const SEGMENTS_MAX = 96;

export interface EtatAffiche { x: number; y: number; dir: 1 | -1; frame: number; hauteur: number; intangible: boolean; visible: boolean }

export interface FigurePerso {
  groupe: THREE.Group;
  poser(p: Pose, e: EtatAffiche): void;
  dispose(): void;
}

/** Chaînes d'os visées sur le squelette de `anim.ts` : os du GLB, son enfant, joints de départ et d'arrivée. */
interface Chaine { os: string; enfant: string; de: Joint; vers: Joint; z: number }
interface DefPeau { url: string; bassin: string; tete: string; debout?: { arriere: string[]; avant: string[] }; chaines: Chaine[] }

const CHAINE = (os: string, enfant: string, de: Joint, vers: Joint, z = 0): Chaine => ({ os, enfant, de, vers, z });
const PEAUX: Partial<Record<IdPerso, DefPeau>> = {
  macron: {
    url: "/macron/macron.glb", bassin: "Hips", tete: "Head",
    chaines: [
      CHAINE("Spine", "Spine2", "bassin", "torse"), CHAINE("Neck", "Head", "cou", "tete"),
      CHAINE("RightArm", "RightForeArm", "epauleD", "coudeD", 1), CHAINE("RightForeArm", "RightHand", "coudeD", "mainD", 1),
      CHAINE("LeftArm", "LeftForeArm", "epauleG", "coudeG", -1), CHAINE("LeftForeArm", "LeftHand", "coudeG", "mainG", -1),
      CHAINE("RightUpLeg", "RightLeg", "hancheD", "genouD", 1), CHAINE("RightLeg", "RightFoot", "genouD", "piedD", 1),
      CHAINE("LeftUpLeg", "LeftLeg", "hancheG", "genouG", -1), CHAINE("LeftLeg", "LeftFoot", "genouG", "piedG", -1),
    ],
  },
  tigre: {
    // tigre bipède (comme les bots du Battle Royale) : pattes arrière = jambes, pattes avant = bras
    url: "/tigre/tigre.glb", bassin: "Bone001_02", tete: "Bone017_00",
    debout: { arriere: ["Bone026_014", "Bone006_04"], avant: ["Bone023_027", "Bone003_018"] },
    chaines: [
      CHAINE("Bone015_020", "Bone017_00", "cou", "tete"),
      CHAINE("Bone022_026", "Bone023_027", "epauleD", "coudeD", 1), CHAINE("Bone023_027", "Bone024_028", "coudeD", "mainD", 1),
      CHAINE("Bone002_017", "Bone003_018", "epauleG", "coudeG", -1), CHAINE("Bone003_018", "Bone004_019", "coudeG", "mainG", -1),
      CHAINE("Bone026_014", "Bone027_015", "hancheD", "genouD", 1), CHAINE("Bone027_015", "Bone028_016", "genouD", "piedD", 1),
      CHAINE("Bone006_04", "Bone007_05", "hancheG", "genouG", -1), CHAINE("Bone007_05", "Bone008_06", "genouG", "piedG", -1),
    ],
  },
};

/** Nom d'os comparé sans le suffixe numérique ni le préfixe Mixamo (« mixamorig:Hips_3 » → « Hips »). */
const memeNom = (nom: string, cle: string) => nom.replace(/_\d+$/, "").replace(/^mixamorig:?/, "") === cle;

/** Peau GLB posée par visée des os. */
class Peau {
  racine = new THREE.Group();
  private os = new Map<string, THREE.Bone>();
  private repos = new Map<THREE.Bone, THREE.Quaternion>();
  pret = false;
  private echelle = 1;
  constructor(private def: DefPeau, parent: THREE.Group, couleur: number) {
    const charger = def.url.includes("macron")
      ? import("../macron3d/modele").then((m) => m.chargerModele())
      : import("../tigre3d/modele").then((m) => m.chargerModele());
    charger.then((m) => {
      const copie = clonerSquelette(m.scene);
      copie.traverse((o) => {
        if ((o as THREE.Bone).isBone) {
          const b = o as THREE.Bone;
          this.os.set(b.name, b);
          this.repos.set(b, b.quaternion.clone());
        }
        const sk = o as THREE.SkinnedMesh;
        if (sk.isSkinnedMesh) {
          sk.frustumCulled = false;
          sk.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(0.55), wireframe: true, transparent: true, opacity: 0.35, depthWrite: false });
        }
      });
      this.racine.add(copie);
      parent.add(this.racine);
      this.pret = !!this.trouver(def.bassin) && !!this.trouver(def.tete);
    }).catch(() => { this.pret = false; });
  }
  private trouver(cle: string): THREE.Bone | undefined {
    const direct = this.os.get(cle);
    if (direct) return direct;
    for (const [n, b] of this.os) if (memeNom(n, cle)) return b;
    return undefined;
  }
  private monde(b: THREE.Bone): THREE.Vector3 { b.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(b.matrixWorld); }
  /** Pose la peau dans le repère du MONDE (pas sous le groupe miroir du perso : une échelle négative fausse les quaternions). */
  poser(p: Pose, e: EtatAffiche, H: number): void {
    if (!this.pret) return;
    for (const [b, q] of this.repos) b.quaternion.copy(q);
    const r = this.racine;
    r.position.set(0, 0, 0); r.quaternion.identity(); r.scale.setScalar(1);
    r.updateWorldMatrix(true, true);
    const bassin = this.trouver(this.def.bassin)!, tete = this.trouver(this.def.tete)!;
    const hRepos = this.monde(bassin).distanceTo(this.monde(tete));
    this.echelle = hRepos > 1e-6 ? (0.5 * H) / hRepos : 1;
    r.scale.setScalar(this.echelle);
    r.updateWorldMatrix(true, true);
    // orientation : le tigre se dresse (pattes arrière → pattes avant à la verticale), puis tout le monde regarde vers `dir`
    if (this.def.debout) {
      const moy = (noms: string[]) => noms.map((n) => this.trouver(n)).filter((b): b is THREE.Bone => !!b)
        .reduce((s, b) => s.add(this.monde(b)), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, noms.length));
      const axe = moy(this.def.debout.avant).sub(moy(this.def.debout.arriere)).normalize();
      r.quaternion.setFromUnitVectors(axe, new THREE.Vector3(0, 1, 0));
      r.updateWorldMatrix(true, true);
      const nez = this.monde(tete).sub(this.monde(this.trouver("Bone015_020") ?? tete));
      const lacet = Math.atan2(nez.x, nez.z);
      r.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (e.dir > 0 ? Math.PI / 2 : -Math.PI / 2) - lacet));
    } else r.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), e.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    r.updateWorldMatrix(true, true);
    const versMonde = (j: P2, z = 0) => new THREE.Vector3(e.x + j.x * e.dir, e.y + j.y, z);
    r.position.copy(versMonde(p.j.bassin).sub(this.monde(bassin)));
    r.updateWorldMatrix(true, true);
    const parentQ = new THREE.Quaternion(), mondeQ = new THREE.Quaternion();
    for (const c of this.def.chaines) {
      const os = this.trouver(c.os), enfant = this.trouver(c.enfant);
      if (!os || !enfant) continue;
      const a = this.monde(os), b = this.monde(enfant);
      const reposDir = b.sub(a).normalize();
      const cible = versMonde(p.j[c.vers], c.z * 0.08 * H).sub(versMonde(p.j[c.de], c.z * 0.08 * H));
      if (cible.lengthSq() < 1e-9) continue;
      cible.normalize();
      os.getWorldQuaternion(mondeQ);
      mondeQ.premultiply(new THREE.Quaternion().setFromUnitVectors(reposDir, cible));
      (os.parent ?? r).getWorldQuaternion(parentQ);
      os.quaternion.copy(parentQ.invert().multiply(mondeQ));
      os.updateWorldMatrix(false, true);
    }
  }
  set visible(v: boolean) { this.racine.visible = v; }
}

export function creerFigure(perso: IdPerso, couleur: number, parent: THREE.Object3D): FigurePerso {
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
  const peau = defPeau ? new Peau(defPeau, parent as THREE.Group, couleur) : null;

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
      mat.opacity = e.intangible && Math.floor(e.frame / 3) % 2 === 0 ? 0.45 : 1;
      const H = e.hauteur;
      const avecPeau = !!peau?.pret;
      n = 0;
      if (!avecPeau) {
        for (const [a, b, cote] of OS) seg(p.j[a], p.j[b], cote * 0.08 * H);
        cercle(p.j.tete, 0.07 * H);
      }
      const t = p.j.tete, cou = p.j.cou;
      const z0 = 0.09 * H;
      switch (perso) {
        case "tigre": {
          if (!avecPeau) {
            seg({ x: t.x - 0.04 * H, y: t.y + 0.05 * H }, { x: t.x - 0.02 * H, y: t.y + 0.11 * H });
            seg({ x: t.x + 0.04 * H, y: t.y + 0.05 * H }, { x: t.x + 0.02 * H, y: t.y + 0.11 * H });
          }
          // queue à ressort
          let q = p.j.bassin;
          for (let i = 1; i <= 4; i++) {
            const w = Math.sin(e.frame * 0.12 - i * 0.6) * 0.04 * H * i;
            const nq = { x: p.j.bassin.x - 0.1 * H * i, y: p.j.bassin.y - 0.05 * H + w + 0.04 * H * i };
            seg(q, nq, -z0);
            q = nq;
          }
          break;
        }
        case "elsa":
          seg(p.j.torse, { x: p.j.bassin.x + 0.06 * H, y: p.j.bassin.y - 0.12 * H }, z0);
          break;
        case "mijote": case "trefle": {
          const haut = perso === "mijote" ? 0.16 * H : 0.1 * H;
          seg({ x: t.x - 0.06 * H, y: t.y + 0.06 * H }, { x: t.x - 0.06 * H, y: t.y + 0.06 * H + haut });
          seg({ x: t.x + 0.06 * H, y: t.y + 0.06 * H }, { x: t.x + 0.06 * H, y: t.y + 0.06 * H + haut });
          cercle({ x: t.x, y: t.y + 0.06 * H + haut }, 0.08 * H, 0, 8);
          break;
        }
        case "durif":
          for (let i = 0; i < 4; i++) seg({ x: t.x - 0.03 * H + i * 0.01 * H, y: t.y + 0.05 * H }, { x: t.x - 0.1 * H - i * 0.01 * H, y: cou.y - 0.12 * H });
          seg({ x: t.x + 0.03 * H, y: t.y - 0.05 * H }, { x: t.x + 0.02 * H, y: cou.y - 0.1 * H });
          seg({ x: t.x - 0.01 * H, y: t.y - 0.05 * H }, { x: t.x - 0.02 * H, y: cou.y - 0.12 * H });
          cercle({ x: t.x, y: t.y + 0.14 * H }, 0.09 * H, 0, 14);
          break;
        case "macron":
          seg(cou, { x: (cou.x + p.j.bassin.x) / 2 + 0.03 * H, y: (cou.y + p.j.bassin.y) / 2 }, z0);
          break;
      }
      if (p.arme) {
        const a = p.arme;
        const bout = { x: a.x + Math.cos(a.angle) * a.longueur, y: a.y + Math.sin(a.angle) * a.longueur };
        seg(a, bout, z0);
        if (perso === "elsa") cercle(bout, 0.05 * H, z0, 8);
        if (perso === "mijote") cercle(bout, 0.07 * H, z0, 8);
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
      peau?.racine.removeFromParent();
      groupe.removeFromParent();
    },
  };
}
