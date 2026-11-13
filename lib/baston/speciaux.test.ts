import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { STAGES } from "./stages";
import { PERSOS } from "./persos";
import { changerAction, creerEtatPerso, type EtatPerso } from "./perso";
import { pasCombat, type EvenementCombat, type ReglesCombat } from "./combat";
import { coupDe, hitboxesActives } from "./attaques";
import { SHIELD } from "./formules";
import { creerArsenal, type Arsenal } from "./projectiles";
import { creerObjet, tirer } from "./objets";
import { creerRng } from "./rng";
import type { IdPerso } from "./persos/types";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });
const FFA: ReglesCombat = { equipes: false, tirAllie: true };
const B = BOUTON.B;

class Banc {
  precs: EntreeFrame[];
  ev: EvenementCombat[] = [];
  ar: Arsenal;
  constructor(public persos: EtatPerso[], public stage = STAGES.parking, graine = 7) {
    this.precs = persos.map(() => entreeNulle());
    this.ar = creerArsenal(graine);
  }
  pas(entrees: EntreeFrame[], n = 1) {
    for (let i = 0; i < n; i++) {
      const r = pasCombat(this.persos, entrees, this.precs, this.stage, FFA, this.ar);
      this.ev.push(...r.combat);
      this.precs = entrees;
    }
  }
  /** un seul perso : entrées du premier, les autres neutres */
  p1(en: EntreeFrame, n = 1) { this.pas([en, ...this.persos.slice(1).map(() => E())], n); }
  jusqua(cond: () => boolean, en: () => EntreeFrame[], max = 400): number {
    let i = 0;
    for (; i < max && !cond(); i++) this.pas(en());
    return i;
  }
  touches(vic: number) { return this.ev.filter((x) => x.t === "touche" && x.vic === vic); }
}
const perso = (id: IdPerso, port: number, x: number, dir: 1 | -1, y = 0): EtatPerso => {
  const e = creerEtatPerso(PERSOS[id], port, { x, y }, dir);
  if (y !== 0) { e.auSol = false; e.sol = -1; changerAction(e, "chute"); } else e.sol = 0;
  return e;
};
/** Frames (après le pas, `fa`) où le coup a au moins une hitbox active. */
function framesActives(e: EtatPerso, banc: Banc, n: number, en: EntreeFrame = E()): number[] {
  const out: number[] = [];
  for (let i = 0; i < n && e.action === "coup"; i++) {
    banc.p1(en);
    if (hitboxesActives(e).length > 0) out.push(e.fa);
  }
  return out;
}
const lancer = (banc: Banc, en: EntreeFrame) => banc.p1(en);

describe("Le Tigre", () => {
  it("rugissement laser : part à la frame 4 à 5 u/frame", () => {
    const t = perso("tigre", 0, 0, 1);
    const banc = new Banc([t]);
    lancer(banc, E({ b: B }));
    banc.p1(E(), 2);
    expect(banc.ar.projectiles.length).toBe(0);
    banc.p1(E());
    expect(banc.ar.projectiles.length).toBe(1);
    const p = banc.ar.projectiles[0];
    const x = p.x;
    banc.p1(E());
    expect(p.x - x).toBeCloseTo(5, 6);
  });

  it("griffe réflecteur : hitbox à la frame 1, jump cancel à la frame 4, renvoie le rugissement", () => {
    const t = perso("tigre", 0, 0, 1);
    const banc = new Banc([t]);
    lancer(banc, E({ b: B, sy: -80 }));
    expect(t.coup).toBe("downB");
    expect(hitboxesActives(t).length).toBeGreaterThan(0);
    banc.p1(E({ b: B }), 2);
    expect(hitboxesActives(t).length).toBe(0);
    banc.p1(E({ b: B | BOUTON.X }));
    expect(t.action).toBe("jumpSquat");

    const a = perso("tigre", 0, -40, 1), b = perso("tigre", 1, 0, -1);
    const duel = new Banc([a, b]);
    duel.pas([E({ b: B }), E()]);
    let shine = false;
    for (let i = 0; i < 30; i++) {
      const p = duel.ar.projectiles[0];
      const proche = p && Math.abs(p.x - b.x) < 14;
      duel.pas([E(), E(proche || shine ? { b: B, sy: -80 } : {})]);
      if (proche) shine = true;
      if (duel.ar.projectiles[0]?.port === 1) break;
    }
    const p = duel.ar.projectiles[0];
    expect(p.port).toBe(1);
    expect(p.vx).toBeLessThan(0);
    expect(b.pourcent).toBe(0);
  });

  it("bond griffu : hitbox des frames 17 à 20, long déplacement", () => {
    const t = perso("tigre", 0, -60, 1);
    const banc = new Banc([t]);
    lancer(banc, E({ b: B, sx: 80 }));
    const x0 = t.x;
    const f = framesActives(t, banc, 30);
    expect(f[0]).toBe(17);
    expect(f[f.length - 1]).toBe(20);
    expect(t.x - x0).toBeGreaterThan(40);
  });

  it("saut enflammé : charge, départ dans l'une des 8 directions, hitbox à la frame 44, chute spéciale", () => {
    const t = perso("tigre", 0, 0, 1, 40);
    const banc = new Banc([t]);
    lancer(banc, E({ b: B, sy: 80 }));
    const f = framesActives(t, banc, 100, E({ sx: 60, sy: 50 }));
    expect(f).toContain(44);
    expect(f).toContain(20);
    expect(f).not.toContain(36);
    expect(t.action).toBe("chuteSpeciale");
    // départ à 45° (stick à 40°, arrondi à la direction la plus proche des 8)
    const u = perso("tigre", 0, 0, 1, 40);
    const b2 = new Banc([u]);
    lancer(b2, E({ b: B, sy: 80 }));
    b2.p1(E({ sx: 60, sy: 50 }), 44);
    expect(Math.atan2(u.vy, u.vx) * 180 / Math.PI).toBeCloseTo(45, 3);
  });
});

