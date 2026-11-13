/**
 * Sérialisation binaire EXACTE du monde de La Baston du Midi (instantané du serveur) et des trames d'entrées. Petit-boutiste, `DataView`.
 * Schémas tirés des objets du moteur eux-mêmes (clés triées) : nombre → Float64 s'il est déclaré flottant, Int32 sinon ; booléen → octet ;
 * chaîne → longueur (u8) + UTF-8. Un champ ajouté à `EtatPerso`, `EtatProjectile` ou `EtatObjet` entre donc tout seul dans le codec
 * (le test d'aller-retour vérifie qu'un champ entier n'a jamais de partie décimale). La config du match n'est pas envoyée (message `debut`).
 */
import type { EntreeFrame } from "../contrat";
import { entreeNulle } from "../contrat";
import { creerEtatPerso, type EtatPerso } from "../perso";
import { PERSOS } from "../persos";
import type { EtatProjectile } from "../projectiles";
import type { EtatObjet } from "../objets";
import type { ConfigMatch } from "../config";
import type { MondeBaston } from "../match";
import { OCTETS_ENTREE, TRAME } from "./protocole";

type Genre = "f" | "i" | "b" | "s";
type Schema = readonly [string, Genre][];

const FLOTTANTS_PERSO = new Set(["x", "y", "vx", "vy", "kbx", "kby", "pourcent", "kbAttente", "angleAttente", "shield", "sp1", "sp2", "capeChute"]);
const FLOTTANTS_PROJ = new Set(["x", "y", "vx", "vy", "mult"]);

function schemaDe(exemple: object, flottants: ReadonlySet<string>): Schema {
  return Object.keys(exemple).sort().map((k) => {
    const v = (exemple as Record<string, unknown>)[k];
    const g: Genre = typeof v === "string" ? "s" : typeof v === "boolean" ? "b" : flottants.has(k) ? "f" : "i";
    return [k, g] as [string, Genre];
  });
}

export const SCHEMA_PERSO: Schema = schemaDe(creerEtatPerso(PERSOS.tigre, 0, { x: 0, y: 0 }, 1), FLOTTANTS_PERSO);
const exempleProjectile: EtatProjectile = {
  id: 0, perso: "tigre", type: "", port: 0, coup: "", x: 0, y: 0, vx: 0, vy: 0, age: 0, dir: 1, mult: 1, touches: "", retour: 0, toucheProprio: false, fini: false,
};
export const SCHEMA_PROJECTILE: Schema = schemaDe(exempleProjectile, FLOTTANTS_PROJ);
const exempleObjet: EtatObjet = {
  id: 0, perso: "durif", type: "", tirage: -1, port: 0, porteur: -1, phase: "sol", x: 0, y: 0, vx: 0, vy: 0, age: 0, meche: -1, lance: false, touches: "", fini: false,
};
export const SCHEMA_OBJET: Schema = schemaDe(exempleObjet, FLOTTANTS_PROJ);

class Ecrivain {
  buf = new ArrayBuffer(2048);
  dv = new DataView(this.buf);
  n = 0;
  private place(k: number) {
    if (this.n + k <= this.buf.byteLength) return;
    const nb = new ArrayBuffer(Math.max(this.buf.byteLength * 2, this.n + k));
    new Uint8Array(nb).set(new Uint8Array(this.buf, 0, this.n));
    this.buf = nb; this.dv = new DataView(nb);
  }
  u8(v: number) { this.place(1); this.dv.setUint8(this.n, v); this.n += 1; }
  i8(v: number) { this.place(1); this.dv.setInt8(this.n, v); this.n += 1; }
  u16(v: number) { this.place(2); this.dv.setUint16(this.n, v, true); this.n += 2; }
  u32(v: number) { this.place(4); this.dv.setUint32(this.n, v >>> 0, true); this.n += 4; }
  i32(v: number) {
    if (!Number.isInteger(v)) throw new Error(`entier attendu : ${v}`);
    this.place(4); this.dv.setInt32(this.n, v, true); this.n += 4;
  }
  f64(v: number) { this.place(8); this.dv.setFloat64(this.n, v, true); this.n += 8; }
  s(v: string) {
    const b = new TextEncoder().encode(v);
    if (b.length > 255) throw new Error("chaîne trop longue");
    this.u8(b.length); this.place(b.length); new Uint8Array(this.buf, this.n, b.length).set(b); this.n += b.length;
  }
  fin(): Uint8Array { return new Uint8Array(this.buf.slice(0, this.n)); }
}

class Lecteur {
  dv: DataView;
  n = 0;
  constructor(private b: Uint8Array) { this.dv = new DataView(b.buffer, b.byteOffset, b.byteLength); }
  u8() { return this.dv.getUint8(this.n++); }
  i8() { return this.dv.getInt8(this.n++); }
  u16() { const v = this.dv.getUint16(this.n, true); this.n += 2; return v; }
  u32() { const v = this.dv.getUint32(this.n, true); this.n += 4; return v; }
  i32() { const v = this.dv.getInt32(this.n, true); this.n += 4; return v; }
  f64() { const v = this.dv.getFloat64(this.n, true); this.n += 8; return v; }
  s() { const l = this.u8(); const v = new TextDecoder().decode(this.b.subarray(this.n, this.n + l)); this.n += l; return v; }
}

