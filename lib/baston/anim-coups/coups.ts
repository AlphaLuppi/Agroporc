/**
 * Coup classé → cibles de la pose (PUR) : poses de la famille fusionnées avec la retouche, canaux évalués à la frame, bout accroché aux
 * hitboxes actives. `anim.ts` finit le travail (main sur le manche, allonge du bassin, traînée).
 */
import type { Cibles, P2 } from "../anim";
import { coupBase, coupDe } from "../attaques";
import type { EtatPerso } from "../perso";
import type { Hitbox } from "../persos/types";
import { accrocher, fusionner, trainee, valeurCanal } from "./evaluer";
import { FAMILLES, instantAction } from "./familles";
import { classe } from "./classement";
import { RETOUCHES } from "./retouches";
import { CANAUX_NOMBRE, CANAUX_P2, type ContexteCoup, type Membre, type PoseCle } from "./types";
import { framesDetente, fois } from "./outils";

export interface ResultatCoup {
  cibles: Cibles;
  membre: Membre;
  /** bout visé (u, repère du perso), accroché aux hitboxes actives ; null si la famille ne le pilote pas */
  bout: P2 | null;
  angleArme: number | null;
  trainee: boolean;
  /** 0..1 : le bassin va chercher le bout (allonge) pendant la frappe seulement */
  poidsFrappe: number;
  famille: string;
  retouche: boolean;
}

const MEMBRE_DE_L_OS = (h: Hitbox, nom: string, H: number): Membre => {
  switch (h.os) {
    case "mainG": return "mainG";
    case "piedD": case "genouD": return "piedD";
    case "piedG": case "genouG": return "piedG";
    case "corps": case "tete": return h.y > 0.35 * H ? (nom === "jab2" ? "mainG" : "mainD") : "piedD";
    default: return "mainD";
  }
};

/** Contexte du coup en cours, ou null s'il n'est pas classé. `arme` : longueur en fraction de H (0 sans arme). */
export function contexteCoup(e: EtatPerso, H: number, arme: number, bassin0: P2): { cx: ContexteCoup; poses: PoseCle[]; famille: string; retouche: boolean } | null {
  const cl = classe(e.perso, e.coup);
  const c = coupDe(e);
  if (!cl || !c) return null;
  const fam = FAMILLES[cl.famille];
  if (!fam) return null;
  const nom = coupBase(e.coup);
  const hb = c.hitboxes;
  const debut0 = hb.length ? Math.min(...hb.map((h) => h.debut)) : 0;
  const base: ContexteCoup = {
    id: e.perso, coup: c, nom, H, auSol: e.auSol, arme, total: c.total, membre: "mainD", bassin0: fois(bassin0, 1 / H),
    debut: debut0, fin: hb.length ? Math.max(...hb.map((h) => h.fin)) : 0,
  };
  if (!hb.length) { base.debut = instantAction(base); base.fin = Math.min(c.total, base.debut + 3); }
  const premiere = hb.length ? hb.filter((h) => h.debut === debut0).reduce((a, b) => (Math.hypot(b.x, b.y - 0.5 * H) > Math.hypot(a.x, a.y - 0.5 * H) ? b : a)) : null;
  const cx: ContexteCoup = { ...base, membre: cl.membre ?? fam.membre?.(base) ?? (arme > 0 || !premiere ? "mainD" : MEMBRE_DE_L_OS(premiere, nom, H)) };
  const r = RETOUCHES[e.perso]?.[nom];
  return { cx, poses: fusionner(fam.poses(cx, cl.p ?? {}), r), famille: fam.nom, retouche: !!r };
}

/** Évalue le coup classé à la frame `e.fa` ; null s'il n'est pas classé. */
export function evaluerCoup(e: EtatPerso, base: Cibles, H: number, arme: { longueur: number; garde: number } | null): ResultatCoup | null {
  const ctx = contexteCoup(e, H, arme?.longueur ?? 0, base.bassin);
  if (!ctx) return null;
  const { cx, poses } = ctx;
  const f = e.fa;
  const out: Cibles = { ...base };
  const repos: Record<string, number | P2> = {
    bassin: fois(base.bassin, 1 / H), mainD: fois(base.mainD, 1 / H), mainG: fois(base.mainG, 1 / H), piedD: fois(base.piedD, 1 / H), piedG: fois(base.piedG, 1 / H),
    buste: base.buste, tete: base.tete, vrille: base.vrille, etire: base.etire, rot: base.rot, angleArme: arme?.garde ?? 0, tour: 0,
  };
  for (const k of CANAUX_P2) {
    if (k === "bout") continue;
    const v = valeurCanal(poses, k, f, cx, repos[k] as P2);
    if (v) out[k] = fois(v, H);
  }
  for (const k of CANAUX_NOMBRE) {
    if (k === "angleArme") continue;
    const v = valeurCanal(poses, k, f, cx, repos[k] as number);
    if (v !== undefined) out[k] = v;
  }
  // bout : part de la main (ou du pied) au repos, plus l'arme dans sa garde
  const m = cx.membre;
  const r0 = fois(repos[m] as P2, 1);
  const bout0 = arme && m === "mainD" ? { x: r0.x + Math.cos(arme.garde) * arme.longueur, y: r0.y + Math.sin(arme.garde) * arme.longueur } : r0;
  const bv = valeurCanal(poses, "bout", f, cx, bout0);
  let bout: P2 | null = bv ? fois(bv, H) : null;
  // corps qui tourne sur lui-même : le bout garde le rayon que lui donne la famille (vu de profil, il balaie les hitboxes en anneau) ;
  // l'accrocher aux hitboxes du profil le ferait sauter d'une hitbox à l'autre et tirerait le bassin à chaque demi-tour
  const tourne = poses.some((p) => p.tour !== undefined);
  const actives = tourne ? [] : cx.coup.hitboxes.filter((h) => f >= h.debut && f <= h.fin);
  if (bout && actives.length) bout = accrocher(bout, actives, 0.3);
  else if (bout && !tourne) {
    // juste avant ou juste après une frappe : le bout glisse vers la hitbox au lieu d'y sauter
    let poids = 0;
    const proches = cx.coup.hitboxes.filter((h) => {
      const d = f < h.debut ? h.debut - f : f - h.fin;
      if (d < 1 || d > 3) return false;
      poids = Math.max(poids, 1 - d / 4);
      return true;
    });
    if (proches.length) { const a = accrocher(bout, proches, 0.3); bout = { x: bout.x + (a.x - bout.x) * poids, y: bout.y + (a.y - bout.y) * poids }; }
  }
  const aa = poses.some((p) => p.angleArme !== undefined) ? valeurCanal(poses, "angleArme", f, cx, arme?.garde ?? 0) ?? null : null;
  const hb = cx.coup.hitboxes.length > 0;
  const det = framesDetente(cx.debut);
  const enFrappe = hb && f >= cx.debut - det && f <= cx.fin + 2;
  const poids = !hb ? 0 : f < cx.debut - det ? 0 : f < cx.debut ? (f - (cx.debut - det) + 1) / (det + 1) : f <= cx.fin ? 1 : Math.max(0, 1 - (f - cx.fin) / 5);
  return { cibles: out, membre: m, bout, angleArme: aa, trainee: enFrappe || trainee(poses, f, cx), poidsFrappe: poids, famille: ctx.famille, retouche: ctx.retouche };
}
