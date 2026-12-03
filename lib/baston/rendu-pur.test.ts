import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { PERSOS } from "./persos";
import { changerAction, creerEtatPerso } from "./perso";
import { creerAnimateur, distancePoses, framesDetente, JOINTS, type Pose } from "./anim";
import { ID_PERSOS } from "./persos/types";
import { cadrer, CAMERA, contientTout } from "./camera";
import { effetsContinus, effetsDepuis, SEUIL_IMPACT, SEUIL_SILLAGE } from "./effets-modele";
import { commentaire, COMMENTATEURS, MOMENTS } from "./commentaires";
import { configParDefaut } from "./config";
import { creerMonde, DECOMPTE, pasMonde } from "./match";
import { STAGES } from "./stages";
import { CHARACTERS } from "../characters";
import { classe, REPLIS } from "./anim-coups/classement";
import { evaluerCoup } from "./anim-coups/coups";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });

describe("anim", () => {
  it("pose continue entre deux frames, même quand l'action change", () => {
    const m = creerMonde(configParDefaut(2), 1);
    for (let i = 0; i < DECOMPTE; i++) pasMonde(m, [E(), E()]);
    const an = creerAnimateur();
    const e = m.persos[0];
    let prec: Pose | null = null;
    let maxSaut = 0;
    const H = PERSOS[e.perso].attributs.hauteurEcb;
    const suite: EntreeFrame[] = [...Array(5).fill(E()), E({ b: BOUTON.A, cx: 80 }), ...Array(20).fill(E()), E({ b: BOUTON.X }), ...Array(30).fill(E()), E({ sx: 80 }), ...Array(30).fill(E({ sx: 80 }))];
    for (const en of suite) {
      pasMonde(m, [en, E()]);
      const p = an.poser(e);
      if (prec) maxSaut = Math.max(maxSaut, distancePoses(prec, p));
      prec = p;
    }
    expect(maxSaut).toBeLessThan(0.45 * H);
  });

  it("la main tient l'arme", () => {
    for (const id of ["elsa", "trefle", "mijote"] as const) {
      const e = creerEtatPerso(PERSOS[id], 0, { x: 0, y: 0 }, 1);
      changerAction(e, "coup"); e.coup = "fsmash"; e.fa = 12;
      const p = creerAnimateur().poser(e);
      expect(p.arme).not.toBeNull();
      expect(Math.hypot(p.arme!.x - p.j.mainD.x, p.arme!.y - p.j.mainD.y)).toBeLessThan(1e-9);
    }
  });

  it("en courant, le pied d'appui ne glisse pas au sol", () => {
    const e = creerEtatPerso(PERSOS.kirk, 0, { x: 0, y: 0 }, 1);
    changerAction(e, "course");
    const an = creerAnimateur();
    let glisse = 0, appuis = 0;
    let prec: { g: number; d: number; gy: number; dy: number } | null = null;
    for (let i = 0; i < 120; i++) {
      e.x += 1.6; e.fa++;
      const p = an.poser(e);
      const g = { x: e.x + p.j.piedG.x * e.dir, y: p.j.piedG.y }, d = { x: e.x + p.j.piedD.x * e.dir, y: p.j.piedD.y };
      if (prec) {
        if (g.y < 1e-6 && prec.gy < 1e-6) { glisse = Math.max(glisse, Math.abs(g.x - prec.g)); appuis++; }
        if (d.y < 1e-6 && prec.dy < 1e-6) { glisse = Math.max(glisse, Math.abs(d.x - prec.d)); appuis++; }
      }
      prec = { g: g.x, d: d.x, gy: g.y, dy: d.y };
    }
    expect(appuis).toBeGreaterThan(40);
    expect(glisse).toBeLessThan(0.05);
  });

  it("le membre qui frappe touche la hitbox active", () => {
    const e = creerEtatPerso(PERSOS.macron, 0, { x: 0, y: 0 }, 1);
    const c = PERSOS.macron.coups.ftilt;
    const h = c.hitboxes[0];
    changerAction(e, "coup"); e.coup = "ftilt";
    const an = creerAnimateur();
    let p: Pose = an.poser(e);
    for (let f = 1; f <= h.debut; f++) { e.fa = f; p = an.poser(e); }
    const membre = h.os === "piedD" || h.os === "piedG" || h.os === "mainD" || h.os === "mainG" ? p.j[h.os] : p.j.mainD;
    expect(Math.hypot(membre.x - h.x, membre.y - h.y)).toBeLessThan(h.rayon + 1.5);
  });

  it("tous les coups de tous les persos : le bout qui frappe est sur la première hitbox à sa première frame active, aucune pose invalide", () => {
    const AERIENS = new Set(["nair", "fair", "bair", "uair", "dair"]);
    let coups = 0;
    for (const id of ID_PERSOS) {
      for (const [nom, c] of Object.entries(PERSOS[id].coups)) {
        if (!c || c.hitboxes.length === 0) continue;
        const e = creerEtatPerso(PERSOS[id], 0, { x: 0, y: 0 }, 1);
        const an = creerAnimateur();
        an.poser(e);
        e.auSol = !(AERIENS.has(nom) || nom.endsWith("Air"));
        changerAction(e, "coup"); e.coup = nom;
        const debut = Math.min(...c.hitboxes.map((h) => h.debut));
        for (let f = 0; f <= c.total; f++) {
          e.fa = f;
          const p = an.poser(e);
          for (const k of JOINTS) expect(Number.isFinite(p.j[k].x + p.j[k].y), `${id} ${nom} f${f} ${k}`).toBe(true);
          if (f !== debut) continue;
          coups++;
          expect(p.frappe, `${id} ${nom} : pas de traînée à la frappe`).toBeTruthy();
          const b = p.frappe!.b;
          const ecart = Math.min(...c.hitboxes.filter((h) => h.debut === debut).map((h) => Math.hypot(b.x - h.x, b.y - h.y) - h.rayon));
          expect(ecart, `${id} ${nom}`).toBeLessThan(1.5);
        }
      }
    }
    expect(coups).toBeGreaterThan(120);
  });

  it("la détente d'un coup est courte et finit toujours avant la frappe", () => {
    for (let d = 1; d <= 40; d++) { expect(framesDetente(d)).toBeGreaterThanOrEqual(1); expect(framesDetente(d)).toBeLessThanOrEqual(Math.max(1, Math.min(5, d))); }
  });

  it("coup reçu : la tête reste en arrière de l'éjection, des deux côtés", () => {
    for (const kbx of [-3, 3]) {
      const e = creerEtatPerso(PERSOS.macron, 0, { x: 0, y: 0 }, 1);
      changerAction(e, "hitstun"); e.kbx = kbx; e.kby = 0.5;
      const p = creerAnimateur().poser(e);
      expect(Math.sign(p.j.tete.x - p.j.bassin.x)).toBe(-Math.sign(kbx));
    }
  });

  it("culbute : tourne dans le sens de l'éjection, plus vite quand elle est forte, à l'arrêt pendant le gel", () => {
    const tour = (kbx: number, hitlag = 0) => {
      const e = creerEtatPerso(PERSOS.kirk, 0, { x: 0, y: 0 }, 1);
      e.auSol = false; changerAction(e, "tumble"); e.kbx = kbx; e.hitlag = hitlag;
      const an = creerAnimateur();
      let angle = 0, prec: Pose | null = null;
      for (let f = 0; f < 12; f++) {
        e.fa = f;
        const p = an.poser(e);
        const a = Math.atan2(p.j.cou.y - p.j.bassin.y, p.j.cou.x - p.j.bassin.x);
        if (prec && f > 7) { let d = a - Math.atan2(prec.j.cou.y - prec.j.bassin.y, prec.j.cou.x - prec.j.bassin.x); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; angle += d; }
        prec = p;
      }
      return angle;
    };
    expect(tour(-2)).toBeGreaterThan(0.2);
    expect(tour(2)).toBeLessThan(-0.2);
    expect(Math.abs(tour(-5))).toBeGreaterThan(Math.abs(tour(-2)) * 1.4);
    expect(Math.abs(tour(-5, 4))).toBeLessThan(0.3);
  });

  it("au sol, le perso couché ne flotte pas : tout le corps est près du sol", () => {
    for (const id of ID_PERSOS) {
      const e = creerEtatPerso(PERSOS[id], 0, { x: 0, y: 0 }, 1);
      changerAction(e, "couche"); e.fa = 30;
      const an = creerAnimateur();
      const p = an.poser(e);
      const H = PERSOS[id].attributs.hauteurEcb;
      for (const k of JOINTS) expect(p.j[k].y, `${id} ${k}`).toBeLessThan(0.45 * H);
    }
  });
});

