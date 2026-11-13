import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { STAGES } from "./stages";
import { PERSOS } from "./persos";
import { creerEtatPerso, type EtatPerso } from "./perso";
import { pasCombat, type EvenementCombat, type ReglesCombat } from "./combat";
import { angleApresDI, knockback } from "./formules";
import type { IdPerso } from "./persos/types";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });
const FFA: ReglesCombat = { equipes: false, tirAllie: true };

class Banc {
  precs: EntreeFrame[];
  evenements: EvenementCombat[] = [];
  constructor(public persos: EtatPerso[], public regles = FFA, public stage = STAGES.parking) {
    this.precs = persos.map(() => entreeNulle());
  }
  pas(entrees: EntreeFrame[], n = 1) {
    for (let i = 0; i < n; i++) {
      const r = pasCombat(this.persos, entrees, this.precs, this.stage, this.regles);
      this.evenements.push(...r.combat);
      this.precs = entrees;
    }
  }
  attendre(n: number) { this.pas(this.persos.map(() => E()), n); }
}
const perso = (id: IdPerso, port: number, x: number, dir: 1 | -1, equipe = port) => creerEtatPerso(PERSOS[id], port, { x, y: 0 }, dir, equipe);

describe("combat", () => {
  it("trade à la même frame : résultat identique en permutant les persos", () => {
    const jouer = (ordre: 0 | 1) => {
      // deux aériens (pas de clank) actifs à la même frame
      const a = perso("tigre", 0, -3, 1), b = perso("tigre", 1, 3, -1);
      for (const p of [a, b]) { p.auSol = false; p.y = 40; p.action = "chute"; }
      const persos = ordre === 0 ? [a, b] : [b, a];
      const banc = new Banc(persos, FFA, STAGES.parking);
      banc.pas(persos.map(() => E({ b: BOUTON.A })));
      banc.attendre(30);
      return { a: JSON.stringify(a), b: JSON.stringify(b) };
    };
    const r0 = jouer(0), r1 = jouer(1);
    expect(r0).toEqual(r1);
    const a = JSON.parse(r0.a), b = JSON.parse(r0.b);
    expect(a.pourcent).toBeGreaterThan(0);
    expect(b.pourcent).toBeGreaterThan(0);
  });

  it("clank : deux coups au sol de dégâts proches qui se croisent font rebondir les deux", () => {
    const hx = PERSOS.tigre.coups.ftilt.hitboxes[0].x;
    const a = perso("tigre", 0, -hx, 1), b = perso("tigre", 1, hx, -1);
    const banc = new Banc([a, b]);
    banc.pas([E({ b: BOUTON.A, sx: 50 }), E({ b: BOUTON.A, sx: -50 })]);
    banc.attendre(PERSOS.tigre.coups.ftilt.hitboxes[0].debut);
    expect(banc.evenements.some((e) => e.t === "clank")).toBe(true);
    expect(a.action).toBe("rebond");
    expect(b.action).toBe("rebond");
    expect(a.pourcent).toBe(0);
    expect(b.pourcent).toBe(0);
  });

  it("un aérien qui atterrit prend le landing lag L-cancelé, sans aucun bouton", () => {
    const t = perso("tigre", 0, 0, 1);
    const banc = new Banc([t]);
    banc.pas([E({ b: BOUTON.X })]);
    banc.attendre(PERSOS.tigre.attributs.jumpSquat + 1);
    expect(t.auSol).toBe(false);
    banc.pas([E({ b: BOUTON.A, sx: 80 })]); // fair
    expect(t.coup).toBe("fair");
    let n = 0;
    while (!t.auSol && n++ < 200) banc.attendre(1);
    expect(t.action).toBe("atterrissage");
    expect(t.lag).toBe(PERSOS.tigre.coups.fair.landingLag);
    expect(t.lag).toBeLessThan(PERSOS.tigre.coups.fair.landingLagNormal!);
  });

  it("crouch cancel : moins de knockback accroupi", () => {
    const kb = (accroupi: boolean) => {
      const a = perso("mijote", 0, -10, 1), b = perso("tigre", 1, 4, -1);
      b.pourcent = 60;
      const banc = new Banc([a, b]);
      if (accroupi) banc.pas([E(), E({ sy: -80 })], 3);
      banc.pas([E({ b: BOUTON.A, sx: 50 }), E({ sy: accroupi ? -80 : 0 })]);
      for (let i = 0; i < 40 && b.pourcent === 60; i++) banc.pas([E(), E({ sy: accroupi ? -80 : 0 })]);
      const t = banc.evenements.find((e) => e.t === "touche");
      return t && t.t === "touche" ? t.kb : 0;
    };
    const debout = kb(false), cc = kb(true);
    expect(debout).toBeGreaterThan(0);
    expect(cc).toBeCloseTo(debout * (2 / 3), 6);
  });

  it("staling : le même coup répété fait moins de dégâts", () => {
    const a = perso("tigre", 0, -4, 1), b = perso("mijote", 1, 4, -1);
    const banc = new Banc([a, b]);
    const degats: number[] = [];
    for (let k = 0; k < 2; k++) {
      banc.pas([E({ b: BOUTON.A, sy: -50 }), E()]);
      banc.attendre(40);
      b.x = 4; b.y = 0; b.auSol = true; b.kbx = b.kby = 0; b.action = "attente"; b.hitstun = 0;
      a.x = -4; a.action = "attente"; a.coup = "";
    }
    for (const e of banc.evenements) if (e.t === "touche") degats.push(e.degats);
    expect(degats).toHaveLength(2);
    expect(degats[1]).toBeCloseTo(degats[0] * 0.91, 6);
  });

  it("tir allié désactivé : un coéquipier n'inflige rien", () => {
    const a = perso("tigre", 0, -4, 1, 0), b = perso("macron", 1, 4, -1, 0);
    const banc = new Banc([a, b], { equipes: true, tirAllie: false });
    banc.pas([E({ b: BOUTON.A }), E()]);
    banc.attendre(20);
    expect(b.pourcent).toBe(0);
    const c = perso("tigre", 0, -4, 1, 0), d = perso("macron", 1, 4, -1, 0);
    const banc2 = new Banc([c, d], { equipes: true, tirAllie: true });
    banc2.pas([E({ b: BOUTON.A }), E()]);
    banc2.attendre(20);
    expect(d.pourcent).toBeGreaterThan(0);
  });

  it("hitstun et tumble : un gros coup met en tumble pour ⌊KB × 0,4⌋ frames", () => {
    const a = perso("mijote", 0, -10, 1), b = perso("tigre", 1, 4, -1);
    b.pourcent = 120;
    const banc = new Banc([a, b]);
    banc.pas([E({ b: BOUTON.A, sx: 80 }), E()]); // fsmash
    for (let i = 0; i < 60 && b.pourcent === 120; i++) banc.attendre(1);
    const t = banc.evenements.find((e) => e.t === "touche")!;
    expect(t.t === "touche" && t.kb).toBeGreaterThan(80);
    expect(b.action).toBe("tumble");
    expect(b.hitstun).toBe(Math.floor((t as { kb: number }).kb * 0.4));
  });

  it("DI : l'angle de lancement tourne de 18° au plus", () => {
    const a = perso("mijote", 0, -10, 1), b = perso("tigre", 1, 4, -1);
    b.pourcent = 80;
    const banc = new Banc([a, b]);
    banc.pas([E({ b: BOUTON.A, sx: 80 }), E()]);
    for (let i = 0; i < 60 && b.pourcent === 80; i++) banc.attendre(1);
    const avant = b.angleAttente;
    // DI vers le bas pendant tout le hitlag
    while (b.hitlag > 0) banc.pas([E(), E({ sx: 0, sy: -80 })]);
    const apres = b.angleAttente;
    expect(Math.abs(apres - avant)).toBeGreaterThan(0);
    expect(Math.abs(apres - avant)).toBeLessThanOrEqual(18 + 1e-9);
    expect(apres).toBeCloseTo(angleApresDI(avant, 0, -1), 9);
    expect(Math.hypot(b.kbx, b.kby)).toBeGreaterThan(0);
  });

  it("knockback de la formule appliqué à la victime", () => {
    const a = perso("tigre", 0, -4, 1), b = perso("mijote", 1, 4, -1);
    const banc = new Banc([a, b]);
    banc.pas([E({ b: BOUTON.A }), E()]);
    banc.attendre(10);
    const t = banc.evenements.find((e) => e.t === "touche")!;
    if (t.t !== "touche") throw new Error();
    const h = PERSOS.tigre.coups.jab1.hitboxes[0];
    expect(t.kb).toBeCloseTo(knockback({ p: t.degats, d: t.degats, poids: PERSOS.mijote.attributs.poids, kbg: h.kbg, bkb: h.bkb, wdsk: h.wdsk }), 6);
  });
});