function ecrireObjet(w: Ecrivain, o: object, sc: Schema) {
  const r = o as Record<string, unknown>;
  for (const [k, g] of sc) {
    const v = r[k];
    if (g === "f") w.f64(v as number);
    else if (g === "i") w.i32(v as number);
    else if (g === "b") w.u8(v ? 1 : 0);
    else w.s(v as string);
  }
}
function lireObjet<T>(r: Lecteur, sc: Schema): T {
  const o: Record<string, unknown> = {};
  for (const [k, g] of sc) o[k] = g === "f" ? r.f64() : g === "i" ? r.i32() : g === "b" ? r.u8() === 1 : r.s();
  return o as T;
}
function ecrireEntree(w: Ecrivain, e: EntreeFrame, controle = 0) {
  w.i8(e.sx); w.i8(e.sy); w.i8(e.cx); w.i8(e.cy); w.u8(e.l); w.u8(e.r); w.u16(e.b); w.u8(controle & 0xff);
}
function lireEntree(r: Lecteur): { e: EntreeFrame; controle: number } {
  const e = entreeNulle();
  e.sx = r.i8(); e.sy = r.i8(); e.cx = r.i8(); e.cy = r.i8(); e.l = r.u8(); e.r = r.u8(); e.b = r.u16();
  return { e, controle: r.u8() };
}

/** Monde → octets (sans la config). */
export function ecrireMonde(m: MondeBaston): Uint8Array {
  const w = new Ecrivain();
  w.i32(m.frame); w.s(m.phase); w.i32(m.decompte); w.i32(m.chrono); w.u8(m.suddenDeath ? 1 : 0); w.u32(m.rng); w.i32(m.prochainId); w.s(m.stage);
  w.u8(m.gagnants.length); for (const g of m.gagnants) w.i8(g);
  w.u8(m.persos.length); for (const p of m.persos) ecrireObjet(w, p, SCHEMA_PERSO);
  for (const e of m.entreesPrec) ecrireEntree(w, e);
  w.u8(m.projectiles.length); for (const p of m.projectiles) ecrireObjet(w, p, SCHEMA_PROJECTILE);
  w.u8(m.objets.length); for (const o of m.objets) ecrireObjet(w, o, SCHEMA_OBJET);
  return w.fin();
}

/** Octets → monde (la config vient du message `debut`). */
export function lireMonde(b: Uint8Array, config: ConfigMatch): MondeBaston {
  const r = new Lecteur(b);
  const frame = r.i32(), phase = r.s() as MondeBaston["phase"], decompte = r.i32(), chrono = r.i32(), suddenDeath = r.u8() === 1, rng = r.u32();
  const prochainId = r.i32(), stage = r.s() as MondeBaston["stage"];
  const gagnants = Array.from({ length: r.u8() }, () => r.i8());
  const n = r.u8();
  const persos = Array.from({ length: n }, () => lireObjet<EtatPerso>(r, SCHEMA_PERSO));
  const entreesPrec = Array.from({ length: n }, () => lireEntree(r).e);
  const projectiles = Array.from({ length: r.u8() }, () => lireObjet<EtatProjectile>(r, SCHEMA_PROJECTILE));
  const objets = Array.from({ length: r.u8() }, () => lireObjet<EtatObjet>(r, SCHEMA_OBJET));
  return { frame, phase, decompte, chrono, suddenDeath, rng, prochainId, persos, projectiles, objets, entreesPrec, stage, config, gagnants };
}

/** Trame `snap` : type, numéro du match, monde. */
export function ecrireSnap(numero: number, m: MondeBaston): Uint8Array {
  const corps = ecrireMonde(m);
  const t = new Uint8Array(corps.length + 2);
  t[0] = TRAME.snap; t[1] = numero & 0xff; t.set(corps, 2);
  return t;
}
export function lireSnap(t: Uint8Array, config: ConfigMatch): { numero: number; monde: MondeBaston } | null {
  if (t.length < 3 || t[0] !== TRAME.snap) return null;
  return { numero: t[1], monde: lireMonde(t.subarray(2), config) };
}

/** Trame `entrees` : la plus récente est pour `frame`, les précédentes pour les frames d'avant (redondance). */
export function ecrireTrameEntrees(numero: number, frame: number, entrees: readonly EntreeFrame[]): Uint8Array {
  const w = new Ecrivain();
  w.u8(TRAME.entrees); w.u8(numero & 0xff); w.u32(frame); w.u8(entrees.length);
  entrees.forEach((e, i) => ecrireEntree(w, e, frame - (entrees.length - 1 - i)));
  return w.fin();
}
export function lireTrameEntrees(t: Uint8Array): { numero: number; frame: number; entrees: EntreeFrame[] } | null {
  if (t.length < 7 || t[0] !== TRAME.entrees) return null;
  const r = new Lecteur(t);
  r.u8();
  const numero = r.u8(), frame = r.u32(), n = r.u8();
  if (n === 0 || t.length !== 7 + n * OCTETS_ENTREE) return null;
  const entrees: EntreeFrame[] = [];
  for (let i = 0; i < n; i++) {
    const { e, controle } = lireEntree(r);
    if (controle !== ((frame - (n - 1 - i)) & 0xff)) return null;
    entrees.push(e);
  }
  return { numero, frame, entrees };
}