describe("animations des coups (familles de gestes)", () => {
  const AERIENS = new Set(["nair", "fair", "bair", "uair", "dair"]);
  const enAir = (nom: string) => AERIENS.has(nom) || nom.endsWith("Air");
  /** Joue un coup classé frame par frame ; `voir(f, pose)` à chaque frame. */
  const jouer = (id: (typeof ID_PERSOS)[number], nom: string, voir: (f: number, p: Pose, prec: Pose | null) => void, dir: 1 | -1 = 1) => {
    const c = (PERSOS[id].coups as Record<string, { total: number } | undefined>)[nom]!;
    const e = creerEtatPerso(PERSOS[id], 0, { x: 0, y: 0 }, dir);
    const an = creerAnimateur();
    an.poser(e);
    e.auSol = !enAir(nom);
    changerAction(e, "coup"); e.coup = nom;
    let prec: Pose | null = null;
    for (let f = 0; f <= c.total; f++) { e.fa = f; const p = an.poser(e); voir(f, p, prec); prec = p; }
  };
  const classes = () => ID_PERSOS.flatMap((id) => Object.keys(PERSOS[id].coups).filter((n) => classe(id, n)).map((n) => [id, n] as const));

  it("le bout qui frappe touche une hitbox active à CHAQUE frame active", () => {
    let n = 0;
    for (const [id, nom] of classes()) {
      const c = PERSOS[id].coups[nom as "jab1"];
      jouer(id, nom, (f, p) => {
        const actives = c.hitboxes.filter((h) => f >= h.debut && f <= h.fin);
        if (!actives.length) return;
        n++;
        expect(p.frappe, `${id} ${nom} f${f} : pas de traînée`).toBeTruthy();
        const b = p.frappe!.b;
        const ecart = Math.min(...actives.map((h) => Math.hypot(b.x - h.x, b.y - h.y) - h.rayon));
        expect(ecart, `${id} ${nom} f${f}`).toBeLessThan(1.5);
      });
    }
    expect(n).toBeGreaterThan(50);
  });

  it("au sol, les pieds ne passent jamais sous le sol", () => {
    for (const [id, nom] of classes()) {
      if (enAir(nom)) continue;
      jouer(id, nom, (f, p) => {
        expect(p.j.piedD.y, `${id} ${nom} f${f}`).toBeGreaterThan(-0.01);
        expect(p.j.piedG.y, `${id} ${nom} f${f}`).toBeGreaterThan(-0.01);
      });
    }
  });

  it("continuité : aucun saut de pose d'une frame à l'autre", () => {
    // seuil de 0,6 H : un coup actif dès la frame 2 (jab de P+) va de la garde à sa hitbox en une ou deux frames
    for (const [id, nom] of classes()) {
      const H = PERSOS[id].attributs.hauteurEcb * 1.15;
      jouer(id, nom, (f, p, prec) => { if (prec) expect(distancePoses(prec, p), `${id} ${nom} f${f}`).toBeLessThan(0.6 * H); });
    }
  });

  it("chaque coup de chaque perso est classé ou explicitement laissé au repli", () => {
    const manquants: string[] = [];
    for (const id of ID_PERSOS) {
      const replis = REPLIS[id] ?? [];
      if (replis.includes("*")) continue;
      for (const nom of Object.keys(PERSOS[id].coups)) if (!classe(id, nom) && !replis.includes(nom)) manquants.push(`${id}:${nom}`);
    }
    expect(manquants).toEqual([]);
  });

  it("coup enchaîné d'un spécial : classe du coup de base, coup inconnu sans erreur", () => {
    expect(classe("elsa", "sideB:S2Hi")).toEqual(classe("elsa", "sideB"));
    const e = creerEtatPerso(PERSOS.elsa, 0, { x: 0, y: 0 }, 1);
    changerAction(e, "coup"); e.coup = "upB:riposte"; e.fa = 3;
    const base = { bassin: { x: 0, y: 6 }, buste: 0, tete: 0, vrille: 0, mainD: { x: 2, y: 7 }, mainG: { x: 1, y: 7 }, piedD: { x: 1, y: 0 }, piedG: { x: -1, y: 0 }, rot: 0, etire: 1 };
    expect(() => evaluerCoup(e, base, 13.8, null)).not.toThrow();
    expect(() => creerAnimateur().poser(e)).not.toThrow();
  });

  it("charge tenue : la pose ne dérive pas (tremblement seulement)", () => {
    const c = PERSOS.elsa.coups.fsmash;
    const e = creerEtatPerso(PERSOS.elsa, 0, { x: 0, y: 0 }, 1);
    const an = creerAnimateur();
    changerAction(e, "coup"); e.coup = "fsmash";
    for (let f = 0; f <= c.charge!; f++) { e.fa = f; an.poser(e); }
    const H = PERSOS.elsa.attributs.hauteurEcb * 1.15;
    let prec = an.poser(e);
    for (let k = 10; k <= 70; k++) { e.charge = k; const p = an.poser(e); expect(distancePoses(prec, p)).toBeLessThan(0.02 * H); prec = p; }
  });

  it("tourbillon d'Elsa : le corps tourne sur lui-même et s'arrête de face", () => {
    const tours: number[] = [];
    jouer("elsa", "upB", (_f, p) => tours.push(p.tour ?? 0));
    expect(Math.max(...tours)).toBeGreaterThan(4 * Math.PI);
    const fin = tours[tours.length - 1];
    expect(Math.abs(Math.cos(fin) - 1)).toBeLessThan(1e-6);
    // hitboxes tout autour d'elle : devant et derrière
    for (const c of ["upB", "upBAir"] as const) {
      const xs = PERSOS.elsa.coups[c].hitboxes.map((h) => h.x);
      expect(Math.min(...xs), c).toBeLessThan(-5); expect(Math.max(...xs), c).toBeGreaterThan(5);
    }
  });

  it("coups qui tournent : ni le bassin ni les mains ne sautent d'une frame à l'autre", () => {
    for (const [id, nom] of [["elsa", "upB"], ["elsa", "upBAir"], ["durif", "dsmash"], ["trefle", "nair"]] as const) {
      const H = PERSOS[id].attributs.hauteurEcb * 1.15;
      const hb = PERSOS[id].coups[nom].hitboxes;
      const debut = Math.min(...hb.map((h) => h.debut)), fin = Math.max(...hb.map((h) => h.fin));
      jouer(id, nom, (f, p, prec) => {
        // pendant le tour (l'élan, plus court, peut aller plus vite)
        if (!prec || f <= debut || f > fin) return;
        for (const k of ["bassin", "mainD", "mainG"] as const) expect(Math.hypot(p.j[k].x - prec.j[k].x, p.j[k].y - prec.j[k].y), `${id} ${nom} f${f} ${k}`).toBeLessThan(0.15 * H);
      });
    }
  });

  it("tourné à gauche : même pose (repère du perso)", () => {
    for (const nom of ["fsmash", "dair", "upB"]) {
      const d: Pose[] = [], g: Pose[] = [];
      jouer("elsa", nom, (_f, p) => d.push(p), 1);
      jouer("elsa", nom, (_f, p) => g.push(p), -1);
      d.forEach((p, i) => expect(distancePoses(p, g[i])).toBeLessThan(1e-9));
    }
  });
});

