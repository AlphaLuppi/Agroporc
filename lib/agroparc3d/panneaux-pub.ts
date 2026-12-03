/**
 * Panneaux publicitaires des cartes du Palantir (three) : vue aérienne, arène, zombies, Battle Royale, site et stade de Rocket.
 * Placements PURS dans `pubs.ts`. Toutes les affiches sont dessinées UNE fois dans un atlas (canvas 2D, 2 colonnes × 4 lignes de cases
 * 2:1). Tous les panneaux d'une carte tiennent en DEUX draw calls (affiches, structure) quel que soit leur nombre, et l'animation vit
 * dans le nuanceur : ampoules du cadre qui défilent, reflet qui balaie, grésillement (plus fort en ambiance zombies). Aucun travail par
 * image côté JS : le temps est lu dans `onBeforeRender` de l'affiche. Temps figé avec prefers-reduced-motion.
 * L'affiche du duel du jour est redessinée quand `/api/dilemme` répond : les deux plats, leurs photos si elles se chargent sans CORS, le VS.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ANNONCES, INDEX_DUEL, type Annonce, type PlacementPub } from "./pubs";

const COLONNES = 2;
const LIGNES = 4;

export interface OptionsPanneaux {
  /** pieds et caisson derrière l'affiche (toits), absent pour les panneaux plaqués sur un mur (stade) */
  structure?: boolean;
  /** affiche aussi au dos (panneau de toit, vu des deux côtés) */
  dos?: boolean;
  /** grésillement fort (ambiance zombies) */
  gresille?: boolean;
  qualite?: "haute" | "basse";
  /** pieds du panneau : hauteur sous l'affiche (m), 0 pour un panneau plaqué */
  pieds?: number;
}

export interface PanneauxPubHandle {
  groupe: THREE.Group;
  /** retire (effondrement) ou remet (bâtiment relevé) les panneaux posés sur ce bâtiment */
  masquerBatiment(i: number, masque?: boolean): void;
  liberer(): void;
}

