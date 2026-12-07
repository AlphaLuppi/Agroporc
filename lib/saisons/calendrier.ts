/**
 * Calendrier des saisons festives : LA liste à modifier pour changer les dates.
 *
 * Chaque plage donne une saison (clé de `SAISONS`, lib/saisons/config.ts) et ses premier et
 * dernier jours INCLUS, au format MM-JJ. Une plage peut passer le 1er janvier (« 12-26 » →
 * « 01-02 ») ; si deux plages se chevauchent, la première de la liste gagne. Hors de toute
 * plage : aucune saison, le site est normal.
 *
 * Ajouter une saison = une ligne ici + un bloc de config dans lib/saisons/config.ts.
 */
export const PLAGES: readonly Plage[] = [
  { saison: "noel", debut: "12-18", fin: "12-31" },
  { saison: "printemps", debut: "03-20", fin: "03-31" },
  { saison: "ete", debut: "06-21", fin: "07-04" },
  { saison: "automne", debut: "09-22", fin: "10-04" },
  { saison: "halloween", debut: "10-27", fin: "10-31" },
];

// ─────────────────────────────────────────────────────────────────────────────
// Tout ce qui suit est PUR (ni DOM ni horloge) : testé dans calendrier.test.ts.

import { SAISONS, type IdSaison } from "./config";

export interface Plage {
  saison: IdSaison;
  /** Premier jour inclus, « MM-JJ ». */
  debut: string;
  /** Dernier jour inclus, « MM-JJ ». */
  fin: string;
}

/** Paramètre d'URL qui force une saison (`?saison=noel`) ou la coupe (`?saison=aucune`). */
export const PARAM_SAISON = "saison";
export const SAISON_AUCUNE = "aucune";

/** Attribut posé sur <html> : `data-saison="noel"` ; absent hors saison. */
export const ATTRIBUT_SAISON = "data-saison";

/** « 12-18 » → 1218 (mois × 100 + jour). NaN si le format est faux. */
export function moisJour(mmjj: string): number {
  const m = /^(\d{2})-(\d{2})$/.exec(mmjj);
  if (!m) return NaN;
  const mois = Number(m[1]), jour = Number(m[2]);
  if (mois < 1 || mois > 12 || jour < 1 || jour > 31) return NaN;
  return mois * 100 + jour;
}

/** La date `md` (mois × 100 + jour) tombe-t-elle dans la plage (bornes incluses, passage du 1er janvier compris) ? */
export function dansPlage(md: number, plage: Plage): boolean {
  const d = moisJour(plage.debut), f = moisJour(plage.fin);
  if (Number.isNaN(d) || Number.isNaN(f)) return false;
  return d <= f ? md >= d && md <= f : md >= d || md <= f;
}

/** Saison du jour (date LOCALE de l'utilisateur) : la première plage qui contient la date, sinon null. */
export function saisonDuJour(date: Date, plages: readonly Plage[] = PLAGES): IdSaison | null {
  const md = (date.getMonth() + 1) * 100 + date.getDate();
  for (const p of plages) if (dansPlage(md, p) && p.saison in SAISONS) return p.saison;
  return null;
}

export function estIdSaison(v: unknown): v is IdSaison {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(SAISONS, v);
}

/**
 * Forçage par l'URL : `?saison=<id>` → cette saison, `?saison=aucune` → null (coupée),
 * absent ou inconnu → `undefined` (on suit le calendrier).
 */
export function saisonForcee(recherche: string): IdSaison | null | undefined {
  const v = new URLSearchParams(recherche).get(PARAM_SAISON);
  if (v === SAISON_AUCUNE) return null;
  return estIdSaison(v) ? v : undefined;
}

/** Saison à afficher : l'URL d'abord, puis le calendrier. */
export function saisonAAfficher(date: Date, recherche: string, plages: readonly Plage[] = PLAGES): IdSaison | null {
  const f = saisonForcee(recherche);
  return f === undefined ? saisonDuJour(date, plages) : f;
}

/**
 * Script en ligne du <head> (app/layout.tsx) : pose `data-saison` sur <html> AVANT le premier
 * rendu, comme le thème, pour que les accessoires (CSS) soient là sans clignoter. Même logique que
 * `saisonAAfficher` (le test les compare jour par jour), écrite en ES5 sans dépendance.
 */
export function scriptSaison(plages: readonly Plage[] = PLAGES): string {
  const donnees = JSON.stringify({
    p: plages.map((p) => [p.saison, moisJour(p.debut), moisJour(p.fin)]),
    s: Object.keys(SAISONS),
    a: ATTRIBUT_SAISON, q: PARAM_SAISON, n: SAISON_AUCUNE,
  });
  return `(function(){try{var c=${donnees},d=new Date(),md=(d.getMonth()+1)*100+d.getDate(),s=null,i,p,`
    + `m=/[?&]${PARAM_SAISON}=([^&#]*)/.exec(location.search),f=m?decodeURIComponent(m[1]):null;`
    + `if(f===c.n)s=null;else if(f&&c.s.indexOf(f)>=0)s=f;else for(i=0;i<c.p.length;i++){p=c.p[i];`
    + `if(c.s.indexOf(p[0])>=0&&(p[1]<=p[2]?md>=p[1]&&md<=p[2]:md>=p[1]||md<=p[2])){s=p[0];break}}`
    + `if(s)document.documentElement.setAttribute(c.a,s)}catch(e){}})()`;
}