describe("Elsa", () => {
  it("frite chargée : plus rapide chargée qu'à vide", () => {
    const vitesse = (tenue: number) => {
      const e = perso("elsa", 0, 0, 1);
      const banc = new Banc([e]);
      lancer(banc, E({ b: B }));
      banc.p1(E({ b: B }), tenue);
      banc.jusqua(() => banc.ar.projectiles.length > 0, () => [E()], 60);
      return banc.ar.projectiles[0].vx;
    };
    const vide = vitesse(0), pleine = vitesse(80);
    expect(vide).toBeGreaterThan(0);
    expect(pleine).toBeCloseTo(PERSOS.elsa.projectiles.find((p) => p.id === "frite")!.vitesseMax!, 6);
    expect(pleine).toBeGreaterThan(vide * 2);
  });

  it("burger boomerang : part à la frame 5, revient et Elsa le rattrape ; un seul à la fois", () => {
    const e = perso("elsa", 0, 0, 1);
    const banc = new Banc([e]);
    lancer(banc, E({ b: B, sx: 80 }));
    banc.p1(E(), 3);
    expect(banc.ar.projectiles.length).toBe(0);
    banc.p1(E());
    expect(banc.ar.projectiles[0].type).toBe("burger");
    let loin = 0, revenu = false;
    for (let i = 0; i < 200 && banc.ar.projectiles.length > 0; i++) {
      banc.p1(E());
      const p = banc.ar.projectiles[0];
      if (p) { loin = Math.max(loin, p.x - e.x); if (p.retour === 1) revenu = true; }
      if (i === 10) { lancer(banc, E({ b: B, sx: 80 })); }
    }
    expect(loin).toBeGreaterThan(40);
    expect(revenu).toBe(true);
    expect(banc.ar.projectiles.length).toBe(0);
    expect(banc.ar.objets.length).toBe(0);
  });

  it("cocotte-minute : sortie, lancée, explose au contact", () => {
    const e = perso("elsa", 0, -20, 1), v = perso("mijote", 1, 10, -1);
    const banc = new Banc([e, v]);
    banc.pas([E({ b: B, sy: -80 }), E()]);
    banc.jusqua(() => e.action !== "coup", () => [E(), E()], 60);
    expect(e.objet).toBeGreaterThan(0);
    expect(banc.ar.objets[0].phase).toBe("tenu");
    banc.pas([E({ b: BOUTON.A }), E()]);
    expect(e.objet).toBe(-1);
    banc.jusqua(() => v.pourcent > 0, () => [E(), E()], 60);
    expect(v.pourcent).toBeGreaterThan(0);
    expect(banc.ar.objets.length).toBe(0);
  });

  it("tourbillon de louche : hitbox des frames 8 à 14 au sol ; en l'air elle monte puis chute spéciale", () => {
    const e = perso("elsa", 0, 0, 1);
    const banc = new Banc([e]);
    lancer(banc, E({ b: B, sy: 80 }));
    const f = framesActives(e, banc, 100);
    expect(f[0]).toBe(8);
    const a = perso("elsa", 0, 0, 1, 120);
    const b2 = new Banc([a]);
    lancer(b2, E({ b: B, sy: 80 }));
    const y0 = a.y;
    b2.p1(E(), 20);
    expect(a.y).toBeGreaterThan(y0);
    b2.jusqua(() => a.action !== "coup", () => [E()], 100);
    expect(a.action).toBe("chuteSpeciale");
  });

  it("chaîne du passe-plat : tether au rebord en l'air", () => {
    const e = perso("elsa", 0, 110, -1, -10);
    const banc = new Banc([e]);
    lancer(banc, E({ b: BOUTON.Z }));
    banc.jusqua(() => e.action === "rebord", () => [E()], 40);
    expect(e.action).toBe("rebord");
  });
});

