import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { STAGES } from "./stages";
import { PERSOS } from "./persos";
import { changerAction, creerEtatPerso, type EtatPerso } from "./perso";
import { pasCombat, type ReglesCombat } from "./combat";
import { estIntangible } from "./attaques";
import { REBORD, optionsRebord, priseRebord } from "./rebord";
import type { IdPerso } from "./persos/types";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });
const FFA: ReglesCombat = { equipes: false, tirAllie: true };
const PARKING = STAGES.parking; // bord droit en x = 80, y = 0

class Banc {
  precs: EntreeFrame[];
  constructor(public persos: EtatPerso[], public stage = PARKING) { this.precs = persos.map(() => entreeNulle()); }
  pas(entrees: EntreeFrame[], n = 1) {
    for (let i = 0; i < n; i++) {
      pasCombat(this.persos, entrees, this.precs, this.stage, FFA);
      this.precs = entrees;
    }
  }
  /** Joue jusqu'à ce que `cond` soit vraie (au plus `max` frames) ; rend le nombre de frames jouées. */
  jusqua(cond: () => boolean, entrees: () => EntreeFrame[], max = 300): number {
    let i = 0;
    for (; i < max && !cond(); i++) this.pas(entrees());
    return i;
  }
}

/** Perso en chute libre près du bord droit du Parking, tourné vers le rebord. */
function enChute(id: IdPerso, port: number, x: number, y: number, vy = -1): EtatPerso {
  const e = creerEtatPerso(PERSOS[id], port, { x, y }, -1);
  e.auSol = false; e.sol = -1; e.vy = vy;
  changerAction(e, vy > 0 ? "saut" : "chute");
  return e;
}

/** Perso suspendu au bord droit, prise finie (options disponibles). */
function suspendu(id: IdPerso = "tigre"): { banc: Banc; e: EtatPerso } {
  const e = enChute(id, 0, 83, -4);
  const banc = new Banc([e]);
  banc.jusqua(() => e.action === "rebord" && e.fa >= priseRebord(PERSOS[id]), () => [E()]);
  expect(e.action).toBe("rebord");
  return { banc, e };
}