describe("caméra", () => {
  it("tous les vivants dans le cadre, zoom borné", () => {
    const st = STAGES.toit;
    const loin = cadrer([{ x: -200, y: 0 }, { x: 200, y: 150 }], st, 16 / 9);
    expect(loin.distance).toBeLessThanOrEqual(CAMERA.distanceMax);
    const pres = cadrer([{ x: 0, y: 0 }, { x: 1, y: 0 }], st, 16 / 9);
    expect(pres.distance).toBeGreaterThanOrEqual(CAMERA.distanceMin);
    const pts = [{ x: -70, y: 0 }, { x: 60, y: 30 }, { x: 0, y: 90 }, { x: -20, y: -40 }];
    const c = cadrer(pts, st, 16 / 9);
    expect(contientTout(c, pts, 16 / 9)).toBe(true);
    expect(contientTout(cadrer(pts, st, 4 / 3), pts, 4 / 3)).toBe(true);
  });
});

describe("effets", () => {
  const touche = (degats: number, hitlag: number, kb = 50) => ({ t: "touche" as const, att: 0, vic: 1, coup: "fsmash", degats, kb, angle: 45, hitlag, tipper: false, effet: "normal" });
  it("impact frames au-delà du seuil, calées sur le hitlag, jamais en mouvement réduit", () => {
    const fort = effetsDepuis([touche(SEUIL_IMPACT + 2, 12)], { reduit: false });
    const imp = fort.find((x) => x.type === "impact");
    expect(imp).toBeDefined();
    expect(imp!.duree).toBeGreaterThan(0);
    expect(imp!.duree).toBeLessThanOrEqual(12);
    expect(effetsDepuis([touche(SEUIL_IMPACT - 3, 8)], { reduit: false }).some((x) => x.type === "impact")).toBe(false);
    const reduit = effetsDepuis([touche(SEUIL_IMPACT + 10, 15, 200)], { reduit: true });
    expect(reduit.some((x) => x.type === "impact" || x.type === "lignes")).toBe(false);
    expect(reduit.some((x) => x.type === "flash")).toBe(true);
    expect(effetsDepuis([touche(25, 15, 200)], { reduit: false }).some((x) => x.type === "lignes")).toBe(true);
  });

  it("KO : souffle orienté depuis le bord de sortie ; lame : entaille ; bouclier parfait : anneau", () => {
    const ko = effetsDepuis([{ t: "ko", port: 1, par: 0 }], { reduit: false }, { sortie: () => 135 });
    expect(ko.find((x) => x.type === "souffleKo")?.angle).toBe(135);
    expect(effetsDepuis([{ t: "ko", port: 1, par: 0 }], { reduit: true }).some((x) => x.type === "colonne" || x.type === "zoom")).toBe(false);
    const lame = effetsDepuis([{ ...touche(12, 8), effet: "coupe" }], { reduit: false });
    expect(lame.some((x) => x.type === "entaille")).toBe(true);
    expect(lame.find((x) => x.type === "etincelles")?.variante).toBe("coupe");
    expect(effetsDepuis([touche(12, 8)], { reduit: false }).some((x) => x.type === "entaille")).toBe(false);
    const garde = effetsDepuis([{ t: "shield", att: 0, vic: 1, degats: 10, casse: false, powershield: true }], { reduit: false });
    expect(garde.find((x) => x.type === "anneau")?.variante).toBe("parfait");
    expect(effetsDepuis([touche(SEUIL_IMPACT + 6, 12)], { reduit: true }).some((x) => x.type === "zoom")).toBe(false);
  });

  it("effets continus : sillage au-delà du seuil d'éjection, jamais pendant le gel ; grains pendant une charge", () => {
    const p = (o: Partial<Parameters<typeof effetsContinus>[0][number]>) => ({ port: 0, action: "tumble", auSol: false, kbx: 0, kby: 0, hitlag: 0, charge: 0, coup: "", ...o });
    expect(effetsContinus([p({ kbx: SEUIL_SILLAGE + 3 })], 1, { reduit: false }).some((x) => x.type === "sillage")).toBe(true);
    expect(effetsContinus([p({ kbx: SEUIL_SILLAGE - 0.5 })], 2, { reduit: false })).toEqual([]);
    expect(effetsContinus([p({ kbx: 6, hitlag: 5 })], 2, { reduit: false })).toEqual([]);
    expect(effetsContinus([p({ action: "attente", kbx: 6 })], 2, { reduit: false })).toEqual([]);
    expect(effetsContinus([p({ action: "coup", charge: 20, coup: "fsmash" })], 3, { reduit: false }).some((x) => x.type === "charge")).toBe(true);
  });
});