describe("Le chef de La Mijote", () => {
  it("coup de cocotte en fonte : hitboxes des frames 70 à 76", () => {
    const m = perso("mijote", 0, 0, 1);
    const banc = new Banc([m]);
    lancer(banc, E({ b: B }));
    const f = framesActives(m, banc, 130);
    expect(f[0]).toBe(70);
    expect(f[f.length - 1]).toBe(76);
  });

  it("plongeon sur le client : saisit, avance et plaque la victime au sol", () => {
    const m = perso("mijote", 0, -10, 1), v = perso("macron", 1, 8, -1);
    const banc = new Banc([m, v]);
    banc.pas([E({ b: B, sx: 80 }), E()]);
    banc.jusqua(() => v.tenuPar === 0, () => [E(), E()], 40);
    expect(v.tenuPar).toBe(0);
    banc.jusqua(() => m.action !== "coup", () => [E(), E()], 120);
    expect(v.pourcent).toBeGreaterThan(10);
    expect(v.action).toBe("couche");
    expect(m.x).toBeGreaterThan(-10);
  });

  it("remontée en sauce : saisit en l'air et projette ; à vide, chute spéciale", () => {
    const m = perso("mijote", 0, 0, 1, 30), v = perso("trefle", 1, 6, -1, 40);
    v.vy = 0;
    const banc = new Banc([m, v]);
    banc.pas([E({ b: B, sy: 80 }), E()]);
    banc.jusqua(() => v.tenuPar === 0 || m.action !== "coup", () => [E(), E()], 40);
    expect(v.tenuPar).toBe(0);
    banc.jusqua(() => v.tenuPar < 0, () => [E(), E()], 120);
    expect(v.pourcent).toBeGreaterThan(0);
    expect(["hitstun", "tumble"]).toContain(v.action);
    const seul = perso("mijote", 0, 0, 1, 30);
    const b2 = new Banc([seul]);
    lancer(b2, E({ b: B, sy: 80 }));
    b2.jusqua(() => seul.action !== "coup", () => [E()], 100);
    expect(seul.action).toBe("chuteSpeciale");
  });

  it("coup de pied pesant : avance au sol (frames 14 à 34), plonge en l'air et atterrit en lag spécial", () => {
    const m = perso("mijote", 0, -40, 1);
    const banc = new Banc([m]);
    lancer(banc, E({ b: B, sy: -80 }));
    const x0 = m.x;
    const f = framesActives(m, banc, 80);
    expect(f[0]).toBe(14);
    expect(f[f.length - 1]).toBe(34);
    expect(m.x - x0).toBeGreaterThan(20);
    const a = perso("mijote", 0, -40, 1, 25);
    const b2 = new Banc([a]);
    lancer(b2, E({ b: B, sy: -80 }));
    b2.jusqua(() => a.auSol, () => [E()], 60);
    expect(a.action).toBe("atterrissageSpecial");
    expect(a.x).toBeGreaterThan(-40);
  });
});

