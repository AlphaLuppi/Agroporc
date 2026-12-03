/**
 * Projectiles et objets de La Baston du Midi dessinés (three) : frite, burger boomerang, cocotte-minute (mèche qui clignote), question
 * piège de Charlie Kirk, spore cosmique et carottes de Sylvain Durif, explosions. Un modèle par projectile ou objet, créé à son arrivée,
 * libéré à son départ, posé à la position du moteur (rien n'est simulé ici). Géométries construites dans le code. Rendu seulement.
 */
import * as THREE from "three";
import { sansHalo } from "../fps/rendu";
import { creerModeleArme, libererArme } from "./armes-modeles";
import type { EtatProjectile } from "./projectiles";
import type { EtatObjet } from "./objets";

export type Genre = "frite" | "burger" | "cocotte" | "question" | "spore" | "carotte" | "explosion" | "inconnu";

/** Genre de modèle d'un type de projectile ou d'objet. */
export function genreDe(type: string): Genre {
  if (type.startsWith("explosion:")) return "explosion";
  switch (type) {
    case "frite": return "frite";
    case "burger": return "burger";
    case "cocotte": return "cocotte";
    case "rugissement": return "question";
    case "spore": return "spore";
    case "carotte": return "carotte";
    default: return "inconnu";
  }
}

const plein = (couleur: number) => { const m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.6, flatShading: true }); sansHalo(m); return m; };
const lumineux = (couleur: number, opacite = 0.9) => new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: opacite, depthWrite: false });

function modele(genre: Genre, tirage: string | undefined): THREE.Object3D {
  const g = new THREE.Group();
  switch (genre) {
    case "frite": {
      const f = new THREE.Mesh(new THREE.BoxGeometry(5, 0.75, 0.75), plein(0xf2c14e));
      g.add(f);
      const bout = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.8), plein(0xc98a2a));
      bout.position.x = -2.6;
      g.add(bout);
      break;
    }
    case "burger": {
      const couches: [number, number, number, number][] = [
        // rayon, épaisseur, hauteur, couleur
        [2.4, 0.7, -0.9, 0xd8913c], [2.5, 0.35, -0.4, 0x6b3a1f], [2.6, 0.18, -0.12, 0x5fbf3a], [2.45, 0.2, 0.05, 0xf3c623], [2.4, 1.1, 0.7, 0xe0a04a],
      ];
      for (const [r, h, y, c] of couches) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), plein(c));
        m.position.y = y;
        g.add(m);
      }
      break;
    }
    case "cocotte": {
      const c = creerModeleArme("cocotte");
      c.scale.setScalar(7);
      c.position.x = -0.6 * 7;
      g.add(c);
      const meche = new THREE.Mesh(new THREE.SphereGeometry(0.55, 6, 4), lumineux(0xffb020, 1));
      meche.name = "meche";
      meche.position.set(0, 2.6, 0);
      g.add(meche);
      break;
    }
    case "question": {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.32, 5, 12, Math.PI * 1.4), lumineux(0x6fe7ff));
      arc.rotation.z = -Math.PI * 0.35;
      arc.position.y = 0.9;
      g.add(arc);
      const tige = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 0.5), lumineux(0x6fe7ff));
      tige.position.set(0.1, -0.4, 0);
      g.add(tige);
      const point = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), lumineux(0x6fe7ff));
      point.position.set(0.1, -1.4, 0);
      g.add(point);
      break;
    }
    case "spore": {
      g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(2.4, 0), lumineux(0xb26bff, 0.75)));
      g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0), lumineux(0xf3d7ff, 0.95)));
      break;
    }
    case "carotte": {
      const pierre = tirage === "pierreDeLune";
      const corps = new THREE.Mesh(pierre ? new THREE.DodecahedronGeometry(1.6, 0) : new THREE.ConeGeometry(1.1, 4, 7), plein(pierre ? 0x9aa0a6 : tirage === "cristal" ? 0x9be7ff : 0xf08a24));
      corps.rotation.z = Math.PI;
      g.add(corps);
      if (!pierre) for (const a of [-0.4, 0, 0.4]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.8, 0.3), plein(0x4caf50));
        f.position.y = 2.7; f.rotation.z = a;
        g.add(f);
      }
      break;
    }
    case "explosion": {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), lumineux(0xffa040, 0.7)));
      break;
    }
    default:
      g.add(new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 6), lumineux(0xffffff, 0.8)));
  }
  return g;
}

function liberer(o: THREE.Object3D): void {
  libererArme(o);
  o.removeFromParent();
}

export interface RenduProjectiles {
  /** Pose les modèles des projectiles et objets de la frame (`frame` : animations de rotation et de mèche). */
  maj(projectiles: readonly EtatProjectile[], objets: readonly EtatObjet[], frame: number, tirages?: (o: EtatObjet) => string | undefined): void;
  dispose(): void;
}

export function creerRenduProjectiles(parent: THREE.Object3D): RenduProjectiles {
  const vus = new Map<string, THREE.Object3D>();
  return {
    maj(projectiles, objets, frame, tirages) {
      const presents = new Set<string>();
      const poser = (cle: string, type: string, x: number, y: number, tirage?: string): THREE.Object3D => {
        presents.add(cle);
        let o = vus.get(cle);
        if (!o) { o = modele(genreDe(type), tirage); o.name = cle; parent.add(o); vus.set(cle, o); }
        o.visible = true;
        o.position.set(x, y, 1);
        return o;
      };
      for (const p of projectiles) {
        if (p.fini) continue;
        const o = poser(`projectile-${p.id}`, p.type, p.x, p.y);
        const genre = genreDe(p.type);
        if (genre === "frite") o.rotation.z = Math.atan2(p.vy, p.vx || p.dir);
        else if (genre === "burger") o.rotation.y = frame * 0.5;
        else if (genre === "spore" || genre === "question") o.rotation.z = Math.sin(frame * 0.2) * 0.3;
        else if (genre === "explosion") { o.scale.setScalar(Math.min(12, 3 + p.age * 1.5)); ((o.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.7 - p.age * 0.05); }
      }
      for (const ob of objets) {
        if (ob.fini) continue;
        const o = poser(`objet-${ob.id}`, ob.type, ob.x, ob.y, tirages?.(ob));
        if (ob.phase === "vol") o.rotation.z = frame * 0.25; else o.rotation.z = 0;
        const meche = o.getObjectByName("meche");
        if (meche) meche.visible = ob.meche >= 0 && (ob.meche > 60 ? Math.floor(frame / 8) % 2 === 0 : Math.floor(frame / 3) % 2 === 0);
      }
      for (const [cle, o] of vus) if (!presents.has(cle)) { liberer(o); vus.delete(cle); }
    },
    dispose() { for (const o of vus.values()) liberer(o); vus.clear(); },
  };
}
