import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "../contrat";
import { configParDefaut } from "../config";
import { creerMonde, DECOMPTE, pasMonde, type MondeBaston } from "../match";
import { changerAction } from "../perso";
import { creerRng } from "../rng";
import { creerObjet } from "../objets";
import { creerProjectile, type Arsenal } from "../projectiles";
import type { IdPerso } from "../persos/types";
import { ecrireMonde, ecrireTrameEntrees, lireMonde, lireSnap, lireTrameEntrees } from "./serialisation";
import { RESEAU_BASTON, type MessageServeur } from "./protocole";
import { SalleBaston, type Sortie } from "./salle";
import { creerPredicteur } from "./prediction";
import { lireMessageClient } from "./validation";
import { creerRegistre } from "./registre";
import { admettre, creerLimiteur } from "./limiteur";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });
const PERSOS6: IdPerso[] = ["kirk", "elsa", "mijote", "durif", "trefle", "macron"];

/** Match à 6 joués au hasard (beaucoup d'états différents). */
function mondeJoue(frames: number, graine = 5): MondeBaston {
  const c = configParDefaut(6);
  c.joueurs.forEach((j, i) => (j.perso = PERSOS6[i]));
  c.stocks = 99;
  const m = creerMonde(c, graine);
  const r = creerRng(graine);
  const boutons = [0, 0, BOUTON.A, BOUTON.B, BOUTON.X, BOUTON.R, BOUTON.Z];
  let en = m.persos.map(() => E());
  for (let i = 0; i < frames; i++) {
    if (i % 5 === 0) en = m.persos.map(() => E({ sx: Math.round(r.suivant() * 160 - 80) | 0, sy: Math.round(r.suivant() * 160 - 80) | 0, b: boutons[Math.floor(r.suivant() * boutons.length)] }));
    pasMonde(m, en);
  }
  return m;
}

describe("sérialisation", () => {
  it("aller-retour exact d'un monde joué, à chaque frame", () => {
    const c = configParDefaut(6);
    c.joueurs.forEach((j, i) => (j.perso = PERSOS6[i]));
    const m = creerMonde(c, 9);
    const r = creerRng(3);
    let en = m.persos.map(() => E());
    for (let i = 0; i < 1500; i++) {
      if (i % 4 === 0) en = m.persos.map(() => E({ sx: Math.round(r.suivant() * 160 - 80) | 0, sy: Math.round(r.suivant() * 160 - 80) | 0, b: [0, BOUTON.A, BOUTON.B, BOUTON.X, BOUTON.R][Math.floor(r.suivant() * 5)] }));
      pasMonde(m, en);
      if (i % 37 === 0) {
        const o = ecrireMonde(m);
        const m2 = lireMonde(o, m.config);
        expect(m2).toEqual(m);
        expect(ecrireMonde(m2)).toEqual(o);
      }
    }
  });

  it("instantané à 6 joueurs, 12 projectiles et 6 objets : 4 096 octets au plus", () => {
    const m = mondeJoue(600);
    const ar: Arsenal = { projectiles: m.projectiles, objets: m.objets, rng: creerRng(1), prochainId: m.prochainId };
    for (let i = 0; i < 12; i++) creerProjectile(ar, m.persos[i % 6], i % 2 ? "rugissement" : "frite", i, 10, 3, 0);
    m.projectiles.forEach((p) => { p.perso = "elsa"; p.touches = "1;2;3;"; p.coup = "neutralB"; });
    for (let i = 0; i < 6; i++) { const o = creerObjet(ar, m.persos[i], "carotte", 1); o.perso = "durif"; }
    for (const p of m.persos) { p.coup = "sideB:S4S"; p.touches = "0:0;1:0;2:0;3:0;4:0;5:0;"; p.stale = "fsmash,fsmash,ftilt,jab1,dair,nair,bair,uair,fair"; changerAction(p, "coup"); }
    const o = ecrireMonde(m);
    expect(o.length).toBeLessThanOrEqual(RESEAU_BASTON.tailleMaxSnap);
    expect(lireMonde(o, m.config)).toEqual(m);
  });

  it("trame d'entrées : 9 octets par entrée, redondance, contrôle", () => {
    const en = [E({ sx: 80, b: BOUTON.A }), E({ sy: -80, l: 140 }), E({ cx: -80, b: BOUTON.START | BOUTON.Z })];
    const t = ecrireTrameEntrees(7, 1000, en);
    expect(t.length).toBe(7 + 3 * 9);
    expect(lireTrameEntrees(t)).toEqual({ numero: 7, frame: 1000, entrees: en });
    t[t.length - 1] ^= 0xff;
    expect(lireTrameEntrees(t)).toBeNull();
  });
});