describe("Sylvain Durif", () => {
  it("lévitation cosmique : saut tenu, il plane à hauteur fixe 150 frames, une fois par saut", () => {
    const d = perso("durif", 0, 0, 1);
    const banc = new Banc([d]);
    banc.jusqua(() => !d.auSol && d.vy <= 0, () => [E({ b: BOUTON.X })], 80);
    const y = d.y;
    banc.p1(E({ b: BOUTON.X }), 140);
    expect(d.y).toBeCloseTo(y, 6);
    banc.p1(E({ b: BOUTON.X }), 20);
    expect(d.y).toBeLessThan(y);
  });

  it("carottes : tirages rares dans les proportions de P+ avec un hasard semé", () => {
    const tirages = PERSOS.durif.projectiles.find((p) => p.id === "carotte")!.tirages!;
    const poids = tirages.map((t) => t.poids), total = poids.reduce((s, x) => s + x, 0);
    const rng = creerRng(42), n = 20000, compte = poids.map(() => 0);
    for (let i = 0; i < n; i++) compte[tirer(poids, rng.suivant())]++;
    compte.forEach((c, i) => expect(Math.abs(c / n - poids[i] / total)).toBeLessThan(0.01));
    // au sol, le bas-B arrache une carotte qu'il tient
    const d = perso("durif", 0, 0, 1);
    const banc = new Banc([d]);
    lancer(banc, E({ b: B, sy: -80 }));
    banc.jusqua(() => d.action !== "coup", () => [E()], 40);
    expect(d.objet).toBeGreaterThan(0);
    expect(banc.ar.objets[0].type).toBe("carotte");
    expect(banc.ar.objets[0].tirage).toBeGreaterThanOrEqual(0);
  });

  it("halo cosmique : un coup dans la fenêtre est contré, les spores touchent l'attaquant", () => {
    const d = perso("durif", 0, 0, 1), a = perso("tigre", 1, 9, -1);
    const banc = new Banc([d, a]);
    banc.pas([E({ b: B }), E()], 1);
    const debut = PERSOS.tigre.coups.ftilt.hitboxes[0].debut;
    banc.pas([E(), E()], Math.max(0, 9 - debut));
    banc.pas([E(), E({ b: BOUTON.A, sx: -50 })]);
    banc.jusqua(() => a.pourcent > 0, () => [E(), E()], 60);
    expect(d.pourcent).toBe(0);
    expect(a.pourcent).toBeGreaterThan(0);
  });

  it("cape blanche : monte puis plane plus lentement que sa chute normale", () => {
    const d = perso("durif", 0, 0, 1, 40);
    const banc = new Banc([d]);
    lancer(banc, E({ b: B, sy: 80 }));
    const f = framesActives(d, banc, 100);
    expect(f[0]).toBe(6);
    banc.p1(E(), 30);
    expect(d.action).toBe("chuteSpeciale");
    expect(-d.vy).toBeLessThan(PERSOS.durif.attributs.chuteMax);
    expect(d.vy).toBeLessThan(0);
  });

  it("plongeon du Grand Monarque : hitbox des frames 23 à 47, avance", () => {
    const d = perso("durif", 0, -40, 1);
    const banc = new Banc([d]);
    lancer(banc, E({ b: B, sx: 80 }));
    const x0 = d.x;
    const f = framesActives(d, banc, 90);
    expect(f[0]).toBe(23);
    expect(f[f.length - 1]).toBe(47);
    expect(d.x - x0).toBeGreaterThan(30);
  });
});

