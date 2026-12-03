import { describe, expect, it } from "vitest";
import { joints, lireGlb, materiaux } from "./glb-test-outils";

const IDS = ["kirk", "elsa", "mijote", "trefle", "durif"] as const;
const OS = ["Hips", "Abdomen", "Torso", "Neck", "Head", "UpperArm.L", "UpperArm.R", "LowerArm.L", "LowerArm.R", "Fist.L", "Fist.R",
  "UpperLeg.L", "UpperLeg.R", "LowerLeg.L", "LowerLeg.R", "Foot.L", "Foot.R"];

describe("modèles du pack Quaternius livrés dans public/baston", () => {
  for (const id of IDS) {
    it(`${id}.glb : léger, squelette complet, sans animation`, () => {
      const { octets, json } = lireGlb(`baston/${id}.glb`);
      expect(octets).toBeLessThanOrEqual(400_000);
      expect(joints(json)).toEqual(expect.arrayContaining(OS));
      expect(json.animations ?? []).toHaveLength(0);
      expect(materiaux(json)).toContain("Skin");
    });
  }
  it("chapeaux présents là où on les masque ou les garde", () => {
    expect(materiaux(lireGlb("baston/durif.glb").json)).toContain("Hat");
    expect(materiaux(lireGlb("baston/mijote.glb").json)).toContain("Hat");
  });
});
