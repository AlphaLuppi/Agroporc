import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { creerRng } from "./rng";
import { STAGES } from "./stages";
import { PERSOS } from "./persos";
import { creerEtatPerso, type EtatPerso } from "./perso";
import { pasMouvement } from "./mouvement";

const kirk = PERSOS.kirk;
const A = kirk.attributs;
const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });

/** Joue une suite d'entrées ; rend l'état et l'historique des positions. */
const precs = new WeakMap<EtatPerso, EntreeFrame>();
function jouer(e: EtatPerso, entrees: EntreeFrame[], stage = STAGES.parking) {
  let prec = precs.get(e) ?? entreeNulle();
  const ys: number[] = [], xs: number[] = [];
  for (const en of entrees) {
    pasMouvement(e, en, prec, stage);
    prec = en;
    ys.push(e.y); xs.push(e.x);
  }
  precs.set(e, prec);
  return { ys, xs };
}
const n = (k: number, en: EntreeFrame) => Array.from({ length: k }, () => en);

/** Apex d'un saut de vitesse v0 sous gravité g (position mise à jour, puis gravité). */
function apex(v0: number, g: number): number {
  let y = 0, v = v0, max = 0;
  while (v > 0) { y += v; v -= g; max = Math.max(max, y); }
  return max;
}

describe("tap jump", () => {
  it("désactivé par défaut : stick écrasé vers le haut ne saute pas ; activé, il saute", () => {
    const off = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    jouer(off, [E(), ...n(30, E({ sy: 80 }))]);
    expect(off.y).toBe(0);
    const on = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    let prec = entreeNulle();
    let max = 0;
    for (const en of [E(), ...n(30, E({ sy: 80 }))]) { pasMouvement(on, en, prec, STAGES.parking, true); prec = en; max = Math.max(max, on.y); }
    expect(max).toBeGreaterThan(5);
  });
});