describe("commentaires", () => {
  it("les 16 personnages du site commentent, sans vulgarité, de façon déterministe", () => {
    expect(COMMENTATEURS.map((c) => c.nom).sort()).toEqual(CHARACTERS.map((c) => c.name).sort());
    for (const m of MOMENTS) {
      const a = commentaire(m, 1234), b = commentaire(m, 1234);
      expect(a).toEqual(b);
      expect(a.texte.length).toBeGreaterThan(3);
    }
    const tout = COMMENTATEURS.flatMap((c) => Object.values(c.repliques).flat()).join(" ").toLowerCase();
    for (const mot of ["pute", "raté de naissance", "abruti", "con ", "merde"]) expect(tout).not.toContain(mot);
    expect(tout).not.toContain("—");
  });
});

describe("fichiers de public/baston", () => {
  it("2 Mo au plus, chaque fichier crédité", () => {
    const racine = "public/baston";
    const fichiers: string[] = [];
    const parcourir = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) parcourir(p); else fichiers.push(p); } };
    parcourir(racine);
    const total = fichiers.reduce((s, f) => s + statSync(f).size, 0);
    expect(total).toBeLessThanOrEqual(2 * 1024 * 1024);
    const credits = readFileSync(join(racine, "CREDITS.txt"), "utf8");
    for (const f of fichiers) if (!f.endsWith("CREDITS.txt")) expect(credits).toContain(f.slice(racine.length + 1));
  });
});

