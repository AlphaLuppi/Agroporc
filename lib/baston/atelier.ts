/**
 * Atelier d'animation (développement seulement, PUR) : un coup figé à une frame, sur deux persos identiques (le premier avec son modèle,
 * le second en figure filaire), et le choix des frames clés d'une planche de captures. Lu par `app/dev/baston-atelier/`.
 */
import { creerAnimateur, framesDetente, hauteurPose, type Pose } from "./anim";
import { changerAction } from "./perso";
import { creerMonde, type MondeBaston } from "./match";
import { configParDefaut } from "./config";
import { contexteCoup } from "./anim-coups/coups";
import { PERSOS } from "./persos";
import type { Coup, IdPerso } from "./persos/types";

const AERIENS = new Set(["nair", "fair", "bair", "uair", "dair"]);
export const coupEnAir = (coup: string) => AERIENS.has(coup) || coup.endsWith("Air");
/** Hauteur des pieds pour un coup aérien (le perso ne touche pas le sol). */
export const HAUTEUR_AIR = 12;
/** Demi-écart entre les deux persos de l'atelier. */
export const ECART = 16;

/** Coups d'un perso, dans l'ordre de sa table. */
export const coupsDe = (perso: IdPerso): string[] => Object.keys(PERSOS[perso].coups);

/** Frames d'une planche : 6 au plus, triées, distinctes, dans le coup. */
export function framesCles(c: Coup): number[] {
  let l: number[];
  // frite chargée : bandée (frame tenue), fin de la charge, tir
  if (c.special === "fleche") l = [0, 1, 59, 62, 70];
  else if (c.hitboxes.length) {
    const debut = Math.min(...c.hitboxes.map((h) => h.debut)), fin = Math.max(...c.hitboxes.map((h) => h.fin));
    // une frappe de plus par groupe de hitboxes (coups en plusieurs temps), à la place de la détente puis du milieu
    const autres = [...new Set(c.hitboxes.map((h) => h.debut))].filter((d) => d > debut).sort((a, b) => a - b).slice(0, 2);
    const souples = [debut - 1, Math.round((debut + fin) / 2)].slice(0, Math.max(0, 2 - autres.length));
    l = [0, debut - framesDetente(debut) - 1, ...souples, debut, ...autres, fin + 3];
  } else {
    const t = c.apparitions?.[0] ?? c.lancer?.frame ?? c.prise?.[0] ?? Math.round(c.total / 3);
    l = [0, t - 4, t, t + 4, c.total - 1];
  }
  return [...new Set(l.map((f) => Math.max(0, Math.min(c.total, f))))].sort((a, b) => a - b).slice(0, 6);
}

/** Monde à deux persos identiques jouant `coup` à la frame `frame` ; poses rejouées depuis la frame 0 (fondus compris). */
export function etatAtelier(perso: IdPerso, coup: string, frame: number, opts: { charge?: number; air?: boolean } = {}): { monde: MondeBaston; poses: Map<number, Pose> } {
  const cfg = configParDefaut(2);
  cfg.joueurs = cfg.joueurs.map((j) => ({ ...j, perso }));
  const monde = creerMonde(cfg, 1);
  monde.phase = "jeu";
  const air = opts.air ?? coupEnAir(coup);
  const poses = new Map<number, Pose>();
  monde.persos.forEach((e, i) => {
    e.x = i === 0 ? -ECART : ECART; e.y = air ? HAUTEUR_AIR : 0; e.dir = 1; e.auSol = !air; e.sol = air ? -1 : 0;
    const an = creerAnimateur();
    an.poser(e);
    changerAction(e, "coup"); e.coup = coup; e.auSol = !air;
    let p = an.poser(e);
    for (let f = 0; f <= frame; f++) { e.fa = f; e.charge = 0; if (opts.charge && PERSOS[perso].coups[coup as "jab1"]?.charge === f) e.charge = opts.charge; p = an.poser(e); }
    poses.set(e.port, p);
  });
  return { monde, poses };
}

/** Famille, retouche et repères du coup affichés par l'atelier. */
export function infoAtelier(perso: IdPerso, coup: string): { famille: string | null; retouche: boolean; debut: number; fin: number; total: number } {
  const { monde } = etatAtelier(perso, coup, 0);
  const e = monde.persos[0];
  const H = hauteurPose(perso, PERSOS[perso].attributs.hauteurEcb);
  const c = PERSOS[perso].coups[coup as "jab1"]!;
  const ctx = contexteCoup(e, H, 0, { x: 0, y: 0.45 * H });
  const hb = c.hitboxes;
  return {
    famille: ctx?.famille ?? null, retouche: ctx?.retouche ?? false,
    debut: hb.length ? Math.min(...hb.map((h) => h.debut)) : ctx?.cx.debut ?? 0, fin: hb.length ? Math.max(...hb.map((h) => h.fin)) : ctx?.cx.fin ?? 0, total: c.total,
  };
}

/** Frames clés d'un coup d'un perso (vide si le coup n'existe pas). */
export const framesClesDe = (perso: IdPerso, coup: string): number[] => {
  const c = PERSOS[perso].coups[coup as "jab1"];
  return c ? framesCles(c) : [];
};
