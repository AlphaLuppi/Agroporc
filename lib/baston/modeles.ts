/**
 * Chargeur des modèles des persos de La Baston du Midi (public/baston/<id>.glb) : une promesse par url, gardée en cache (les clones
 * sont faits par `rendu-persos.ts`, le modèle chargé n'est jamais libéré). three et le GLTFLoader ne sont importés qu'à la demande.
 * Un échec (fichier absent, réseau) rejette la promesse et la retire du cache : un essai suivant recharge.
 */
import type * as THREE from "three";

const cache = new Map<string, Promise<THREE.Object3D>>();

export function chargerModeleBaston(url: string): Promise<THREE.Object3D> {
  let p = cache.get(url);
  if (!p) {
    p = (async () => {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/libs/meshopt_decoder.module.js"),
      ]);
      const chargeur = new GLTFLoader();
      chargeur.setMeshoptDecoder(MeshoptDecoder);
      return (await chargeur.loadAsync(url)).scene;
    })();
    p.catch(() => cache.delete(url));
    cache.set(url, p);
  }
  return p;
}