describe("mouvement", () => {
  it("short hop et full hop de Kirk conformes à ses attributs", () => {
    const court = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    const r1 = jouer(court, [E({ b: BOUTON.X }), ...n(80, E())]);
    expect(Math.max(...r1.ys)).toBeCloseTo(apex(A.vitesseSaut0Court, A.gravite), 6);
    const long = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    const r2 = jouer(long, [...n(10, E({ b: BOUTON.X })), ...n(80, E())]);
    expect(Math.max(...r2.ys)).toBeCloseTo(apex(A.vitesseSaut0Long, A.gravite), 6);
    expect(Math.max(...r2.ys)).toBeGreaterThan(Math.max(...r1.ys));
  });

  it("fast-fall seulement après l'apex", () => {
    const e = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    jouer(e, [...n(A.jumpSquat + 3, E({ b: BOUTON.X }))]);
    expect(e.vy).toBeGreaterThan(0);
    const vy = e.vy;
    jouer(e, [E({ sy: -80 })]);
    expect(e.fastFall).toBe(false);
    expect(e.vy).toBeCloseTo(vy - A.gravite, 9);
    while (e.vy > 0) jouer(e, [E()]);
    jouer(e, [E({ sy: -80 })]);
    expect(e.fastFall).toBe(true);
    expect(e.vy).toBe(-A.chuteRapide);
  });

  it("wavedash à l'angle le plus plat plus long qu'à 45°", () => {
    const distance = (sx: number, sy: number) => {
      const e = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
      jouer(e, [E({ b: BOUTON.X }), ...n(A.jumpSquat - 1, E()), E({ sx, sy, b: BOUTON.R }), ...n(40, E())]);
      expect(e.auSol).toBe(true);
      return e.x;
    };
    const plat = distance(76, -25);
    const qq = distance(57, -57);
    expect(plat).toBeGreaterThan(qq);
    expect(qq).toBeGreaterThan(0);
  });

  it("airdodge horizontal à la sortie du jump squat : il reste en l'air (pas de wavedash sans composante vers le bas)", () => {
    const e = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    jouer(e, [E({ b: BOUTON.X }), ...n(A.jumpSquat - 1, E()), E({ sx: 80, sy: 0, b: BOUTON.R })]);
    expect(e.action).toBe("airdodge");
    expect(e.auSol).toBe(false);
    expect(e.y).toBeGreaterThan(0);
  });

  it("le wavedash donne 10 frames d'atterrissage", () => {
    const e = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    jouer(e, [E({ b: BOUTON.X }), ...n(A.jumpSquat - 1, E()), E({ sx: 76, sy: -25, b: BOUTON.R })]);
    // le saut soulève d'abord le perso : il retombe en quelques frames
    for (let i = 0; i < 4 && e.action !== "wavedash"; i++) jouer(e, [E()]);
    expect(e.action).toBe("wavedash");
    let f = 1; // la frame d'atterrissage compte
    while (e.action === "wavedash") { jouer(e, [E()]); f++; }
    expect(f).toBe(10);
  });

  it("dash dance : un smash opposé pendant le dash repart dans l'autre sens", () => {
    const e = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    jouer(e, [E({ sx: 80 })]);
    expect(e.action).toBe("dash");
    expect(e.dir).toBe(1);
    jouer(e, n(4, E({ sx: 80 })));
    jouer(e, [E({ sx: -80 })]);
    expect(e.action).toBe("dash");
    expect(e.dir).toBe(-1);
    expect(e.vx).toBeLessThan(0);
  });

  it("dash tenu jusqu'au bout : course", () => {
    const e = creerEtatPerso(kirk, 0, { x: 0, y: 0 }, 1);
    jouer(e, n(A.dureeDash + 2, E({ sx: 80 })));
    expect(e.action).toBe("course");
  });

  it("waveland sur une plateforme traversable", () => {
    const e = creerEtatPerso(kirk, 0, { x: 20, y: 40 }, 1);
    e.auSol = false; e.action = "chute"; e.vy = -1;
    jouer(e, n(3, E()), STAGES.toit);
    jouer(e, [E({ sx: 76, sy: -25, b: BOUTON.R })], STAGES.toit);
    jouer(e, n(20, E()), STAGES.toit);
    expect(e.auSol).toBe(true);
    expect(e.y).toBe(28);
  });

  it("smash bas sur une plateforme traversable : on passe à travers", () => {
    const e = creerEtatPerso(kirk, 0, { x: 30, y: 28 }, 1);
    jouer(e, [E(), E({ sy: -80 }), ...n(3, E())], STAGES.toit);
    expect(e.y).toBeLessThan(28);
    expect(e.auSol).toBe(false);
  });

  it("la marche s'arrête au bord (on vacille), la course en tombe", () => {
    const e = creerEtatPerso(kirk, 0, { x: 76, y: 0 }, 1);
    jouer(e, n(40, E({ sx: 40 })));
    expect(e.auSol).toBe(true);
    expect(e.x).toBeLessThanOrEqual(80);
    const c = creerEtatPerso(kirk, 0, { x: 60, y: 0 }, 1);
    jouer(c, n(40, E({ sx: 80 })));
    expect(c.auSol).toBe(false);
    expect(c.y).toBeLessThan(0);
  });

  it("déterminisme sur 600 frames d'entrées tirées", () => {
    const run = () => {
      const rng = creerRng(42);
      const e = creerEtatPerso(PERSOS.durif, 0, { x: 0, y: 0 }, 1);
      const entrees: EntreeFrame[] = [];
      for (let i = 0; i < 600; i++) {
        const r = () => Math.floor(rng.suivant() * 161) - 80;
        entrees.push(E({ sx: r(), sy: r(), b: rng.suivant() < 0.2 ? BOUTON.X : rng.suivant() < 0.1 ? BOUTON.R : 0 }));
      }
      jouer(e, entrees, STAGES.toit);
      return JSON.stringify(e);
    };
    expect(run()).toBe(run());
  });
});