/** Fil de messages d'une salle vers des clients, avec une latence (ms) par sens. */
function joindre(s: SalleBaston, n: number, ms: number): void {
  for (let i = 1; i <= n; i++) s.ajouter(i, `J${i}`, `jeton${i}`, ms);
}
/** Avance la salle jusqu'à `ms` par pas de 16 ms (le serveur la réveille toutes les 8 ms). */
function avancerSalle(s: SalleBaston, de: number, a: number): Sortie[] {
  const out: Sortie[] = [];
  for (let t = de; t <= a; t += 16) out.push(...s.tic(t));
  out.push(...s.tic(a));
  return out;
}
const textes = (out: Sortie[], a: number) => out.filter((x) => x.texte && (x.a === a || x.a === "tous")).map((x) => x.texte!) as MessageServeur[];

describe("salle", () => {
  it("création, équipe, lancement refusé à un joueur, accepté à deux, réservé à l'hôte", () => {
    const s = new SalleBaston("ABCD", 1, 0);
    s.ajouter(1, "Alice", "a", 0);
    expect(textes(s.recevoir(1, { t: "lancer" }, 0), 1)).toContainEqual({ t: "refus", quoi: "lancer", raison: "joueurs" });
    s.ajouter(2, "Bob", "b", 0);
    s.recevoir(2, { t: "equipe", equipe: 3 }, 0);
    expect(s.etat().joueurs.find((j) => j.id === 2)!.equipe).toBe(3);
    expect(textes(s.recevoir(2, { t: "lancer" }, 0), 2)).toContainEqual({ t: "refus", quoi: "lancer", raison: "hote" });
    const out = s.recevoir(1, { t: "lancer" }, 0);
    expect(s.phase).toBe("match");
    expect(out.some((x) => x.texte?.t === "debut")).toBe(true);
    expect(out.some((x) => x.binaire)).toBe(true);
  });

  it("entrée tardive rembobinée, refusée au travers d'un KO", () => {
    const s = new SalleBaston("ABCD", 2, 0);
    joindre(s, 2, 0);
    s.recevoir(1, { t: "lancer" }, 0);
    const ms = (f: number) => (f * 1000) / 60 + 0.5;
    avancerSalle(s, 0, ms(DECOMPTE + 20));
    const m = s.monde!;
    const f0 = m.frame - 5;
    const avant = ecrireMonde(m);
    s.recevoirEntrees(1, ecrireTrameEntrees(s.numero, f0, [E({ sx: 80 })]));
    expect(s.rembobinages).toBe(1);
    expect(ecrireMonde(m)).not.toEqual(avant);
    // un KO entre la frame tardive et maintenant : pas de rembobinage
    const p = m.persos[1];
    p.y = -500; p.auSol = false; p.sol = -1; changerAction(p, "chute");
    avancerSalle(s, ms(m.frame), ms(m.frame + 2));
    const f1 = m.frame - 2;
    s.recevoirEntrees(2, ecrireTrameEntrees(s.numero, f1, [E({ b: BOUTON.A })]));
    expect(s.rembobinages).toBe(1);
  });

  it("reprise par jeton, et vigilance 3 : déconnexion non reprise en pleine prise", () => {
    const s = new SalleBaston("ABCD", 3, 0);
    joindre(s, 2, 0);
    s.recevoir(1, { t: "lancer" }, 0);
    avancerSalle(s, 0, 4000);
    s.deconnecter(2, 4000);
    const r = s.reprendre("jeton2", 22, 5000)!;
    expect(r).not.toBeNull();
    expect(r.some((x) => x.texte?.t === "debut")).toBe(true);
    expect(s.membre(22)).toBe(true);
    // prise en cours : 1 tient 22 (port 1), puis 1 coupe et ne revient pas
    const m = s.monde!;
    const [a, b] = m.persos;
    a.tient = 1; changerAction(a, "prise"); b.tenuPar = 0; changerAction(b, "tenu");
    s.deconnecter(1, 5000);
    const out = avancerSalle(s, 4000, 5000 + RESEAU_BASTON.repriseMs + 100);
    expect(b.tenuPar).toBe(-1);
    expect(b.action).not.toBe("tenu");
    expect(a.stocks).toBe(0);
    expect(s.phase).toBe("fin");
    expect(out.some((x) => x.texte?.t === "fin" && x.texte.resultat.gagnants.join() === "1")).toBe(true);
  });

  it("fin quand un joueur quitte, revanche quand tous les joueurs connectés ont voté", () => {
    const s = new SalleBaston("ABCD", 4, 0);
    joindre(s, 3, 0);
    s.recevoir(1, { t: "lancer" }, 0);
    s.quitter(3, 10);
    expect(s.phase).toBe("match");
    const m = s.monde!;
    m.persos[1].stocks = 0; m.persos[1].action = "elimine";
    s.quitter(2, 20);
    expect(s.phase).toBe("fin");
    expect(s.ajouter(4, "Dan", "d", 30)[0].texte).toEqual({ t: "refus", quoi: "rejoindre", raison: "phase" });
    const n = s.numero;
    s.recevoir(1, { t: "revanche" }, 40);
    expect(s.phase).toBe("match");
    expect(s.numero).toBe(n + 1);
  });
});