function mouvementReduit(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** Police du titre : lourde, condensée si possible. */
const POLICE_TITRE = "Impact, 'Arial Black', 'Helvetica Neue', sans-serif";
function policeTexte(): string {
  try {
    const v = getComputedStyle(document.documentElement).getPropertyValue("--font-heading").trim();
    return v || "Georgia, serif";
  } catch {
    return "Georgia, serif";
  }
}

/** Texte ajusté à une largeur : la taille descend jusqu'à tenir. */
function ajuster(ctx: CanvasRenderingContext2D, texte: string, poids: string, taille: number, police: string, largeur: number): number {
  let t = taille;
  ctx.font = `${poids} ${t}px ${police}`;
  while (t > 10 && ctx.measureText(texte).width > largeur) {
    t -= 2;
    ctx.font = `${poids} ${t}px ${police}`;
  }
  return t;
}

/** Éclat de bande dessinée (étoile à n branches). */
function eclat(ctx: CanvasRenderingContext2D, x: number, y: number, r1: number, r2: number, n: number) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? r2 : r1, a = (Math.PI * i) / n - Math.PI / 2;
    ctx[i ? "lineTo" : "moveTo"](x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath();
}

interface DuelAffiche {
  a: string;
  b: string;
  imgA?: HTMLImageElement;
  imgB?: HTMLImageElement;
}

function couvrir(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const iw = img.naturalWidth * k, ih = img.naturalHeight * k;
  ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}

/** Dessine une affiche dans sa case (x, y, w, h = 2h). */
function dessinerAnnonce(ctx: CanvasRenderingContext2D, a: Annonce, x: number, y: number, w: number, h: number, duel: DuelAffiche | null) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  // Fond : nuit profonde, halo de la couleur du resto, rayures diagonales.
  const fond = ctx.createRadialGradient(x + w * 0.3, y + h * 0.35, 10, x + w * 0.5, y + h * 0.5, w * 0.75);
  fond.addColorStop(0, a.couleur);
  fond.addColorStop(0.45, "#1a1030");
  fond.addColorStop(1, "#07060c");
  ctx.fillStyle = fond;
  ctx.fillRect(x, y, w, h);
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = "#ffffff";
  for (let i = -h; i < w; i += 46) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h * 0.6, y);
    ctx.lineTo(x + i + h * 0.6 + 16, y);
    ctx.lineTo(x + i + 16, y + h);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const marge = w * 0.06;
  const texte = policeTexte();

  if (duel) {
    // Duel : deux moitiés coupées en diagonale avec les photos, VS sur un éclat, comme la bannière de l'accueil.
    const pli = w * 0.05;
    const moities: [string, HTMLImageElement | undefined, number][] = [[duel.a, duel.imgA, 0], [duel.b, duel.imgB, 1]];
    for (const [nom, img, k] of moities) {
      ctx.save();
      ctx.beginPath();
      if (k === 0) {
        ctx.moveTo(x, y); ctx.lineTo(x + w / 2 + pli, y); ctx.lineTo(x + w / 2 - pli, y + h); ctx.lineTo(x, y + h);
      } else {
        ctx.moveTo(x + w / 2 + pli + 8, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w / 2 - pli + 8, y + h);
      }
      ctx.closePath();
      ctx.clip();
      if (img) {
        ctx.globalAlpha = 0.75;
        couvrir(ctx, img, x + k * w / 2, y, w / 2 + pli, h);
        ctx.globalAlpha = 1;
      }
      const voile = ctx.createLinearGradient(0, y + h * 0.3, 0, y + h);
      voile.addColorStop(0, "rgba(7,6,12,0)");
      voile.addColorStop(1, "rgba(7,6,12,0.95)");
      ctx.fillStyle = voile;
      ctx.fillRect(x, y, w, h);
      ctx.restore();
      // Nom du plat, deux lignes au plus.
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = k === 0 ? "left" : "right";
      ctx.textBaseline = "alphabetic";
      const lw = w / 2 - marge - w * 0.12;
      const mots = nom.split(/\s+/);
      const lignes: string[] = [];
      ctx.font = `800 ${h * 0.11}px ${texte}`;
      let cour = "";
      for (const m of mots) {
        const essai = cour ? `${cour} ${m}` : m;
        if (ctx.measureText(essai).width > lw && cour) { lignes.push(cour); cour = m; } else cour = essai;
      }
      if (cour) lignes.push(cour);
      const deux = lignes.slice(0, 2);
      if (lignes.length > 2) deux[1] = `${deux[1]}…`;
      deux.forEach((l, i) => ctx.fillText(l, k === 0 ? x + marge : x + w - marge, y + h * 0.78 + i * h * 0.13 - (deux.length - 1) * h * 0.13));
    }
    // Ruban « COMBAT DU JOUR ».
    ctx.save();
    ctx.translate(x + w / 2, y + h * 0.12);
    ctx.rotate(-0.04);
    ctx.font = `${h * 0.1}px ${POLICE_TITRE}`;
    const tw = ctx.measureText(a.titre).width + h * 0.12;
    ctx.fillStyle = a.couleur;
    ctx.fillRect(-tw / 2, -h * 0.075, tw, h * 0.15);
    ctx.fillStyle = "#14100a";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(a.titre, 0, h * 0.005);
    ctx.restore();
    // Éclat et VS.
    ctx.fillStyle = "rgba(245,179,1,0.55)";
    eclat(ctx, x + w / 2, y + h * 0.48, h * 0.3, h * 0.2, 14);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h * 0.48, h * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = a.couleur;
    ctx.fill();
    ctx.lineWidth = h * 0.02;
    ctx.strokeStyle = "#07060c";
    ctx.stroke();
    ctx.save();
    ctx.translate(x + w / 2, y + h * 0.48);
    ctx.rotate(-0.14);
    ctx.fillStyle = "#14100a";
    ctx.font = `italic 900 ${h * 0.16}px ${texte}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("VS", 0, h * 0.01);
    ctx.restore();
  } else {
    // Restaurant : titre énorme, slogan, accroche dans un éclat incliné.
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const t = ajuster(ctx, a.titre, "", h * 0.3, POLICE_TITRE, w - 2 * marge - w * 0.08);
    ctx.lineWidth = t * 0.09;
    ctx.strokeStyle = "#07060c";
    ctx.lineJoin = "round";
    ctx.strokeText(a.titre, x + marge, y + h * 0.56);
    ctx.fillStyle = "#fff6e0";
    ctx.shadowColor = a.couleur;
    ctx.shadowBlur = 18;
    ctx.fillText(a.titre, x + marge, y + h * 0.56);
    ctx.shadowBlur = 0;
    // filet de la couleur du resto sous le titre
    ctx.fillStyle = a.couleur;
    ctx.fillRect(x + marge, y + h * 0.61, Math.min(w - 2 * marge, ctx.measureText(a.titre).width), h * 0.025);
    ajuster(ctx, a.slogan, "italic 700", h * 0.1, texte, w - 2 * marge);
    ctx.fillStyle = "#f1ecff";
    ctx.fillText(a.slogan, x + marge, y + h * 0.8);
  }

  // Accroche : bandeau incliné en haut à droite (le duel la porte en bas, sous les noms).
  ctx.save();
  if (duel) {
    ctx.translate(x + w / 2, y + h * 0.95);
  } else {
    ctx.translate(x + w * 0.72, y + h * 0.17);
    ctx.rotate(0.1);
  }
  const ta = ajuster(ctx, a.accroche, "", h * 0.075, POLICE_TITRE, w * 0.36);
  const la = ctx.measureText(a.accroche).width + ta;
  ctx.fillStyle = duel ? "rgba(7,6,12,0.85)" : "#ffe14d";
  ctx.fillRect(-la / 2, -ta * 0.75, la, ta * 1.5);
  ctx.fillStyle = duel ? "#ffe14d" : "#14100a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(a.accroche, 0, ta * 0.05);
  ctx.restore();
  ctx.restore();
}

/** Coin bas-gauche de la case `i` de l'atlas en UV (y vers le haut, comme three). */
function caseUv(i: number): [number, number, number, number] {
  const col = i % COLONNES, lig = Math.floor(i / COLONNES);
  const u0 = col / COLONNES, u1 = (col + 1) / COLONNES;
  const v1 = 1 - lig / LIGNES, v0 = 1 - (lig + 1) / LIGNES;
  return [u0, v0, u1, v1];
}

const VERTEX_DECL = /* glsl */ `
attribute vec2 aLocal;
attribute float aSeed;
varying vec2 vLocal;
varying float vSeed;
`;
const FRAGMENT_DECL = /* glsl */ `
uniform float uTime;
uniform float uGresille;
varying vec2 vLocal;
varying float vSeed;
`;
// Cadre d'ampoules qui défilent, reflet qui balaie l'affiche, grésillement aléatoire (hachage du temps discret).
const FRAGMENT_ANIM = /* glsl */ `
  {
    vec2 l = vLocal;
    float dx = min(l.x, 1.0 - l.x) * 2.0;
    float dy = min(l.y, 1.0 - l.y);
    float dBord = min(dx, dy);
    const float BORD = 0.06;
    if (dBord < BORD) {
      float p = atan(l.y - 0.5, (l.x - 0.5) * 2.0) / 6.2831853 + 0.5;
      float f = fract(p * 64.0);
      float rond = smoothstep(0.45, 0.2, abs(f - 0.5)) * smoothstep(BORD * 0.5, BORD * 0.12, abs(dBord - BORD * 0.5));
      float allume = step(0.55, fract(p * 64.0 / 3.0 - uTime * 2.4 + vSeed));
      vec3 ampoule = mix(vec3(0.22, 0.14, 0.04), vec3(3.2, 2.4, 1.0), allume);
      diffuseColor.rgb = mix(vec3(0.04, 0.03, 0.05), ampoule, rond);
    } else {
      // affiche un peu sous l'éclat des ampoules : le titre reste lisible sous le bloom
      diffuseColor.rgb *= 0.78;
      float balai = fract(uTime * 0.16 + vSeed * 0.37) * 3.0 - 1.0;
      float bande = smoothstep(0.08, 0.0, abs(l.x + (l.y - 0.5) * 0.35 - balai));
      diffuseColor.rgb += bande * 0.3;
    }
    float tic = floor(uTime * 14.0 + vSeed * 97.0);
    float g = step(0.992 - uGresille, fract(sin(tic * 12.9898 + vSeed * 78.233) * 43758.5453));
    diffuseColor.rgb *= 1.0 - g * 0.75;
  }
`;

/** Pose les panneaux `placements` dans `parent`. */
export function creerPanneauxPub(parent: THREE.Object3D, placements: readonly PlacementPub[], opts: OptionsPanneaux = {}): PanneauxPubHandle {
  const groupe = new THREE.Group();
  groupe.name = "panneaux-pub";
  parent.add(groupe);
  const aLiberer: { dispose(): void }[] = [];
  const structure = opts.structure ?? true;
  const dos = opts.dos ?? true;
  const pieds = opts.pieds ?? 3;

  // ---------- atlas ----------
  const caseL = opts.qualite === "basse" ? 512 : 1024;
  // sans DOM (tests du rendu sous Node) : pas d'atlas, l'affiche reste noire et la géométrie est la même
  const avecDom = typeof document !== "undefined";
  const canvas = avecDom ? document.createElement("canvas") : null;
  if (canvas) {
    canvas.width = caseL * COLONNES;
    canvas.height = (caseL / 2) * LIGNES;
  }
  const ctx = canvas?.getContext("2d") ?? null;
  const texture = canvas ? new THREE.CanvasTexture(canvas) : null;
  if (texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    aLiberer.push(texture);
  }
  let duel: DuelAffiche | null = null;
  let vivant = true;
  const dessinerTout = () => {
    if (!ctx || !texture || !vivant) return;
    ANNONCES.forEach((a, i) => {
      const col = i % COLONNES, lig = Math.floor(i / COLONNES);
      dessinerAnnonce(ctx, a, col * caseL, lig * (caseL / 2), caseL, caseL / 2, i === INDEX_DUEL ? duel : null);
    });
    texture.needsUpdate = true;
  };
  dessinerTout();
  // crochet de développement, en local seulement : l'atlas se relit depuis la console (`__pubsAtlas.toDataURL()`)
  if (canvas && location.hostname === "localhost") (window as unknown as { __pubsAtlas?: HTMLCanvasElement }).__pubsAtlas = canvas;
  // la police du site arrive parfois après la première peinture
  try {
    void document.fonts?.ready.then(dessinerTout);
  } catch {
    /* pas d'API FontFace : la première peinture reste */
  }
  if (avecDom && placements.some((p) => p.annonce === INDEX_DUEL)) void chargerDuel().then((d) => {
    if (!d || !vivant) return;
    duel = d;
    dessinerTout();
  });

  // ---------- affiches : quads face et dos, une seule géométrie ----------
  const pos: number[] = [], uv: number[] = [], loc: number[] = [], seed: number[] = [], idx: number[] = [];
  const plages: { batiment: number; debut: number; fin: number }[] = [];
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  const quad = (p: PlacementPub, face: 1 | -1, s: number) => {
    const [u0, v0, u1, v1] = caseUv(p.annonce);
    const base = pos.length / 3;
    const z = face * (structure ? 0.18 : 0.02);
    const coins: [number, number, number, number][] = [[-0.5, 0, 0, 0], [0.5, 0, 1, 0], [0.5, 1, 1, 1], [-0.5, 1, 0, 1]];
    for (const [cx, cy, lx, ly] of coins) {
      // au dos, l'affiche est lue de l'autre côté : x inversé
      v.set(cx * p.largeur * face, cy * p.hauteur, z).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      uv.push(u0 + (u1 - u0) * lx, v0 + (v1 - v0) * ly);
      loc.push(lx, ly);
      seed.push(s);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  placements.forEach((p, i) => {
    m.makeRotationY(p.angle).setPosition(p.x, p.y, p.z);
    const debut = pos.length / 3;
    const s = ((i * 0.6180339) % 1);
    quad(p, 1, s);
    if (dos) quad(p, -1, (s + 0.5) % 1);
    plages.push({ batiment: p.batiment, debut, fin: pos.length / 3 });
  });
  const gAffiches = new THREE.BufferGeometry();
  gAffiches.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  gAffiches.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  gAffiches.setAttribute("aLocal", new THREE.Float32BufferAttribute(loc, 2));
  gAffiches.setAttribute("aSeed", new THREE.Float32BufferAttribute(seed, 1));
  gAffiches.setIndex(idx);
  gAffiches.computeBoundingSphere();
  aLiberer.push(gAffiches);

  const uTime = { value: 0 };
  const uGresille = { value: opts.gresille ? 0.06 : 0.0 };
  const matAffiches = new THREE.MeshBasicMaterial({ map: texture, side: THREE.FrontSide, polygonOffset: !structure, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  matAffiches.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uGresille = uGresille;
    shader.vertexShader = VERTEX_DECL + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vLocal = aLocal;\n  vSeed = aSeed;");
    shader.fragmentShader = FRAGMENT_DECL + shader.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>\n${FRAGMENT_ANIM}`);
  };
  matAffiches.customProgramCacheKey = () => "panneaux-pub";
  aLiberer.push(matAffiches);
  const affiches = new THREE.Mesh(gAffiches, matAffiches);
  affiches.name = "panneaux-pub-affiches";
  affiches.renderOrder = 2;
  const fige = mouvementReduit();
  const t0 = performance.now();
  affiches.onBeforeRender = () => {
    if (!fige) uTime.value = ((performance.now() - t0) / 1000) % 3600;
  };
  groupe.add(affiches);

  // ---------- structure : caisson, pieds, passerelle ----------
  let gStructure: THREE.BufferGeometry | null = null;
  if (structure) {
    const boites: THREE.BufferGeometry[] = [];
    for (const p of placements) {
      m.makeRotationY(p.angle).setPosition(p.x, p.y, p.z);
      const caisson = new THREE.BoxGeometry(p.largeur + 0.5, p.hauteur + 0.5, 0.3);
      caisson.translate(0, p.hauteur / 2, 0);
      boites.push(caisson.applyMatrix4(m));
      for (const k of [-0.33, 0.33]) {
        const pied = new THREE.BoxGeometry(0.35, pieds, 0.35);
        pied.translate(k * p.largeur, -pieds / 2, 0);
        boites.push(pied.applyMatrix4(m));
      }
      const passerelle = new THREE.BoxGeometry(p.largeur, 0.12, 1.1);
      passerelle.translate(0, -0.3, 0.75);
      boites.push(passerelle.applyMatrix4(m));
    }
    gStructure = mergeGeometries(boites, false);
    boites.forEach((b) => b.dispose());
    if (gStructure) {
      aLiberer.push(gStructure);
      const matStructure = new THREE.MeshBasicMaterial({ color: 0x1b2230 });
      aLiberer.push(matStructure);
      const meshStructure = new THREE.Mesh(gStructure, matStructure);
      meshStructure.name = "panneaux-pub-structure";
      meshStructure.renderOrder = 2;
      groupe.add(meshStructure);
    }
  }

  const masques = new Set<number>();
  const origine = Float32Array.from(pos);
  return {
    groupe,
    masquerBatiment(i: number, masque = true) {
      if (masques.has(i) === masque || !plages.some((pl) => pl.batiment === i)) return;
      if (masque) masques.add(i);
      else masques.delete(i);
      const attr = gAffiches.getAttribute("position") as THREE.BufferAttribute;
      for (const pl of plages) {
        if (pl.batiment !== i) continue;
        // sommets ramenés sous le sol : le panneau disparaît sans changer la géométrie ni le nombre de draw calls
        for (let k = pl.debut; k < pl.fin; k++) {
          if (masque) attr.setXYZ(k, origine[pl.debut * 3], -1000, origine[pl.debut * 3 + 2]);
          else attr.setXYZ(k, origine[k * 3], origine[k * 3 + 1], origine[k * 3 + 2]);
        }
      }
      attr.needsUpdate = true;
      // la structure (caisson, pieds) reste : elle tombe avec le bâtiment hors champ, et un toit effondré ne se voit plus depuis le sol
    },
    liberer() {
      vivant = false;
      parent.remove(groupe);
      aLiberer.forEach((o) => o.dispose());
    },
  };
}

/** Duel du jour pour l'affiche : noms, photos chargées en `crossOrigin` (une photo refusée ne bloque rien). */
async function chargerDuel(): Promise<DuelAffiche | null> {
  try {
    const res = await fetch("/api/dilemme", { cache: "no-store" });
    if (!res.ok) return null;
    const e = (await res.json()) as { dilemme?: { a: { nom: string; image: { src: string } | null }; b: { nom: string; image: { src: string } | null } } };
    if (!e?.dilemme) return null;
    const charger = (src: string | undefined) => new Promise<HTMLImageElement | undefined>((ok) => {
      if (!src) return ok(undefined);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => ok(img);
      img.onerror = () => ok(undefined);
      img.src = src;
    });
    const [imgA, imgB] = await Promise.all([charger(e.dilemme.a.image?.src), charger(e.dilemme.b.image?.src)]);
    return { a: e.dilemme.a.nom, b: e.dilemme.b.nom, imgA, imgB };
  } catch {
    return null;
  }
}
