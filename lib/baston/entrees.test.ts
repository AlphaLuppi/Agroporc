import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, STICK_MAX, ZONE_MORTE, type EntreeFrame } from "./contrat";
import { normaliserStick } from "./entree";
import { PERSOS } from "./persos";
import { creerEtatPerso } from "./perso";
import { pasMouvement } from "./mouvement";
import { STAGES } from "./stages";
import { entreeDepuisSources, type ClavierBaston, type ManetteBaston } from "./entrees";
import { assignerManette, assignerTouche, liaisonsParDefaut, BOUTON_PAUSE, TOUCHE_PAUSE } from "./liaisons";
import { CLE_REGLAGES, lireReglages, normaliserReglages, reglagesParDefaut } from "./reglages";
import { CLE_CONFIG, configLobbyParDefaut, lireConfigLobby, normaliserConfigLobby } from "./lobby";

const L = liaisonsParDefaut();
const clavier = (...codes: string[]): ClavierBaston => ({ touches: new Set(codes) });
const manette = (axes: number[], presses: Record<number, number> = {}): ManetteBaston => ({
  axes,
  boutons: Array.from({ length: 17 }, (_, i) => ({ pressed: (presses[i] ?? 0) > 0.5, value: presses[i] ?? 0 })),
});

/** Distance d'un wavedash du Tigre avec l'entrée donnée pour l'airdodge. */
function wavedash(en: EntreeFrame): number {
  const t = PERSOS.tigre;
  const e = creerEtatPerso(t, 0, { x: 0, y: 0 }, 1);
  e.sol = 0;
  let prec = entreeNulle();
  const suite: EntreeFrame[] = [{ ...entreeNulle(), b: BOUTON.X }, ...Array.from({ length: t.attributs.jumpSquat - 1 }, () => entreeNulle()), { ...en, b: BOUTON.R }, ...Array.from({ length: 40 }, () => entreeNulle())];
  for (const x of suite) { pasMouvement(e, x, prec, STAGES.parking); prec = x; }
  return e.x;
}

/** Meilleur wavedash parmi tous les sticks quantifiés de l'octant bas droit. */
function meilleurWavedash(): number {
  let best = 0;
  for (let sx = 40; sx <= STICK_MAX; sx += 2) for (let sy = -40; sy <= -20; sy++) {
    if (Math.hypot(sx, sy) > STICK_MAX) continue;
    best = Math.max(best, wavedash({ ...entreeNulle(), sx, sy }));
  }
  return best;
}

