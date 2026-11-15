/**
 * Évaluation des poses clés d'un coup (PUR) : instants résolus sur les frames du coup, valeur de chaque canal à une frame
 * (interpolation par segment, repos implicite à la frame 0 et au total), fusion des retouches, accroche du bout aux hitboxes actives.
 */
import type { P2 } from "../anim";
import type { Hitbox } from "../persos/types";
import type { Canal, ContexteCoup, Instant, Interp, PoseCle, Retouche } from "./types";

export function instantDe(t: Instant, cx: ContexteCoup): number {
  if (typeof t === "number") return t;
  const d = t.d ?? 0;
  switch (t.de) {
    case "debut": return cx.debut + d;
    case "fin": return cx.fin + d;
    case "total": return cx.total + d;
    case "charge": return (cx.coup.charge ?? cx.debut) + d;
  }
}

const borne = (v: number) => Math.max(0, Math.min(1, v));
export function courbe(i: Interp, u0: number): number {
  const u = borne(u0);
  switch (i) {
    case "lineaire": return u;
    case "sortie": return 1 - (1 - u) * (1 - u);
    case "entree": return u * u;
    case "palier": return u >= 1 ? 1 : 0;
    case "rebond": {
      // dépasse d'environ 10 % puis se pose
      const s = 1.70158 * 0.62;
      const v = u - 1;
      return 1 + v * v * ((s + 1) * v + s);
    }
    default: return u * u * (3 - 2 * u);
  }
}

/** Retouches fusionnées sur les poses d'une famille, triées par instant (ordre stable). */
export function fusionner(poses: PoseCle[], r: Retouche | undefined): PoseCle[] {
  if (!r) return poses;
  const retire = new Set(r.retirer ?? []);
  const out: PoseCle[] = [];
  for (const p of poses) {
    if (p.nom && retire.has(p.nom)) continue;
    let q: PoseCle = p;
    if (p.nom && r.remplacer?.[p.nom]) q = { ...q, ...r.remplacer[p.nom] };
    const dec = p.nom ? r.decaler?.[p.nom] : undefined;
    if (dec) q = { ...q, t: typeof q.t === "number" ? q.t + dec : { ...q.t, d: (q.t.d ?? 0) + dec } };
    out.push(q);
  }
  out.push(...(r.ajouter ?? []));
  return out;
}

/** Poses triées par instant résolu (stable). */
export function trier(poses: PoseCle[], cx: ContexteCoup): { f: number; p: PoseCle }[] {
  return poses.map((p, i) => ({ f: instantDe(p.t, cx), p, i })).sort((a, b) => a.f - b.f || a.i - b.i).map(({ f, p }) => ({ f, p }));
}

const melP = (a: P2, b: P2, k: number): P2 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });

/** Valeur d'un canal à la frame f ; `undefined` si aucune pose ne le définit. */
export function valeurCanal<T extends number | P2>(poses: PoseCle[], canal: Canal, f: number, cx: ContexteCoup, repos: T): T | undefined {
  const l = trier(poses, cx).filter((x) => x.p[canal] !== undefined);
  if (!l.length) return undefined;
  const mel = (a: T, b: T, k: number): T => (typeof a === "number" ? (a + ((b as number) - a) * k) as T : melP(a as P2, b as P2, k) as T);
  const v = (x: { p: PoseCle }) => x.p[canal] as T;
  // pose implicite de repos à 0 (ou juste avant la première) et au total (ou juste après la dernière)
  const premiere = l[0], derniere = l[l.length - 1];
  if (f <= premiere.f) {
    const d0 = Math.min(0, premiere.f - 1);
    if (premiere.f <= d0) return v(premiere);
    return mel(repos, v(premiere), courbe(premiere.p.interp ?? "lisse", (f - d0) / (premiere.f - d0)));
  }
  if (f >= derniere.f) {
    const fin = Math.max(cx.total, derniere.f + 1);
    return mel(v(derniere), repos, courbe("lisse", (f - derniere.f) / (fin - derniere.f)));
  }
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i];
    if (f <= b.f) return b.f === a.f ? v(b) : mel(v(a), v(b), courbe(b.p.interp ?? "lisse", (f - a.f) / (b.f - a.f)));
  }
  return v(derniere);
}

/** Vrai entre une pose marquée `trainee` et la pose suivante (exclue). */
export function trainee(poses: PoseCle[], f: number, cx: ContexteCoup): boolean {
  const l = trier(poses, cx);
  let on = false;
  for (const x of l) { if (x.f > f) break; on = !!x.p.trainee; }
  return on;
}

/** Ramène le bout dans la hitbox active la plus proche (à `rayon − marge` du centre) s'il n'est dans aucune. */
export function accrocher(bout: P2, actives: Hitbox[], marge: number): P2 {
  if (!actives.length) return bout;
  let meilleur: Hitbox | null = null, dMin = Infinity;
  for (const h of actives) {
    const d = Math.hypot(bout.x - h.x, bout.y - h.y) - h.rayon;
    if (d <= 0) return bout;
    if (d < dMin) { dMin = d; meilleur = h; }
  }
  const h = meilleur!;
  const dx = bout.x - h.x, dy = bout.y - h.y, n = Math.hypot(dx, dy) || 1, r = Math.max(0, h.rayon - marge);
  return { x: h.x + (dx / n) * r, y: h.y + (dy / n) * r };
}