describe("Le chef du Bistrot Trèfle", () => {
  it("coup de couteau chargé : casse un shield plein chargé à fond, pas à vide", () => {
    const essai = (tenue: number) => {
      const t = perso("trefle", 0, -6, 1), v = perso("tigre", 1, 8, -1);
      const banc = new Banc([t, v]);
      banc.pas([E({ b: B }), E({ b: BOUTON.R })]);
      banc.pas([E({ b: B }), E({ b: BOUTON.R })], tenue);
      banc.jusqua(() => t.action !== "coup", () => [E(), E({ b: BOUTON.R })], 120);
      return v;
    };
    expect(essai(0).action).not.toBe("shieldCasse");
    expect(essai(0).shield).toBeGreaterThan(0);
    const plein = essai(70);
    expect(["shieldCasse", "etourdi"]).toContain(plein.action);
  });

  it("enchaînement en quatre temps : quatre coups d'affilée, le dernier frappe", () => {
    const t = perso("trefle", 0, 0, 1);
    const banc = new Banc([t]);
    lancer(banc, E({ b: B, sx: 80 }));
    const vus: string[] = [t.coup];
    for (let i = 0; i < 200 && t.action === "coup"; i++) {
      banc.p1(E(i % 2 === 0 && vus.length < 4 ? { b: B } : {}));
      if (vus[vus.length - 1] !== t.coup && t.action === "coup") vus.push(t.coup);
    }
    expect(vus).toEqual(["sideB", "sideB:S2Hi", "sideB:S3S", "sideB:S4S"]);
  });

  it("parade à la planche : contre un coup dans la fenêtre et riposte", () => {
    const t = perso("trefle", 0, 0, 1), a = perso("tigre", 1, 9, -1);
    const banc = new Banc([t, a]);
    banc.pas([E({ b: B, sy: -80 }), E({ b: BOUTON.A, sx: -50 })]);
    banc.jusqua(() => a.pourcent > 0 || t.pourcent > 0, () => [E(), E()], 60);
    expect(t.pourcent).toBe(0);
    expect(a.pourcent).toBeGreaterThan(0);
    expect(t.coup).toBe("downB:riposte");
  });

  it("taillade montante : hitbox à la frame 5, monte, chute spéciale", () => {
    const t = perso("trefle", 0, 0, 1, 30);
    const banc = new Banc([t]);
    lancer(banc, E({ b: B, sy: 80 }));
    const y0 = t.y;
    const f = framesActives(t, banc, 60);
    expect(f[0]).toBe(5);
    expect(t.action).toBe("chuteSpeciale");
    expect(Math.max(t.y, y0)).toBeGreaterThan(y0);
  });

  it("tipper « Goulaf » plus fort que le coup « Sportif »", () => {
    const frappe = (dist: number) => {
      const t = perso("trefle", 0, 0, 1), v = perso("mijote", 1, dist, -1);
      const banc = new Banc([t, v]);
      banc.pas([E({ cx: 80 }), E()]);
      banc.jusqua(() => v.pourcent > 0 || t.action !== "coup", () => [E(), E()], 60);
      return banc.ev.find((x) => x.t === "touche");
    };
    const pointe = frappe(20.5), pres = frappe(5);
    expect(pointe && pointe.t === "touche" && pointe.tipper).toBe(true);
    expect(pres && pres.t === "touche" && pres.tipper).toBe(false);
    if (pointe?.t === "touche" && pres?.t === "touche") expect(pointe.degats).toBeGreaterThan(pres.degats);
  });
});

describe("Macron", () => {
  it("Macron Punch : hitboxes des frames 53 à 57", () => {
    const m = perso("macron", 0, 0, 1);
    const banc = new Banc([m]);
    lancer(banc, E({ b: B }));
    const f = framesActives(m, banc, 110);
    expect(f[0]).toBe(53);
    expect(f[f.length - 1]).toBe(57);
  });

  it("Macron Punch en B-reverse : se retourne et inverse son élan", () => {
    const m = perso("macron", 0, 0, 1, 40);
    m.vx = 1;
    const banc = new Banc([m]);
    lancer(banc, E({ b: B }));
    banc.p1(E({ sx: -80 }));
    expect(m.dir).toBe(-1);
    expect(m.vx).toBeLessThan(0);
    // wavebounce : B en se retournant (stick arrière), puis coup de stick vers l'avant
    const w = perso("macron", 0, 0, 1, 40);
    w.vx = 1;
    const b2 = new Banc([w]);
    b2.p1(E({ sx: -50 }));
    lancer(b2, E({ b: B }));
    expect(w.dir).toBe(-1);
    expect(w.vx).toBeGreaterThan(0);
    b2.p1(E({ sx: 80 }));
    expect(w.dir).toBe(1);
    expect(w.vx).toBeLessThan(0);
  });

  it("Uppercut Jupiter : au contact, frappe vers le haut (frames 84 à 88) ; à vide, s'arrête à la frame 80", () => {
    const m = perso("macron", 0, -30, 1), v = perso("tigre", 1, 0, -1);
    const banc = new Banc([m, v]);
    banc.pas([E({ b: B, sx: 80 }), E()]);
    banc.jusqua(() => v.pourcent > 0, () => [E(), E()], 100);
    expect(m.fa).toBeGreaterThanOrEqual(84);
    expect(m.fa).toBeLessThanOrEqual(88);
    const seul = perso("macron", 0, -60, 1);
    const b2 = new Banc([seul]);
    lancer(b2, E({ b: B, sx: 80 }));
    const n = b2.jusqua(() => seul.action !== "coup", () => [E()], 200);
    expect(n).toBe(79);
  });

  it("saisie qui grimpe : attrape en l'air et projette", () => {
    const m = perso("macron", 0, 0, 1, 30), v = perso("elsa", 1, 6, -1, 42);
    v.vy = 0;
    const banc = new Banc([m, v]);
    banc.pas([E({ b: B, sy: 80 }), E()]);
    banc.jusqua(() => v.tenuPar === 0 || m.action !== "coup", () => [E(), E()], 40);
    expect(v.tenuPar).toBe(0);
    banc.jusqua(() => v.tenuPar < 0, () => [E(), E()], 100);
    expect(v.pourcent).toBeGreaterThan(0);
  });

  it("glissade en costume : avance au sol, hitbox dès la frame 15", () => {
    const m = perso("macron", 0, -40, 1);
    const banc = new Banc([m]);
    lancer(banc, E({ b: B, sy: -80 }));
    const x0 = m.x;
    const f = framesActives(m, banc, 80);
    expect(f[0]).toBe(15);
    expect(m.x - x0).toBeGreaterThan(20);
  });
});

