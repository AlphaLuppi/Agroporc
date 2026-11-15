/**
 * Bulle de bouclier (three) : sphère pleine au nuanceur maison, mélange additif, sans écriture de profondeur. Bord lumineux par Fresnel,
 * cœur presque transparent, fines bandes qui glissent lentement, teinte du joueur qui vire au rouge quand le bouclier s'use
 * (`etatBulle`). Une bulle par perso, matériau propre, géométrie partagée.
 */
import * as THREE from "three";
import { etatBulle } from "./rendu-shield-modele";

const SOMMETS = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vP = position;
  gl_Position = projectionMatrix * mv;
}`;
const FRAGMENTS = /* glsl */ `
uniform vec3 couleur; uniform float coeur; uniform float bord; uniform float alerte; uniform float temps;
varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
  float bandes = 0.5 + 0.5 * sin(vP.y * 18.0 - temps * 2.2);
  float a = coeur * (0.75 + 0.25 * bandes) + bord * f;
  vec3 c = mix(couleur, vec3(1.0, 0.25, 0.2), alerte);
  c = mix(c, vec3(1.0), f * 0.45);
  gl_FragColor = vec4(c * a, 1.0);
}`;

export interface BulleShield { mesh: THREE.Mesh; maj(frame: number, shield: number, sante: number): void; dispose(): void }

export function creerBulleShield(geo: THREE.BufferGeometry, couleur: number): BulleShield {
  const mat = new THREE.ShaderMaterial({
    vertexShader: SOMMETS, fragmentShader: FRAGMENTS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { couleur: { value: new THREE.Color(couleur) }, coeur: { value: 0 }, bord: { value: 0 }, alerte: { value: 0 }, temps: { value: 0 } },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  return {
    mesh,
    maj(frame, shield, sante) {
      const b = etatBulle(shield, sante, frame);
      mat.uniforms.coeur.value = b.coeur; mat.uniforms.bord.value = b.bord; mat.uniforms.alerte.value = b.alerte; mat.uniforms.temps.value = frame / 60;
    },
    dispose() { mat.dispose(); },
  };
}
