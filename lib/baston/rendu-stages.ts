/**
 * Décor filaire des trois stages, dans le style du Palantir (faces sombres, arêtes lumineuses, couleurs de `C`) : plateforme principale
 * en bloc, plateformes traversables en planches, et décor de fond sans effet de jeu : caissons de clim, panneaux solaires et myrtille
 * cachée au Toit ; places, bus C3 et table « Prouve-moi le contraire » au Parking ; Truck Muche au fond du dernier ; tribune des 16
 * commentateurs du site partout ; un Macron qui traverse le fond en courant de temps en temps. Rendu seulement (three).
 */
import * as THREE from "three";
import { C } from "../agroparc3d/decor";
import { boite, creerMateriaux, enPiece, libererPiece, type GeoPiece } from "../fps/rendu-filaire";
import { creerModeleTruckMuche } from "../fps/rendu-monde";
import { CHARACTERS } from "../characters";
import { STAGES, type IdStage } from "./stages";

/** Unités de Melee par mètre pour le décor emprunté à l'arène (modèles en mètres). */
export const U_PAR_METRE = 10;

export interface RenduStage {
  groupe: THREE.Group;
  /** frame logique (le Macron du fond passe toutes les 40 s environ) */
  maj(frame: number): void;
  dispose(): void;
}

function etiquette(texte: string, couleur = "#ffb35c", largeur = 512): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = largeur; c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(4,6,10,0.85)"; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = couleur; g.lineWidth = 6; g.strokeRect(4, 4, c.width - 8, c.height - 8);
  g.fillStyle = couleur; g.font = "bold 38px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(texte, c.width / 2, c.height / 2, c.width - 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(largeur / 16, 8), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
}

export function creerRenduStage(id: IdStage): RenduStage {
  const st = STAGES[id];
  const groupe = new THREE.Group();
  const pieces: GeoPiece[] = [];
  const aLiberer: { dispose(): void }[] = [];
  const ajouter = (geo: THREE.BufferGeometry, couleur: number, parent: THREE.Object3D = groupe) => {
    const p = enPiece(geo);
    pieces.push(p);
    const m = creerMateriaux(new THREE.Color(couleur));
    aLiberer.push(m.ligne, m.fond);
    const o = new THREE.Group();
    o.add(new THREE.Mesh(p.geo, m.fond), new THREE.LineSegments(p.aretes, m.ligne));
    parent.add(o);
    return o;
  };

  // plateformes
  for (const s of st.sols) {
    if (s.traversable) ajouter(boite(s.x2 - s.x1, 1.2, 14, (s.x1 + s.x2) / 2, s.y - 0.6, 0), C.cyan);
    else ajouter(boite(s.x2 - s.x1, s.epaisseur, 40, (s.x1 + s.x2) / 2, s.y - s.epaisseur / 2, 0), id === "truck" ? C.amber : C.cyan);
  }
  // sol lointain (grille)
  const grille = new THREE.GridHelper(900, 45, C.grid, C.grid);
  grille.position.set(0, st.blast.b + 20, -60);
  groupe.add(grille);
  aLiberer.push(grille.geometry, grille.material as THREE.Material);

  // tribune des 16 commentateurs : gradins au fond, une figure par personnage à sa couleur
  const tribune = new THREE.Group();
  tribune.position.set(0, -10, -170);
  ajouter(boite(260, 6, 20, 0, 0, 0), C.shop, tribune);
  ajouter(boite(260, 6, 20, 0, 8, -18), C.shop, tribune);
  CHARACTERS.forEach((c, i) => {
    const rang = i % 2, k = Math.floor(i / 2);
    const x = -105 + k * 30 + rang * 12;
    ajouter(boite(5, 10, 4, x, 8 + rang * 8, -rang * 18), Number.parseInt(c.color.slice(1), 16), tribune);
    ajouter(boite(4, 4, 4, x, 15.5 + rang * 8, -rang * 18), Number.parseInt(c.color.slice(1), 16), tribune);
  });
  groupe.add(tribune);

  if (id === "toit") {
    for (const x of [-50, -10, 35]) ajouter(boite(14, 10, 10, x, 5, -40), C.shop);
    for (let i = 0; i < 6; i++) {
      const p = ajouter(boite(16, 0.8, 10, -60 + i * 22, 6, -70), C.roadM);
      p.rotation.x = -0.5;
    }
    // la myrtille cachée (code « myrtille » du site)
    const myrtille = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 1), new THREE.MeshBasicMaterial({ color: 0x6a4cff, wireframe: true }));
    myrtille.position.set(st.sols[0].x2 - 6, 1.4, -14);
    groupe.add(myrtille);
    aLiberer.push(myrtille.geometry, myrtille.material as THREE.Material);
  } else if (id === "parking") {
    for (let i = 0; i < 9; i++) ajouter(boite(0.6, 0.2, 40, -120 + i * 30, 0.1, -60), C.marquage);
    ajouter(boite(120, 30, 26, -90, 15, -110), C.bus);
    // table de débat façon campus : « Le Trèfle c'est surcoté. Prouve-moi le contraire. »
    ajouter(boite(22, 1, 10, 60, 9, -45), C.white);
    ajouter(boite(1, 9, 1, 51, 4.5, -45), C.white);
    ajouter(boite(1, 9, 1, 69, 4.5, -45), C.white);
    const pancarte = etiquette("Le Trèfle c'est surcoté. Prouve-moi le contraire.", "#9be9ff", 900);
    pancarte.position.set(60, 20, -45);
    groupe.add(pancarte);
    aLiberer.push(pancarte.geometry, pancarte.material as THREE.MeshBasicMaterial, (pancarte.material as THREE.MeshBasicMaterial).map!);
  } else {
    const truck = creerModeleTruckMuche({ roues: true });
    truck.group.scale.setScalar(U_PAR_METRE * 1.4);
    truck.group.position.set(0, -12, -120);
    truck.group.rotation.y = Math.PI / 2;
    groupe.add(truck.group);
    aLiberer.push(truck);
  }

  // Macron qui traverse le fond en courant (code « macron » du site)
  const macron = new THREE.Group();
  ajouter(boite(4, 9, 3, 0, 9.5, 0), 0x3d5a9e, macron);
  ajouter(boite(3.5, 3.5, 3.5, 0, 16, 0), 0xf2d3b3, macron);
  ajouter(boite(1.2, 9, 1.2, -1, 4.5, 0), 0x22304f, macron);
  ajouter(boite(1.2, 9, 1.2, 1, 4.5, 0), 0x22304f, macron);
  macron.position.set(0, 0, -95);
  macron.visible = false;
  groupe.add(macron);

  return {
    groupe,
    maj(frame) {
      const periode = 2400, passage = 300;
      const t = frame % periode;
      macron.visible = t < passage;
      if (macron.visible) {
        const sens = Math.floor(frame / periode) % 2 === 0 ? 1 : -1;
        macron.position.x = sens * (-260 + (520 * t) / passage);
        macron.position.y = Math.abs(Math.sin(t * 0.5)) * 1.5;
        macron.rotation.y = sens > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
    },
    dispose() {
      for (const p of pieces) libererPiece(p);
      for (const a of aLiberer) a.dispose();
    },
  };
}
