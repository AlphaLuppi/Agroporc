import { describe, expect, it } from "vitest";
import { joints, lireGlb, materiaux } from "./glb-test-outils";
import { PEAUX } from "./peaux";

const PACK = ["kirk", "elsa", "mijote", "trefle", "durif"] as const;

describe("peaux des persos", () => {
  for (const id of PACK) {
    it(`${id} : os et matériaux nommés existent dans le vrai modèle`, () => {
      const def = PEAUX[id]!;
      expect(def.url).toBe(`/baston/${id}.glb`);
      const { json } = lireGlb(def.url.slice(1));
      const os = joints(json), mats = materiaux(json);
      const noms = [def.bassin, def.tete, ...def.chaines.flatMap((c) => [c.os, c.enfant]), def.pieds!.D, def.pieds!.G];
      for (const n of noms) expect(os, n).toContain(n);
      for (const m of [...Object.keys(def.couleurs ?? {}), ...(def.caches ?? [])]) expect(mats, m).toContain(m);
      expect(def.eclaire).toBe(true);
    });
  }
  it("plus de peau de tigre, chapeau du Wizard masqué, Macron inchangé", () => {
    expect((PEAUX as Record<string, unknown>).tigre).toBeUndefined();
    expect(PEAUX.durif!.caches).toContain("Hat");
    expect(PEAUX.macron!.url).toBe("/macron/macron.glb");
  });
  it("les pieds du pack sont hors de la chaîne de la jambe : le tibia vise l'os du pied", () => {
    for (const id of PACK) {
      const d = PEAUX[id]!;
      expect(d.chaines.find((c) => c.vers === "piedD")!.enfant).toBe(d.pieds!.D);
      expect(d.chaines.find((c) => c.vers === "piedG")!.enfant).toBe(d.pieds!.G);
    }
  });
});

describe("chargerModeleBaston", () => {
  it("un fichier absent rejette sans exception non attrapée, et un nouvel essai recharge", async () => {
    const { chargerModeleBaston } = await import("./modeles");
    const a = chargerModeleBaston("http://127.0.0.1:9/baston/absent.glb");
    await expect(a).rejects.toBeTruthy();
    const b = chargerModeleBaston("http://127.0.0.1:9/baston/absent.glb");
    expect(b).not.toBe(a);
    await expect(b).rejects.toBeTruthy();
  });
});
