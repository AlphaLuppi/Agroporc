/**
 * Panneaux publicitaires des cartes du Palantir (PUR, testé sur le vrai `scene.json`) : les annonces des restaurants et du duel du jour,
 * et leur placement sur les toits. Un panneau par restaurant, posé sur le toit de son bâtiment (POI `resto`), le Truck Muche et le duel du
 * jour sur le bâtiment de CBA (POI `home`). Deux panneaux sur un même toit se placent côte à côte. Aucun `Math.random` : le même
 * `SceneData` donne toujours les mêmes panneaux. Le rendu (three) est dans `panneaux-pub.ts`.
 */
import type { Building, Poi, Vec2 } from "./types";

export interface Annonce {
  /** clé stable : slug du restaurant, ou « duel » */
  cle: string;
  /** nom exact du restaurant (champ `name` du POI), null pour le duel */
  restaurant: string | null;
  /** nom affiché en très gros */
  titre: string;
  /** phrase sous le titre */
  slogan: string;
  /** bandeau incliné dans le coin */
  accroche: string;
  /** couleur du restaurant (`--resto-*` de globals.css) */
  couleur: string;
}

export const ANNONCES: readonly Annonce[] = [
  { cle: "bistrot_trefle", restaurant: "Le Bistrot Trèfle", titre: "LE BISTROT TRÈFLE", slogan: "Quatre feuilles. Zéro regret.", accroche: "LA CHANCE EST DANS L'ASSIETTE", couleur: "#2dd4bf" },
  { cle: "pause_gourmande", restaurant: "La Pause Gourmande", titre: "LA PAUSE GOURMANDE", slogan: "Ta pause dure une heure. Le souvenir, toute la vie.", accroche: "-200 % SUR LA MODÉRATION", couleur: "#f472b6" },
  { cle: "basilic_ngo", restaurant: "Basilic n'Go", titre: "BASILIC N'GO", slogan: "Si c'est pas vert, c'est pas nous.", accroche: "100 % FEUILLES, 0 % EXCUSES", couleur: "#a3e635" },
  { cle: "la_mijote", restaurant: "La Mijote", titre: "LA MIJOTE", slogan: "Mijoté depuis 1987. Même cocotte.", accroche: "LA COCOTTE NE DORT JAMAIS", couleur: "#c8a07e" },
  { cle: "dubble", restaurant: "Dubble", titre: "DUBBLE", slogan: "Double steak. Double fromage. Double sieste.", accroche: "TOUT EN DOUBLE, MÊME TOI", couleur: "#c084fc" },
  { cle: "vival", restaurant: "Vival", titre: "VIVAL", slogan: "Ouvert même quand toi tu ne l'es pas.", accroche: "LE PANIER QUI NE PARDONNE PAS", couleur: "#94a3b8" },
  { cle: "truck_muche", restaurant: "Le Truck Muche", titre: "LE TRUCK MUCHE", slogan: "Le seul camion qui double les ambulances.", accroche: "FRITES À 200 KM/H", couleur: "#60a5fa" },
  { cle: "duel", restaurant: null, titre: "COMBAT DU JOUR", slogan: "Deux plats. Un seul survivant.", accroche: "LES VOTES FERMENT À MINUIT", couleur: "#f5b301" },
];

export const INDEX_DUEL = ANNONCES.findIndex((a) => a.cle === "duel");

/** Boîte de plan (x vers l'est, z vers le sud). */
export interface Boite {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface PlacementPub {
  /** index dans ANNONCES */
  annonce: number;
  /** index du bâtiment porteur dans `buildings` */
  batiment: number;
  /** centre du panneau en plan */
  x: number;
  z: number;
  /** bas du panneau (toit + pieds) */
  y: number;
  /** rotation autour de y (three) : le panneau est parallèle à la plus longue arête du toit */
  angle: number;
  largeur: number;
  hauteur: number;
}

/** Hauteur des pieds au-dessus du toit (m). */
export const PIEDS_M = 3;
const LARGEUR_MAX = 15;
const RAPPORT = 2; // largeur / hauteur, celui des cases de l'atlas
const ECART = 2; // entre deux panneaux d'un même toit

function plusLongueArete(r: Vec2[]): { dx: number; dz: number; l: number } {
  let best = { dx: 1, dz: 0, l: 0 };
  for (let k = 0; k < r.length; k++) {
    const a = r[k === 0 ? r.length - 1 : k - 1], b = r[k];
    const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l > best.l) best = { dx, dz, l };
  }
  return best;
}

const dansBoite = (x: number, z: number, b: Boite) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1;

/**
 * Panneaux à poser : chaque annonce de restaurant sur le bâtiment de son POI, le Truck Muche et le duel sur celui du POI `home`.
 * `exclure` (boîtes) et `sansBatiments` (indices) retirent les toits où un panneau n'a pas sa place : carte des zombies, bâtiments
 * creusés sans plafond du Battle Royale, stade de Rocket.
 */
export function placerPanneauxPub(
  data: { buildings: readonly Building[]; pois: readonly Poi[] },
  opts: { exclure?: readonly Boite[]; sansBatiments?: Iterable<number> } = {},
): PlacementPub[] {
  const interdits = new Set(opts.sansBatiments ?? []);
  const home = data.pois.find((p) => p.type === "home");
  const parBatiment = new Map<number, number[]>();
  ANNONCES.forEach((a, i) => {
    const poi = a.restaurant ? data.pois.find((p) => p.name === a.restaurant && p.type === "resto") : undefined;
    // Le Truck Muche roule (POI `truck`, pas de toit à lui) : son panneau va sur le toit de CBA, avec le duel.
    const b = poi ? poi.b : a.cle === "truck_muche" || a.cle === "duel" ? home?.b : undefined;
    if (b === undefined || !data.buildings[b] || interdits.has(b)) return;
    parBatiment.set(b, [...(parBatiment.get(b) ?? []), i]);
  });
  const sortie: PlacementPub[] = [];
  for (const [b, annonces] of parBatiment) {
    const bat = data.buildings[b];
    const [cx, cz] = bat.c;
    if (opts.exclure?.some((x) => dansBoite(cx, cz, x))) continue;
    const arete = plusLongueArete(bat.r);
    const n = annonces.length;
    const largeur = Math.min(LARGEUR_MAX, (arete.l * 0.8 - ECART * (n - 1)) / n);
    if (largeur < 6) continue;
    const ux = arete.dx / arete.l, uz = arete.dz / arete.l;
    annonces.forEach((annonce, k) => {
      const decal = (k - (n - 1) / 2) * (largeur + ECART);
      sortie.push({
        annonce, batiment: b,
        x: cx + ux * decal, z: cz + uz * decal,
        y: bat.h + PIEDS_M,
        angle: -Math.atan2(uz, ux),
        largeur, hauteur: largeur / RAPPORT,
      });
    });
  }
  return sortie.sort((p, q) => p.annonce - q.annonce);
}
