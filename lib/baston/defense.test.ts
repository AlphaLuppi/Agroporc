import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { STAGES } from "./stages";
import { PERSOS } from "./persos";
import { changerAction, creerEtatPerso, type EtatPerso } from "./perso";
import { pasCombat, type EvenementCombat, type ReglesCombat } from "./combat";
import { SHIELD } from "./formules";
import { PRISES } from "./prises";
import type { IdPerso } from "./persos/types";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });
const FFA: ReglesCombat = { equipes: false, tirAllie: true };

class Banc {
  precs: EntreeFrame[];
  evenements: EvenementCombat[] = [];
  constructor(public persos: EtatPerso[], public stage = STAGES.parking) { this.precs = persos.map(() => entreeNulle()); }
  pas(entrees: EntreeFrame[], n = 1) {
    for (let i = 0; i < n; i++) {
      const r = pasCombat(this.persos, entrees, this.precs, this.stage, FFA);
      this.evenements.push(...r.combat);
      this.precs = entrees;
    }
  }
}
const perso = (id: IdPerso, port: number, x: number, dir: 1 | -1) => creerEtatPerso(PERSOS[id], port, { x, y: 0 }, dir);

/** Met un perso en tumble au-dessus du sol, en chute. */
function enTumble(e: EtatPerso, y: number) {
  e.auSol = false; e.sol = -1; e.y = y; e.vy = 0; e.kbx = 0; e.kby = -1;
  changerAction(e, "tumble"); e.hitstun = 300;
}

