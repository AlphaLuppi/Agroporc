import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { STAGES } from "./stages";
import { changerAction } from "./perso";
import { creerRng } from "./rng";
import { configParDefaut, normaliserConfig, type ConfigMatch } from "./config";
import { creerMonde, DECOMPTE, empreinte, emprunterStock, MATCH, pasMonde, resultat, retirerJoueur, type MondeBaston } from "./match";
import type { IdPerso } from "./persos/types";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });
const neutres = (m: MondeBaston) => m.persos.map(() => E());

function monde(n: number, opts: Partial<ConfigMatch> = {}, persos?: IdPerso[]): MondeBaston {
  const c = configParDefaut(n);
  if (persos) c.joueurs.forEach((j, i) => (j.perso = persos[i]));
  const m = creerMonde({ ...c, ...opts, joueurs: opts.joueurs ?? c.joueurs }, 3);
  for (let i = 0; i < DECOMPTE; i++) pasMonde(m, neutres(m));
  return m;
}
const tuer = (m: MondeBaston, port: number) => {
  const e = m.persos.find((p) => p.port === port)!;
  e.y = STAGES[m.stage].blast.b - 10; e.auSol = false; e.sol = -1; changerAction(e, "chute");
};

describe("configuration", () => {
  it("1v1 par défaut = tournoi : 4 stocks, 8 minutes", () => {
    const c = configParDefaut(2);
    expect(c.stocks).toBe(4);
    expect(c.dureeMin).toBe(8);
    expect(c.equipes).toBe(false);
    expect(c.tirAllie).toBe(true);
    expect(c.joueurs.length).toBe(2);
  });
  it("bornes des réglages", () => {
    const c = normaliserConfig({ ...configParDefaut(3), stocks: 500, dureeMin: 1 });
    expect(c.stocks).toBe(99);
    expect(c.dureeMin).toBe(2);
    expect(normaliserConfig({ ...configParDefaut(3), dureeMin: null }).dureeMin).toBeNull();
  });
});