describe("validation, registre, limiteur", () => {
  it("messages valides et invalides", () => {
    expect(lireMessageClient('{"t":"bonjour","v":2,"nom":"Alice"}')).toEqual({ t: "bonjour", v: 2, nom: "Alice" });
    expect(lireMessageClient('{"t":"perso","perso":"zombie"}')).toBeNull();
    expect(lireMessageClient('{"t":"reglages","reglages":{"stocks":500}}')).toBeNull();
    expect(lireMessageClient("pas du json")).toBeNull();
    expect(lireMessageClient('{"t":"equipe","equipe":2}')).toEqual({ t: "equipe", equipe: 2 });
  });
  it("registre : codes à 4 lettres, plafond par adresse", () => {
    const r = creerRegistre({ graine: 1, sallesParIp: 2 });
    const a = r.creer("ip", 0), b = r.creer("ip", 0), c = r.creer("ip", 0);
    expect(a.ok && /^[A-Z]{4}$/.test(a.salle.code)).toBe(true);
    expect(b.ok).toBe(true);
    expect(c.ok).toBe(false);
    if (a.ok) expect(r.salle(a.salle.code.toLowerCase())).toBe(a.salle);
  });
  it("limiteur : rafale puis excédent jeté", () => {
    const l = creerLimiteur(0);
    let jetes = 0;
    for (let i = 0; i < 40; i++) if (admettre(l, "actions", 0) === "jeter") jetes++;
    expect(jetes).toBe(40 - RESEAU_BASTON.actionsRafale);
  });
});

/**
 * Simulation réseau : une vraie salle, n clients qui prédisent ; latence par sens fixe (ms), messages livrés dans l'ordre. Chaque client
 * vise la frame serveur + latence + délai d'entrée. À la fin, entrées neutres : mondes prédits et monde du serveur identiques à l'octet.
 */