describe("rebord", () => {
  it("saisie automatique en descente, de face, invincible 30 frames", () => {
    const e = enChute("tigre", 0, 83, -4);
    const banc = new Banc([e]);
    banc.jusqua(() => e.action === "rebord", () => [E()], 20);
    expect(e.action).toBe("rebord");
    expect(e.rebord).toBe(1);
    expect(e.auSol).toBe(false);
    expect(e.vx).toBe(0); expect(e.vy).toBe(0);
    expect(e.x).toBeGreaterThan(80);
    expect(e.y).toBeLessThan(0);
    expect(e.intangible).toBeGreaterThanOrEqual(REBORD.invincibilite - 1);
    banc.pas([E()], REBORD.invincibilite);
    expect(estIntangible(e)).toBe(false);
  });

  it("de dos hors d'un up-B : pas de saisie", () => {
    const e = enChute("tigre", 0, 83, -4);
    e.dir = 1;
    const banc = new Banc([e]);
    banc.pas([E()], 12);
    expect(e.action).not.toBe("rebord");
  });

  it("un perso en remontée n'est saisi qu'en descente", () => {
    const e = enChute("tigre", 0, 83, -12, 3.5);
    const banc = new Banc([e]);
    let vyAvant = e.vy;
    for (let i = 0; i < 120 && e.action !== "rebord"; i++) { vyAvant = e.vy; banc.pas([E()]); }
    expect(e.action).toBe("rebord");
    expect(vyAvant).toBeLessThanOrEqual(0);
  });

  it("ledge hog : un seul occupant, l'arrivant n'est pas saisi et tombe", () => {
    const { banc, e } = suspendu("tigre");
    const b = enChute("macron", 1, 83, -2);
    banc.persos.push(b);
    banc.precs.push(entreeNulle());
    banc.pas([E(), E()], 40);
    expect(e.action).toBe("rebord");
    expect(b.action).not.toBe("rebord");
    expect(b.rebord).toBe(-1);
    expect(b.y).toBeLessThan(-20);
  });

  it("invincibilité : aucune à une reprise sans sol ni coup reçu, rendue après un atterrissage", () => {
    const { banc, e } = suspendu("tigre");
    banc.pas([E({ sy: -80 })]); // lâcher
    expect(e.action).toBe("chute");
    banc.pas([E()], 40); // l'invincibilité de la première prise s'épuise en tombant
    e.x = 83; e.y = -4; e.vy = -1; e.vx = 0;
    banc.jusqua(() => e.action === "rebord", () => [E()], 20);
    expect(e.action).toBe("rebord");
    expect(e.prisesRebord).toBe(2);
    expect(estIntangible(e)).toBe(false);
    // touche le sol, revient : invincible de nouveau
    e.x = 40; e.y = 2; e.vy = -1; e.auSol = false; e.sol = -1; changerAction(e, "chute"); e.rebord = -1;
    banc.pas([E()], 3);
    expect(e.prisesRebord).toBe(0);
    const f = enChute("tigre", 0, 83, -4);
    Object.assign(e, { ...f, prisesRebord: e.prisesRebord });
    banc.jusqua(() => e.action === "rebord", () => [E()], 20);
    expect(e.intangible).toBeGreaterThanOrEqual(REBORD.invincibilite - 1);
  });

  it("relevé, roulade, attaque et saut du rebord", () => {
    const releve = suspendu("tigre");
    releve.banc.pas([E({ sx: -60 })]);
    expect(releve.e.action).toBe("rebordReleve");
    releve.banc.jusqua(() => releve.e.action === "attente", () => [E()], 100);
    expect(releve.e.auSol).toBe(true);
    expect(releve.e.x).toBeLessThan(80);
    expect(releve.e.rebord).toBe(-1);

    const roule = suspendu("tigre");
    roule.banc.pas([E({ b: BOUTON.R })]);
    expect(roule.e.action).toBe("rebordRoulade");
    roule.banc.jusqua(() => roule.e.action === "attente", () => [E()], 100);
    expect(roule.e.x).toBeLessThan(releve.e.x - 10);

    const attaque = suspendu("tigre");
    attaque.banc.pas([E({ b: BOUTON.A })]);
    expect(attaque.e.action).toBe("coup");
    expect(attaque.e.coup).toBe("ledgeAttaque");
    expect(attaque.e.auSol).toBe(true);
    expect(estIntangible(attaque.e)).toBe(true);

    const saute = suspendu("tigre");
    const sauts = saute.e.sautsAir;
    saute.banc.pas([E({ b: BOUTON.X })]);
    expect(saute.e.action).toBe("rebordSaut");
    saute.banc.jusqua(() => saute.e.action === "saut", () => [E()], 40);
    expect(saute.e.vy).toBeGreaterThan(0);
    expect(saute.e.y).toBeGreaterThan(0);
    expect(saute.e.sautsAir).toBe(sauts);
  });

  it("au-delà de 100 % les options du rebord sont lentes", () => {
    const o = optionsRebord(PERSOS.tigre, 0), lent = optionsRebord(PERSOS.tigre, 120);
    expect(lent.releveTotal).toBeGreaterThan(o.releveTotal);
    expect(lent.saut).toBeGreaterThan(o.saut);
  });

  it("ledge dash du Tigre : atterrit sur la scène sans intangibilité résiduelle", () => {
    const { banc, e } = suspendu("tigre");
    banc.pas([E({ sx: 80 })]); // lâcher vers l'extérieur
    expect(e.action).toBe("chute");
    banc.pas([E({ b: BOUTON.X, sx: -80 })]); // double saut vers la scène
    banc.jusqua(() => e.y > 2, () => [E({ sx: -80 })], 30);
    banc.pas([E({ b: BOUTON.R, sx: -76, sy: -25 })]); // airdodge vers le sol
    banc.jusqua(() => e.auSol, () => [E()], 30);
    expect(e.auSol).toBe(true);
    expect(e.y).toBe(0);
    expect(e.x).toBeLessThan(80);
    expect(e.action).toBe("wavedash");
    banc.jusqua(() => e.action === "attente", () => [E()], 30);
    expect(e.action).toBe("attente");
    expect(estIntangible(e)).toBe(false);
  });
});

describe("edge cancel", () => {
  it("aérien qui atterrit au bord et le dépasse : landing lag annulé, chute", () => {
    const e = creerEtatPerso(PERSOS.tigre, 0, { x: 75, y: 3 }, 1);
    e.auSol = false; e.sol = -1; e.vx = 1.5; e.vy = -2;
    changerAction(e, "coup"); e.coup = "nair"; e.fa = 5;
    const banc = new Banc([e]);
    const actions: string[] = [];
    for (let i = 0; i < 8; i++) { banc.pas([E()]); actions.push(e.action); }
    expect(actions).toContain("atterrissage");
    expect(e.action).toBe("chute");
    expect(e.lag).toBe(0);
    expect(e.auSol).toBe(false);
  });

  it("coup au sol (spécial) qui glisse hors du bord : chute", () => {
    const e = creerEtatPerso(PERSOS.tigre, 0, { x: 78, y: 0 }, 1);
    e.sol = 0;
    changerAction(e, "coup"); e.coup = "downB"; e.vx = 2.5;
    const banc = new Banc([e]);
    banc.jusqua(() => !e.auSol, () => [E()], 10);
    expect(e.auSol).toBe(false);
    expect(e.action).toBe("chute");
    expect(e.coup).toBe("");
  });
});
