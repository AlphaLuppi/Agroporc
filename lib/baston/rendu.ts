/**
 * Scène three.js de La Baston du Midi : renderer, caméra perspective qui regarde le plan du jeu, post-traitement du Palantir
 * (`creerPostTraitement` : bloom) plus une passe d'inversion pour les impact frames, décor du stage, figures des persos, bulles de
 * shield filaires, aura de charge, hitboxes et hurtboxes en entraînement, effets. Ne lit que l'état du moteur. Rendu seulement.
 */
import * as THREE from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { creerPostTraitement, type PostTraitement } from "../fps/rendu";
import { C } from "../agroparc3d/decor";
import { hitboxesActives } from "./attaques";
import { hurtboxesMonde } from "./combat";
import { bulleShield, enShield } from "./defense";
import { hitboxesMondeProjectile } from "./projectiles";
import { creerRenduStage, type RenduStage } from "./rendu-stages";
import { COULEURS_PORTS, creerFigure, type FigurePerso } from "./rendu-persos";
import { creerBulleShield, type BulleShield } from "./rendu-shield";
import { creerRenduProjectiles } from "./rendu-projectiles";
import { PERSOS } from "./persos";
import { SHIELD } from "./formules";
import { creerEffets, OPACITE_DISCRETE, type GestionEffets } from "./effets";
import { CAMERA, type Cadre } from "./camera";
import { hauteurPose, interpolerPose, type P2, type Pose } from "./anim";
import { persoDe, type EtatPerso } from "./perso";
import type { MondeBaston } from "./match";