describe("techniques et objets", () => {
  it("reverse aerial rush : saut pendant le demi-tour de la course, de dos et l'élan vers l'avant", () => {
    const t = perso("tigre", 0, -50, 1);
    const banc = new Banc([t]);
    banc.p1(E({ sx: 80 }));
    banc.jusqua(() => t.action === "course", () => [E({ sx: 80 })], 40);
    banc.p1(E({ sx: 80 }), 5);
    banc.p1(E({ sx: -80 }));
    expect(t.action).toBe("demiTour");
    banc.p1(E({ b: BOUTON.X }));
    banc.jusqua(() => !t.auSol, () => [E()], 10);
    expect(t.dir).toBe(-1);
    expect(t.vx).toBeGreaterThan(0);
  });

  it("powershield : renvoie un projectile", () => {
    const a = perso("tigre", 0, -40, 1), b = perso("macron", 1, 0, -1);
    const banc = new Banc([a, b]);
    banc.pas([E({ b: B }), E()]);
    let leve = false;
    for (let i = 0; i < 30 && !(banc.ar.projectiles[0]?.port === 1); i++) {
      const p = banc.ar.projectiles[0];
      const proche = p && Math.abs(p.x - b.x) < 10;
      banc.pas([E(), E(proche || leve ? { b: BOUTON.R } : {})]);
      if (proche) leve = true;
    }
    expect(banc.ar.projectiles[0]?.port).toBe(1);
    expect(b.shield).toBeGreaterThan(SHIELD.sante - 1);
  });

  it("Z-drop : l'objet tombe sans vitesse et sans hitbox", () => {
    const d = perso("durif", 0, 0, 1, 40);
    const banc = new Banc([d]);
    const o = creerObjet(banc.ar, d, "carotte", 0);
    banc.p1(E({ b: BOUTON.Z }));
    expect(d.objet).toBe(-1);
    expect(o.phase).toBe("vol");
    expect(o.lance).toBe(false);
    expect(o.vx).toBe(0);
  });

  it("rattrapage : un objet lancé vers un perso qui appuie sur A finit dans sa main", () => {
    const d = perso("durif", 0, -20, 1), c = perso("tigre", 1, 10, -1);
    const banc = new Banc([d, c]);
    creerObjet(banc.ar, d, "carotte", 0);
    banc.pas([E({ b: BOUTON.Z }), E()]);
    let attrape = false;
    for (let i = 0; i < 20 && !attrape; i++) {
      const o = banc.ar.objets[0];
      const proche = o && Math.abs(o.x - c.x) < 9;
      banc.pas([E(), E(proche ? { b: BOUTON.A } : {})]);
      attrape = c.objet > 0;
    }
    expect(attrape).toBe(true);
    expect(c.pourcent).toBe(0);
  });

  it("coupDe lit les suites et la riposte", () => {
    const t = perso("trefle", 0, 0, 1);
    t.action = "coup"; t.coup = "sideB:S4S";
    expect(coupDe(t)?.nom).toBe("Tranche finale");
    t.coup = "downB:riposte";
    expect(coupDe(t)?.nom).toBe("Riposte à la planche");
  });
});
