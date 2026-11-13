import { describe, expect, it } from "vitest";
import { STAGES, ID_STAGES } from "./stages";
import { horsBlast, resoudreEcb, rebordProche, type Ecb } from "./collision";

const ECB: Ecb = { haut: 14, bas: 0, demiLargeur: 3.5 };

describe("stages", () => {
  it("trois stages aux dimensions de la plage légale de P+", () => {
    expect(ID_STAGES).toEqual(["toit", "parking", "truck"]);
    expect(STAGES.toit.blast).toEqual({ g: -230, d: 230, h: 190, b: -115 });
    expect(STAGES.parking.sols.filter((s) => s.traversable)).toHaveLength(0);
    expect(STAGES.toit.sols.filter((s) => s.traversable)).toHaveLength(3);
    expect(STAGES.truck.sols.filter((s) => s.traversable)).toHaveLength(2);
  });
  it("6 apparitions et 6 respawns distincts, au-dessus de la scène", () => {
    for (const id of ID_STAGES) {
      const s = STAGES[id];
      expect(s.apparitions).toHaveLength(6);
      expect(s.respawns).toHaveLength(6);
      const cles = new Set(s.apparitions.map((p) => `${p.x},${p.y}`));
      expect(cles.size).toBe(6);
      const principal = s.sols.find((x) => !x.traversable)!;
      for (const p of s.apparitions) expect(p.x >= principal.x1 && p.x <= principal.x2).toBe(true);
    }
  });
  it("deux rebords saisissables sur la plateforme principale", () => {
    for (const id of ID_STAGES) expect(STAGES[id].rebords).toHaveLength(2);
  });
});

describe("collisions", () => {
  const toit = STAGES.toit;
  it("atterrissage exact sur la plateforme principale", () => {
    const r = resoudreEcb({ x: 0, y: 2 }, { x: 0, y: -3 }, ECB, toit, false);
    expect(r.auSol).toBe(true);
    expect(r.pos.y).toBe(0);
    expect(r.sol?.traversable).toBe(false);
  });
  it("atterrissage sur une plateforme traversable en descendant", () => {
    const r = resoudreEcb({ x: 40, y: 29 }, { x: 0, y: -2 }, ECB, toit, false);
    expect(r.auSol).toBe(true);
    expect(r.pos.y).toBe(28);
    expect(r.sol?.traversable).toBe(true);
  });
  it("traverse une plateforme traversable en montant", () => {
    const r = resoudreEcb({ x: 40, y: 26 }, { x: 0, y: 4 }, ECB, toit, false);
    expect(r.auSol).toBe(false);
    expect(r.pos.y).toBe(30);
  });
  it("traverse vers le bas si demandé, jamais la plateforme principale", () => {
    expect(resoudreEcb({ x: 40, y: 29 }, { x: 0, y: -2 }, ECB, toit, true).auSol).toBe(false);
    expect(resoudreEcb({ x: 0, y: 1 }, { x: 0, y: -2 }, ECB, toit, true).auSol).toBe(true);
  });
  it("tombe au bord de la plateforme principale", () => {
    const r = resoudreEcb({ x: 73, y: 0 }, { x: 1, y: -0.1 }, ECB, toit, false);
    expect(r.auSol).toBe(false);
  });
  it("mur : le flanc de la plateforme principale arrête un perso sous le niveau du sol", () => {
    const r = resoudreEcb({ x: 80, y: -10 }, { x: -10, y: 0 }, ECB, toit, false);
    expect(r.mur).toBe(1);
    expect(r.pos.x).toBeCloseTo(72 + ECB.demiLargeur, 9);
  });
  it("blast zones", () => {
    expect(horsBlast({ x: 0, y: 0 }, toit)).toBe(false);
    expect(horsBlast({ x: 231, y: 0 }, toit)).toBe(true);
    expect(horsBlast({ x: 0, y: -116 }, toit)).toBe(true);
    expect(horsBlast({ x: 0, y: 191 }, toit)).toBe(true);
  });
  it("rebord proche : de face sous le bord", () => {
    const rb = rebordProche({ x: 80, y: -12 }, -1, toit, 20, 16);
    expect(rb?.x).toBe(72);
    expect(rebordProche({ x: 0, y: -12 }, -1, toit, 20, 16)).toBeNull();
  });
});
