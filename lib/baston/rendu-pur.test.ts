import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { BOUTON, entreeNulle, type EntreeFrame } from "./contrat";
import { PERSOS } from "./persos";
import { changerAction, creerEtatPerso } from "./perso";
import { creerAnimateur, distancePoses, type Pose } from "./anim";
import { cadrer, CAMERA, contientTout } from "./camera";
import { effetsDepuis, SEUIL_IMPACT } from "./effets-modele";
import { commentaire, COMMENTATEURS, MOMENTS } from "./commentaires";
import { configParDefaut } from "./config";
import { creerMonde, DECOMPTE, pasMonde } from "./match";
import { STAGES } from "./stages";
import { CHARACTERS } from "../characters";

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
    const e = creerEtatPerso(PERSOS.tigre, 0, { x: 0, y: 0 }, 1);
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