describe("défense, prises, tech", () => {
  it("powershield : aucun dégât au shield ; shield normal : usé", () => {
    const essai = (retard: number) => {
      const a = perso("tigre", 0, -4, 1), b = perso("tigre", 1, 6, -1);
      const banc = new Banc([a, b]);
      const debut = PERSOS.tigre.coups.ftilt.hitboxes[0].debut;
      banc.pas([E({ b: BOUTON.A, sx: 50 }), E()]);
      banc.pas([E(), E()], Math.max(0, debut - 1 - retard));
      banc.pas([E(), E({ b: BOUTON.R })], retard + 1);
      const s = banc.evenements.find((x) => x.t === "shield");
      return { s, shield: b.shield };
    };
    const ps = essai(1);
    expect(ps.s && ps.s.t === "shield" && ps.s.powershield).toBe(true);
    expect(ps.shield).toBeGreaterThan(SHIELD.sante - 1);
    const normal = essai(8);
    expect(normal.s && normal.s.t === "shield" && normal.s.powershield).toBe(false);
    expect(normal.shield).toBeLessThan(SHIELD.sante - 5);
  });

  it("shield break au-delà de la santé, puis étourdi au sol", () => {
    const a = perso("mijote", 0, -10, 1), b = perso("tigre", 1, 6, -1);
    b.shield = 5;
    const banc = new Banc([a, b]);
    banc.pas([E(), E({ b: BOUTON.R })]);
    banc.pas([E({ b: BOUTON.A, sx: 80 }), E({ b: BOUTON.R })]);
    for (let i = 0; i < 60 && b.action !== "shieldCasse"; i++) banc.pas([E(), E({ b: BOUTON.R })]);
    expect(b.action).toBe("shieldCasse");
    for (let i = 0; i < 200 && b.action === "shieldCasse"; i++) banc.pas([E(), E()]);
    expect(b.action).toBe("etourdi");
  });

  it("une prise bat le shield", () => {
    const a = perso("tigre", 0, -4, 1), b = perso("macron", 1, 5, -1);
    const banc = new Banc([a, b]);
    banc.pas([E(), E({ b: BOUTON.R })], 3);
    expect(b.action).toBe("shield");
    banc.pas([E({ b: BOUTON.Z }), E({ b: BOUTON.R })]);
    for (let i = 0; i < 15 && b.action !== "tenu"; i++) banc.pas([E(), E({ b: BOUTON.R })]);
    expect(a.action).toBe("prise");
    expect(b.action).toBe("tenu");
    expect(a.tient).toBe(1);
  });

  it("prises mutuelles à la même frame : annulées, sans dépendre de l'ordre", () => {
    const jouer = (ordre: 0 | 1) => {
      const a = perso("tigre", 0, -4, 1), b = perso("tigre", 1, 4, -1);
      const persos = ordre ? [b, a] : [a, b];
      const banc = new Banc(persos);
      banc.pas(persos.map(() => E({ b: BOUTON.Z })));
      banc.pas(persos.map(() => E()), 12);
      return [a.action, b.action, a.tient, b.tient];
    };
    expect(jouer(0)).toEqual(jouer(1));
    expect(jouer(0)[2]).toBe(-1);
  });

  it("tech dans les 20 frames avant le contact, missed tech au-delà", () => {
    const essai = (avance: number) => {
      const b = perso("tigre", 1, 0, 1);
      enTumble(b, 0.01 + 1 * (avance + 0)); // atteint le sol en `avance` frames environ
      b.kby = 0; b.vy = -1; b.y = avance; // chute de 1 u par frame (gravité ajoutée)
      const banc = new Banc([b]);
      banc.pas([E({ b: BOUTON.L })]);
      for (let i = 0; i < 80 && !b.auSol; i++) banc.pas([E()]);
      return b.action;
    };
    expect(essai(8)).toBe("tech");
    expect(essai(60)).toBe("couche");
  });

  it("verrou : pas de nouvel essai de tech dans les 40 frames d'un appui", () => {
    const b = perso("tigre", 1, 0, 1);
    enTumble(b, 120); b.kby = 0; b.vy = -0.5;
    const banc = new Banc([b]);
    banc.pas([E({ b: BOUTON.L })]);
    banc.pas([E()], 20);
    banc.pas([E({ b: BOUTON.L })]); // trop tôt : ignoré
    for (let i = 0; i < 200 && !b.auSol; i++) banc.pas([E()]);
    expect(b.action).toBe("couche");
  });

  it("missed tech puis jab reset : relevé forcé sans intangibilité", () => {
    const a = perso("tigre", 0, -4, 1), b = perso("mijote", 1, 4, -1);
    changerAction(b, "couche");
    const banc = new Banc([a, b]);
    banc.pas([E({ b: BOUTON.A }), E()]);
    for (let i = 0; i < 10 && b.action === "couche"; i++) banc.pas([E(), E()]);
    expect(b.pourcent).toBeGreaterThan(0);
    while (b.hitlag > 0) banc.pas([E(), E()]);
    expect(b.action).toBe("releve");
    expect(b.intangible).toBe(0);
    banc.pas([E(), E()], 3);
    expect(b.intangible).toBe(0);
  });

  it("grab release au sol : les deux persos reprennent la main à la même frame", () => {
    const a = perso("tigre", 0, -4, 1), b = perso("macron", 1, 5, -1);
    const banc = new Banc([a, b]);
    banc.pas([E({ b: BOUTON.Z }), E()]);
    for (let i = 0; i < 15 && b.action !== "tenu"; i++) banc.pas([E(), E()]);
    expect(b.action).toBe("tenu");
    for (let i = 0; i < 300 && b.action === "tenu"; i++) banc.pas([E(), E({ b: i % 2 ? BOUTON.A : 0 })]);
    expect(a.action).toBe("lache");
    expect(b.action).toBe("lache");
    let fa = 0, fb = 0;
    for (let i = 1; i < 60; i++) {
      banc.pas([E(), E()]);
      if (!fa && a.action === "attente") fa = i;
      if (!fb && b.action === "attente") fb = i;
    }
    expect(fa).toBe(PRISES.relacheTenant);
    expect(fb - fa).toBe(PRISES.relacheTenu - PRISES.relacheTenant);
  });

  it("lancer : la victime part avec le knockback du lancer", () => {
    const a = perso("mijote", 0, -4, 1), b = perso("tigre", 1, 5, -1);
    const banc = new Banc([a, b]);
    banc.pas([E({ b: BOUTON.Z }), E()]);
    for (let i = 0; i < 15 && b.action !== "tenu"; i++) banc.pas([E(), E()]);
    banc.pas([E({ sx: 80 }), E()]);
    for (let i = 0; i < 80 && b.tenuPar >= 0; i++) banc.pas([E(), E()]);
    banc.pas([E(), E()], 2);
    expect(b.pourcent).toBeGreaterThan(0);
    expect(b.kbx).toBeGreaterThan(0);
  });
});