const INVERSION = {
  uniforms: { tDiffuse: { value: null }, force: { value: 0 } },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float force; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 inv = vec3(step(0.12, l) * -1.0 + 1.0); gl_FragColor = vec4(mix(c.rgb, inv, force), c.a); }`,
};

export interface RenduBaston {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  effets: GestionEffets;
  /** Dessine le monde, poses interpolées entre la frame précédente et la courante. */
  rendre(m: MondeBaston, prec: Map<number, Pose>, cour: Map<number, Pose>, alpha: number, cadre: Cadre, hitboxes: boolean): void;
  /** Position à l'écran (px) d'un point du jeu. */
  versEcran(p: P2): { x: number; y: number };
  redimensionner(w: number, h: number): void;
  dispose(): void;
}

export const couleurDe = (m: MondeBaston, e: EtatPerso): number =>
  COULEURS_PORTS[(m.config.equipes ? e.equipe : e.couleur) % COULEURS_PORTS.length];

/** `filaire` : ports dessinés en figure filaire seule (atelier d'animation) ; `conserver` : tampon gardé pour les captures. */
export function creerRendu(canvas: HTMLCanvasElement, m: MondeBaston, reduit: boolean, opts: { filaire?: number[]; conserver?: boolean; sansHurtboxes?: boolean; opaciteHitbox?: number } = {}): RenduBaston {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: !!opts.conserver });
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.ground);
  scene.fog = new THREE.Fog(C.ground, 300, 900);
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 16 / 9, 5, 3000);
  const post: PostTraitement = creerPostTraitement(renderer, scene, camera);
  const inversion = new ShaderPass(INVERSION);
  post.composer.insertPass(inversion, post.composer.passes.length - 1);
  const bloomBase = post.bloom.strength;

  const stage: RenduStage = creerRenduStage(m.stage);
  scene.add(stage.groupe);
  const jeu = new THREE.Group();
  scene.add(jeu);
  // lumières des modèles low poly des persos (matériaux à facettes) ; sans effet sur les matériaux sans éclairage du décor et des effets
  const ciel = new THREE.HemisphereLight(0xffffff, 0x445566, 2.2);
  const soleil = new THREE.DirectionalLight(0xffffff, 1.5);
  soleil.position.set(40, 80, 60);
  scene.add(ciel, soleil);
  const figures = new Map<number, FigurePerso>();
  for (const e of m.persos) figures.set(e.port, creerFigure(e.perso, couleurDe(m, e), jeu, !!opts.filaire?.includes(e.port)));
  const effets = creerEffets(jeu, reduit);
  const projectiles = creerRenduProjectiles(jeu);
  const tirage = (o: { perso: keyof typeof PERSOS; type: string; tirage: number }) => (o.tirage >= 0 ? PERSOS[o.perso].projectiles.find((p) => p.id === o.type)?.tirages?.[o.tirage]?.id : undefined);

  // shields, auras, hitboxes : géométries réutilisées
  const geoBulle = new THREE.SphereGeometry(1, 40, 28);
  const shields = new Map<number, BulleShield>();
  const geoAura = new THREE.RingGeometry(0.9, 1, 32);
  const auras = new Map<number, THREE.Mesh>();
  // plateformes de réapparition (une par perso, visibles pendant qu'il y attend)
  const geoPlateforme = new THREE.EdgesGeometry(new THREE.BoxGeometry(18, 1.2, 10));
  const plateformes = new Map<number, THREE.LineSegments>();
  for (const e of m.persos) {
    const s = creerBulleShield(geoBulle, couleurDe(m, e));
    jeu.add(s.mesh); shields.set(e.port, s);
    const a = new THREE.Mesh(geoAura, new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    a.visible = false; jeu.add(a); auras.set(e.port, a);
    const pf = new THREE.LineSegments(geoPlateforme, new THREE.LineBasicMaterial({ color: couleurDe(m, e) }));
    pf.visible = false; jeu.add(pf); plateformes.set(e.port, pf);
  }
  const debug = new THREE.Group();
  jeu.add(debug);
  const geoCercle = new THREE.CircleGeometry(1, 20);
  const matHit = new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: opts.opaciteHitbox ?? 0.45, depthWrite: false });
  const matHurt = new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.25, depthWrite: false });
  const pool: THREE.Mesh[] = [];
  let w = 1, h = 1;

  const rendu: RenduBaston = {
    scene, camera, effets,
    rendre(monde, prec, cour, alpha, cadre, hitboxes) {
      stage.maj(monde.frame);
      for (const e of monde.persos) {
        const f = figures.get(e.port)!;
        const pc = cour.get(e.port), pp = prec.get(e.port) ?? pc;
        const visible = e.action !== "elimine" && !(e.action === "respawn" && e.fa < 60);
        if (!pc || !pp) { f.poser({ j: {} as Pose["j"], arme: null }, { x: 0, y: 0, dir: 1, frame: 0, hauteur: 1, intangible: false, visible: false, flash: 0 }); continue; }
        const H = hauteurPose(e.perso, persoDe(e).attributs.hauteurEcb);
        f.poser(interpolerPose(pp, pc, alpha), { x: e.x, y: e.y, dir: e.dir, frame: monde.frame, hauteur: H, intangible: e.intangible > 0 || e.invincible > 0, visible, flash: e.hitlag > 0 && (e.action === "hitstun" || e.action === "tumble" || e.kbAttente > 0) ? 1 : e.action === "coup" && e.charge > 0 ? 0.25 + 0.25 * Math.sin(monde.frame * 0.9) : 0 });
        const pf = plateformes.get(e.port)!;
        pf.visible = e.action === "respawn" && e.fa >= 60;
        if (pf.visible) pf.position.set(e.x, e.y - 0.6, 0);
        const s = shields.get(e.port)!;
        s.mesh.visible = visible && enShield(e);
        if (s.mesh.visible) { const b = bulleShield(e); s.mesh.position.set(b.x, b.y, 0); s.mesh.scale.setScalar(b.r); s.maj(monde.frame, e.shield, SHIELD.sante); }
        const a = auras.get(e.port)!;
        a.visible = visible && e.action === "coup" && e.charge > 0;
        if (a.visible) { a.position.set(e.x, e.y + H * 0.5, -1); a.scale.setScalar(H * (0.6 + 0.02 * (monde.frame % 10))); (a.material as THREE.MeshBasicMaterial).opacity = OPACITE_DISCRETE * (0.5 + Math.min(0.5, e.charge / 120)); }
      }
      projectiles.maj(monde.projectiles, monde.objets, monde.frame, tirage);
      // hitboxes et hurtboxes (entraînement)
      debug.visible = hitboxes;
      let k = 0;
      const cercle = (x: number, y: number, r: number, mat: THREE.Material) => {
        let o = pool[k];
        if (!o) { o = new THREE.Mesh(geoCercle, mat); pool.push(o); debug.add(o); }
        o.material = mat; o.visible = true; o.position.set(x, y, 2); o.scale.setScalar(r); k++;
      };
      if (hitboxes) {
        for (const e of monde.persos) {
          if (e.action === "elimine" || e.action === "respawn") continue;
          if (!opts.sansHurtboxes) for (const hb of hurtboxesMonde(e)) for (let t = 0; t <= 1; t += 0.5) cercle(hb.x1 + (hb.x2 - hb.x1) * t, hb.y1 + (hb.y2 - hb.y1) * t, hb.rayon, matHurt);
          for (const hb of hitboxesActives(e)) cercle(hb.x, hb.y, hb.h.rayon, matHit);
        }
        for (const p of monde.projectiles) for (const hb of hitboxesMondeProjectile(p)) cercle(hb.x, hb.y, hb.h.rayon, matHit);
      }
      for (let i = k; i < pool.length; i++) pool[i].visible = false;
      // caméra, secousse, flash, impact frames
      const s = effets.secousse();
      // coup de zoom des gros coups : la caméra se rapproche le temps du gel
      camera.position.set(cadre.x + s.x, cadre.y + s.y, cadre.distance * (1 - 0.08 * effets.zoom()));
      camera.lookAt(cadre.x + s.x, cadre.y + s.y, 0);
      inversion.uniforms.force.value = effets.inversion();
      post.bloom.strength = bloomBase + effets.flash() * (reduit ? 0.1 : 0.4);
      post.rendre();
    },
    versEcran(p) {
      const v = new THREE.Vector3(p.x, p.y, 0).project(camera);
      return { x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h };
    },
    redimensionner(nw, nh) {
      w = nw; h = nh;
      renderer.setSize(nw, nh, false);
      post.redimensionner(nw, nh);
      camera.aspect = nw / Math.max(1, nh);
      camera.updateProjectionMatrix();
    },
    dispose() {
      for (const f of figures.values()) f.dispose();
      for (const s of shields.values()) s.dispose();
      for (const a of auras.values()) (a.material as THREE.Material).dispose();
      for (const pf of plateformes.values()) (pf.material as THREE.Material).dispose();
      geoBulle.dispose(); geoAura.dispose(); geoPlateforme.dispose(); geoCercle.dispose(); matHit.dispose(); matHurt.dispose();
      effets.dispose();
      projectiles.dispose();
      stage.dispose();
      ciel.dispose(); soleil.dispose();
      post.dispose();
      renderer.dispose();
    },
  };
  return rendu;
}