describe("entrées", () => {
  it("vigilance 4 : l'angle de wavedash le plus long reste atteignable au clavier et au stick Xbox", () => {
    const best = meilleurWavedash();
    const cl = entreeDepuisSources(clavier("KeyD", "AltLeft"), null, L);
    expect(normaliserStick(cl.sy)).toBeLessThan(0);
    expect(wavedash(cl)).toBeGreaterThanOrEqual(best * 0.98);
    // stick Xbox à pleine course, diagonale basse à 20,6° sous l'horizontale (axe y du navigateur vers le bas)
    const a = (20.6 * Math.PI) / 180;
    const xb = entreeDepuisSources(clavier(), manette([Math.cos(a), Math.sin(a), 0, 0]), L);
    expect(Math.abs(xb.sy / STICK_MAX)).toBeGreaterThanOrEqual(ZONE_MORTE);
    expect(wavedash(xb)).toBeGreaterThanOrEqual(best * 0.98);
  });

  it("clavier : directions, tilt à mi-course, boutons", () => {
    const d = entreeDepuisSources(clavier("KeyD"), null, L);
    expect(d.sx).toBe(STICK_MAX);
    const t = entreeDepuisSources(clavier("KeyD", "ShiftLeft"), null, L);
    expect(t.sx).toBe(STICK_MAX / 2);
    const b = entreeDepuisSources(clavier("KeyJ", "Space", "KeyO"), null, L);
    expect(b.b & BOUTON.A).toBeTruthy();
    expect(b.b & BOUTON.X).toBeTruthy();
    expect(b.b & BOUTON.R).toBeTruthy();
    expect(entreeDepuisSources(clavier(TOUCHE_PAUSE), null, L).b & BOUTON.START).toBeTruthy();
  });

  it("manette Xbox : sticks, gâchettes analogiques, croix = provocation, Start = pause", () => {
    const m = entreeDepuisSources(clavier(), manette([0, 0, 1, 0], { 0: 1, 7: 0.5, 12: 1, 9: 1 }), L);
    expect(m.cx).toBe(STICK_MAX);
    expect(m.b & BOUTON.A).toBeTruthy();
    expect(m.r).toBe(70);
    expect(m.b & BOUTON.R).toBeFalsy();
    expect(m.b & BOUTON.HAUT).toBeTruthy();
    expect(m.b & BOUTON.START).toBeTruthy();
    const plein = entreeDepuisSources(clavier(), manette([0, 0, 0, 0], { 6: 1 }), L);
    expect(plein.l).toBe(140);
    expect(plein.b & BOUTON.L).toBeTruthy();
    // stick gauche vers le haut (axe y du navigateur négatif) : sy positif
    expect(entreeDepuisSources(clavier(), manette([0, -1, 0, 0]), L).sy).toBe(STICK_MAX);
  });

  it("Échap et Start restent sur la pause et ne s'assignent à rien d'autre", () => {
    expect(assignerTouche(L, "a", 0, TOUCHE_PAUSE).refus).toBe("reservee");
    expect(assignerTouche(L, "pause", 1, "KeyP").refus).toBe("fixe");
    expect(assignerManette(L, "x", 0, BOUTON_PAUSE).refus).toBe("reservee");
    const ok = assignerTouche(L, "a", 1, "KeyD");
    expect(ok.refus).toBeUndefined();
    expect(ok.liaisons.touches.a).toContain("KeyD");
    expect(ok.liaisons.touches.stickDroite).not.toContain("KeyD");
    const r = normaliserReglages({ liaisons: { touches: { pause: ["KeyP"], a: [TOUCHE_PAUSE, "KeyJ"] }, manette: { b: [BOUTON_PAUSE] } } });
    expect(r.liaisons.touches.pause[0]).toBe(TOUCHE_PAUSE);
    expect(r.liaisons.touches.a).toEqual(["KeyJ"]);
    expect(r.liaisons.manette.pause[0]).toBe(BOUTON_PAUSE);
    expect(r.liaisons.manette.b).toEqual([]);
  });

  it("réglages et lobby : un JSON corrompu donne les valeurs par défaut, les nombres sont bornés", () => {
    const stock = (v: string | null) => ({ getItem: (k: string) => (k === CLE_REGLAGES || k === CLE_CONFIG ? v : null), setItem: () => undefined });
    expect(lireReglages(stock("{{{ pas du json"))).toEqual(reglagesParDefaut());
    expect(lireReglages(null)).toEqual(reglagesParDefaut());
    expect(normaliserReglages({ delaiEntree: 99, hitboxes: "oui" }).delaiEntree).toBe(4);
    expect(normaliserReglages({ delaiEntree: -3 }).delaiEntree).toBe(0);
    expect(normaliserReglages(42).delaiEntree).toBe(1);
    expect(normaliserReglages({ liaisons: { touches: { a: "KeyJ", b: [1, null, "KeyK", "KeyX", "KeyY"] } } }).liaisons.touches.b).toEqual(["KeyK", "KeyX"]);
    expect(lireConfigLobby(stock("[1,2"))).toEqual(configLobbyParDefaut());
    const c = normaliserConfigLobby({ stage: "lune", stocks: 0, dureeMin: 500, perso: "zombie" });
    expect(c.stage).toBe("hasard");
    expect(c.stocks).toBe(1);
    expect(c.dureeMin).toBe(99);
    expect(c.perso).toBe("tigre");
  });
});