function simuler(n: number, latenceMs: number): { serveur: Uint8Array; clients: Uint8Array[] } {
  const s = new SalleBaston("SIMU", 11, 0);
  joindre(s, n, 0);
  const persos = PERSOS6.slice(0, n);
  persos.forEach((p, i) => s.recevoir(i + 1, { t: "perso", perso: p }, 0));
  let fil: { t: number; a: number; s: Sortie }[] = [];
  const envoyer = (out: Sortie[], t: number) => { for (const o of out) for (let k = 1; k <= n; k++) if (o.a === "tous" || o.a === k) fil.push({ t: t + latenceMs, a: k, s: o }); };
  envoyer(s.recevoir(1, { t: "lancer" }, 0), 0);
  const debut = fil.find((x) => x.s.texte?.t === "debut")!.s.texte as Extract<MessageServeur, { t: "debut" }>;
  const preds = Array.from({ length: n }, (_, i) => creerPredicteur(debut.config, debut.graine, debut.ports[i + 1]));
  const versServeur: { t: number; id: number; trame: Uint8Array }[] = [];
  const r = creerRng(77);
  const entreesClient: EntreeFrame[][] = Array.from({ length: n }, () => []);
  const delai = RESEAU_BASTON.delaiDefaut;
  const finEntrees = DECOMPTE + 400;
  const total = DECOMPTE + 560;
  const lat = Math.ceil((latenceMs * 60) / 1000);
  for (let t = 0; t <= (total * 1000) / 60 + 4 * latenceMs; t += 1000 / 60) {
    // serveur
    for (const x of versServeur.filter((x) => x.t <= t)) s.recevoirEntrees(x.id, x.trame);
    for (let i = versServeur.length - 1; i >= 0; i--) if (versServeur[i].t <= t) versServeur.splice(i, 1);
    envoyer(s.tic(t), t);
    // clients
    const arrives = fil.filter((x) => x.t <= t);
    fil = fil.filter((x) => x.t > t);
    for (const x of arrives) if (x.s.binaire) { const sn = lireSnap(x.s.binaire, debut.config); if (sn) preds[x.a - 1].recevoirSnap(x.s.binaire.subarray(2), sn.monde.frame); }
    const frameServeur = s.monde!.frame;
    preds.forEach((p, i) => {
      const cible = Math.min(total, frameServeur + lat + delai);
      for (let f = p.monde.frame + 1; f <= cible; f++) {
        const e = f > finEntrees ? E() : (f % 6 === 0 ? E({ sx: Math.round(r.suivant() * 160 - 80), b: [0, BOUTON.A, BOUTON.X][Math.floor(r.suivant() * 3)] }) : (entreesClient[i][f - 1] ?? E()));
        entreesClient[i][f] = e;
        p.entreeLocale(f, e);
        const red = Array.from({ length: Math.min(RESEAU_BASTON.redondance, f) }, (_, k) => entreesClient[i][f - (Math.min(RESEAU_BASTON.redondance, f) - 1 - k)] ?? E());
        versServeur.push({ t: t + latenceMs, id: i + 1, trame: ecrireTrameEntrees(debut.numero, f, red) });
      }
      p.avancerJusqua(cible);
    });
    if (frameServeur >= total) break;
  }
  // aucun instantané final : chaque client a PRÉDIT la frame finale ; elle doit être celle du serveur, à l'octet
  expect(s.monde!.frame).toBe(total);
  for (const p of preds) { expect(p.monde.frame).toBe(total); expect(p.rollbacks).toBeGreaterThan(10); }
  return { serveur: ecrireMonde(s.monde!), clients: preds.map((p) => ecrireMonde(p.monde)) };
}

describe("simulation réseau", () => {
  for (const [n, lat] of [[2, 30], [2, 120], [6, 60], [6, 120]] as const) {
    it(`${n} clients, ${lat} ms par sens : mondes prédits et serveur identiques à la fin`, () => {
      const r = simuler(n, lat);
      for (const c of r.clients) expect(c).toEqual(r.serveur);
    });
  }
});

describe("version du protocole", () => {
  it("passe à 2 : le moteur a changé (prise, B haut, tap jump, hitboxes d'Elsa), un client v1 est refusé", async () => {
    const { VERSION_BASTON } = await import("./protocole");
    const { versionAcceptee } = await import("./salle");
    expect(VERSION_BASTON).toBe(2);
    expect(versionAcceptee(1)).toBe(false);
    expect(versionAcceptee(2)).toBe(true);
  });
});