describe("match", () => {
  it("2 à 6 joueurs : apparitions distinctes, décompte puis jeu", () => {
    for (let n = 2; n <= 6; n++) {
      const c = configParDefaut(n);
      const m = creerMonde(c, 1);
      expect(m.phase).toBe("decompte");
      expect(new Set(m.persos.map((p) => p.x)).size).toBe(n);
      for (let i = 0; i < DECOMPTE; i++) pasMonde(m, neutres(m));
      expect(m.phase).toBe("jeu");
    }
  });

  it("KO : stock perdu, plateforme de respawn, invincible en la quittant", () => {
    const m = monde(2);
    tuer(m, 0);
    const ev = pasMonde(m, neutres(m));
    expect(ev.some((x) => x.t === "ko" && x.port === 0)).toBe(true);
    const e = m.persos[0];
    expect(e.stocks).toBe(3);
    expect(e.action).toBe("respawn");
    expect(e.pourcent).toBe(0);
    for (let i = 0; i < MATCH.delaiRespawn + 5; i++) pasMonde(m, neutres(m));
    expect(e.x).toBe(STAGES[m.stage].respawns[0].x);
    expect(e.y).toBe(STAGES[m.stage].respawns[0].y);
    pasMonde(m, [E({ sx: 80 }), E()]);
    expect(e.action).toBe("chute");
    expect(e.invincible).toBeGreaterThanOrEqual(MATCH.invincibleRespawn - 1);
  });

  it("FFA : fini quand un seul joueur a encore des stocks", () => {
    const m = monde(3, { stocks: 1 });
    tuer(m, 0); pasMonde(m, neutres(m));
    expect(m.phase).toBe("jeu");
    tuer(m, 2); pasMonde(m, neutres(m));
    expect(m.phase).toBe("fin");
    expect(resultat(m).gagnants).toEqual([1]);
  });

  it("équipes : fini quand une seule équipe reste", () => {
    const c = configParDefaut(4);
    c.equipes = true; c.stocks = 1;
    c.joueurs.forEach((j, i) => (j.equipe = i < 2 ? 0 : 1));
    const m = monde(4, c);
    tuer(m, 0); pasMonde(m, neutres(m));
    expect(m.phase).toBe("jeu");
    tuer(m, 1); pasMonde(m, neutres(m));
    expect(m.phase).toBe("fin");
    expect(resultat(m).gagnants).toEqual([2, 3]);
  });

  it("vigilance 1 : égalité au temps en FFA à 6, seuls les ex-aequo passent en sudden death", () => {
    const m = monde(6);
    const [a, b, c, d, e, f] = m.persos;
    a.stocks = 2; a.pourcent = 40;
    b.stocks = 2; b.pourcent = 40;
    c.stocks = 2; c.pourcent = 80;
    d.stocks = 1; d.pourcent = 0;
    e.stocks = 2; e.pourcent = 40;
    f.stocks = 0; changerAction(f, "elimine");
    m.chrono = 1;
    const ev = pasMonde(m, neutres(m));
    expect(m.phase).toBe("jeu");
    expect(m.suddenDeath).toBe(true);
    expect(ev.some((x) => x.t === "suddenDeath")).toBe(true);
    for (const p of [a, b, e]) { expect(p.stocks).toBe(1); expect(p.pourcent).toBe(300); }
    for (const p of [c, d, f]) { expect(p.stocks).toBe(0); expect(p.action).toBe("elimine"); }
    // un seul vainqueur au temps : pas de sudden death
    const m2 = monde(3);
    m2.persos[0].pourcent = 10; m2.persos[1].pourcent = 20; m2.persos[2].pourcent = 30;
    m2.chrono = 1;
    pasMonde(m2, neutres(m2));
    expect(m2.phase).toBe("fin");
    expect(resultat(m2).gagnants).toEqual([0]);
  });

  it("vigilance 3 : retrait en pleine prise, projectiles retirés, le dernier camp gagne", () => {
    const m = monde(2, {}, ["tigre", "macron"]);
    const [a, b] = m.persos;
    a.tient = 1; changerAction(a, "prise");
    b.tenuPar = 0; changerAction(b, "tenu");
    m.projectiles.push({ id: 99, perso: "tigre", type: "rugissement", port: 0, coup: "neutralB", x: 0, y: 5, vx: 5, vy: 0, age: 1, dir: 1, mult: 1, touches: "", retour: 0, toucheProprio: false, fini: false });
    const ev = retirerJoueur(m, 0);
    expect(a.stocks).toBe(0);
    expect(a.action).toBe("elimine");
    expect(b.tenuPar).toBe(-1);
    expect(b.action).not.toBe("tenu");
    expect(m.projectiles.length).toBe(0);
    expect(m.phase).toBe("fin");
    expect(resultat(m).gagnants).toEqual([1]);
    expect(ev.some((x) => x.t === "fin")).toBe(true);
    // en plein hitlag : la victime finit son hitlag et reprend la main
    const m2 = monde(3);
    const v = m2.persos[1];
    v.hitlag = 5; v.kbAttente = 30; v.angleAttente = 45; v.dernierAgresseur = 0; changerAction(v, "hitstun"); v.hitstun = 12;
    retirerJoueur(m2, 0);
    for (let i = 0; i < 40; i++) pasMonde(m2, neutres(m2));
    expect(["attente", "chute", "atterrissage"]).toContain(v.action);
  });

  it("vigilance 5 : emprunt de stock", () => {
    // refusé en FFA
    const ffa = monde(3, { stocks: 1 });
    tuer(ffa, 0); pasMonde(ffa, neutres(ffa));
    expect(emprunterStock(ffa, 0)).toBe(false);
    // équipes 2v2 à 1 stock chacun : refusé, le coéquipier n'a qu'un stock
    const c = configParDefaut(4);
    c.equipes = true; c.stocks = 3;
    c.joueurs.forEach((j, i) => (j.equipe = i % 2));
    const m = monde(4, c);
    const [p0, , p2] = m.persos;
    p0.stocks = 1; p2.stocks = 1;
    tuer(m, 0); pasMonde(m, neutres(m));
    expect(p0.action).toBe("elimine");
    expect(emprunterStock(m, 0)).toBe(false);
    // le coéquipier a 3 stocks : accepté par A, réapparition sur une plateforme de respawn
    p2.stocks = 3;
    const en = neutres(m); en[0] = E({ b: BOUTON.A });
    const ev = pasMonde(m, en);
    expect(ev.some((x) => x.t === "emprunt")).toBe(true);
    expect(p0.stocks).toBe(1);
    expect(p2.stocks).toBe(2);
    expect(p0.action).toBe("respawn");
    for (let i = 0; i < MATCH.delaiRespawn + 2; i++) pasMonde(m, neutres(m));
    expect(STAGES[m.stage].respawns.some((r) => r.x === p0.x && r.y === p0.y)).toBe(true);
    // toute l'équipe éliminée : refusé (et le match est fini)
    const m3 = monde(4, { ...c, stocks: 1 });
    tuer(m3, 0); tuer(m3, 2); pasMonde(m3, neutres(m3));
    expect(emprunterStock(m3, 0)).toBe(false);
    expect(m3.phase).toBe("fin");
  });

  it("déterminisme : un match de 3 600 frames à entrées tirées a la même empreinte", () => {
    const jouer = () => {
      const c = configParDefaut(4);
      c.joueurs.forEach((j, i) => (j.perso = (["tigre", "elsa", "durif", "macron"] as IdPerso[])[i]));
      c.stocks = 99;
      const m = creerMonde(c, 1234);
      const r = creerRng(99);
      const boutons = [0, 0, 0, BOUTON.A, BOUTON.B, BOUTON.X, BOUTON.R, BOUTON.Z];
      let en = neutres(m);
      for (let i = 0; i < 3600; i++) {
        if (i % 4 === 0) en = m.persos.map(() => E({
          sx: Math.round(r.suivant() * 160 - 80), sy: Math.round(r.suivant() * 160 - 80), b: boutons[Math.floor(r.suivant() * boutons.length)],
        }));
        pasMonde(m, en);
      }
      return empreinte(m);
    };
    const a = jouer(), b = jouer();
    expect(a).toBe(b);
    expect(a.length).toBeGreaterThan(6);
  });
});
