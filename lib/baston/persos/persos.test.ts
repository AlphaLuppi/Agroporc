import { describe, expect, it } from "vitest";
import { PERSOS } from "./index";
import { AERIENS, ID_COUPS, ID_PERSOS, LANCERS, type Perso } from "./types";

const tous = ID_PERSOS.map((id) => PERSOS[id]);
const textes = (p: Perso): string[] => [
  p.nom, p.sousTitre, p.lore.provocation, p.lore.victoire, p.lore.entree,
  ...Object.values(p.lore.bulles).map(String),
  ...Object.values(p.coups).map((c) => c!.nom),
  ...p.projectiles.flatMap((x) => [x.nom, ...(x.tirages ?? []).map((t) => t.nom)]),
];

describe("persos", () => {
  it("six persos, chacun sur sa base de P+", () => {
    expect(ID_PERSOS).toHaveLength(6);
    expect(tous.map((p) => p.base)).toEqual(["Falco", "Link", "Ganondorf", "Peach", "Marth", "Captain Falcon"]);
    for (const p of tous) expect(p.source).toMatch(/P\+|Project/);
  });

  it("chaque perso a tous les coups obligatoires", () => {
    for (const p of tous) for (const id of ID_COUPS) {
      expect(p.coups[id], `${p.id}.${id}`).toBeDefined();
      expect(p.coups[id].id).toBe(id);
    }
  });

  it("hitboxes dans [1, total], rayons et dégâts positifs", () => {
    for (const p of tous) for (const c of Object.values(p.coups)) {
      expect(c!.total, `${p.id}.${c!.id}`).toBeGreaterThan(0);
      for (const h of c!.hitboxes) {
        expect(h.debut, `${p.id}.${c!.id}`).toBeGreaterThanOrEqual(1);
        expect(h.fin, `${p.id}.${c!.id}`).toBeLessThanOrEqual(c!.total);
        expect(h.debut).toBeLessThanOrEqual(h.fin);
        expect(h.rayon).toBeGreaterThan(0);
        expect(h.degats).toBeGreaterThanOrEqual(0);
      }
      if (c!.iasa !== undefined) expect(c!.iasa).toBeLessThanOrEqual(c!.total + 1);
    }
  });

  it("aériens : landing lag L-cancelé, au plus la moitié du normal + 1", () => {
    for (const p of tous) for (const id of AERIENS) {
      const c = p.coups[id as keyof typeof p.coups]!;
      expect(c.landingLag, `${p.id}.${id}`).toBeDefined();
      expect(c.landingLagNormal).toBeDefined();
      expect(c.landingLag!).toBeLessThanOrEqual(Math.floor(c.landingLagNormal! / 2) + 1);
    }
  });

  it("lancers : chaque lancer a sa frame de départ et son coup", () => {
    for (const p of tous) for (const id of LANCERS) {
      const c = p.coups[id as keyof typeof p.coups]!;
      expect(c.lancer, `${p.id}.${id}`).toBeDefined();
      expect(c.lancer!.frame).toBeLessThanOrEqual(c.total);
    }
  });

  it("attributs clés de P+ 3.x", () => {
    const a = (id: keyof typeof PERSOS) => PERSOS[id].attributs;
    expect(a("kirk").jumpSquat).toBe(5);
    expect(a("mijote").jumpSquat).toBe(5);
    expect(a("macron").jumpSquat).toBe(4);
    expect(a("durif").jumpSquat).toBe(5);
    expect(a("elsa").jumpSquat).toBe(4);
    expect(a("trefle").jumpSquat).toBe(4);
    expect(a("kirk").poids).toBe(80);
    expect(a("mijote").poids).toBe(109);
    expect(a("macron").poids).toBe(99);
    expect(a("durif").poids).toBe(90);
    expect(a("trefle").poids).toBe(87);
    expect(a("elsa").poids).toBe(99);
    expect(a("kirk").gravite).toBe(0.17);
    expect(a("kirk").vitesseSaut0Long).toBe(4.27);
    expect(a("macron").chuteRapide).toBe(3.5);
    expect(a("durif").chuteMax).toBe(1.5);
    for (const p of tous) expect(p.attributs.wavedashLag).toBe(10);
  });

  it("lore rempli, ton rigolo, bulles demandées par la spec", () => {
    for (const p of tous) {
      expect(p.sousTitre.length).toBeGreaterThan(3);
      expect(p.lore.provocation.length).toBeGreaterThan(3);
      expect(p.lore.victoire.length).toBeGreaterThan(3);
      expect(p.lore.entree.length).toBeGreaterThan(3);
      expect(Object.keys(p.lore.bulles).length).toBeGreaterThan(0);
    }
    expect(PERSOS.kirk.lore.victoire).toBe("Prove me wrong.");
    expect(PERSOS.kirk.lore.bulles.fsmash).toBe("Prove me wrong.");
    expect(PERSOS.trefle.lore.bulles.tipper).toBe("Goulaf");
    expect(PERSOS.trefle.lore.bulles.sansTipper).toBe("Sportif");
    expect(PERSOS.macron.lore.bulles.neutralB).toBe("En marche !");
    expect(PERSOS.macron.lore.bulles.ko).toBe("En… marche… ?");
    expect(PERSOS.durif.lore.victoire).toBe("Je suis le Christ cosmique.");
    expect(PERSOS.mijote.lore.victoire).toBe("Y a que la carte.");
    expect(PERSOS.elsa.lore.victoire).toBe("Formule du jour !");
    expect(PERSOS.trefle.lore.victoire).toBe("Commande passée !");
    expect(PERSOS.macron.lore.victoire).toBe("Jupiter !");
    expect(PERSOS.trefle.coups.fsmash.hitboxes.some((h) => h.tipper)).toBe(true);
  });

  it("positions des hitboxes bornées autour du perso (spec § 4.1 : portée de la base)", () => {
    for (const p of tous) {
      const H = p.attributs.hauteurEcb / 0.8;
      for (const c of Object.values(p.coups)) for (const h of c!.hitboxes) {
        expect(h.y, `${p.id}.${c!.id}`).toBeLessThanOrEqual(1.5 * H + 1e-9);
        expect(Math.abs(h.x), `${p.id}.${c!.id}`).toBeLessThanOrEqual(1.8 * H + 1e-9);
      }
    }
  });

  it("spéciaux complétés : bond griffu, plongeon, smash avant à trois ustensiles, parades", () => {
    expect(PERSOS.kirk.coups.sideB.hitboxes.length).toBeGreaterThan(0);
    expect(PERSOS.kirk.coups.sideBAir.hitboxes.length).toBeGreaterThan(0);
    expect(PERSOS.durif.coups.sideB.hitboxes.length).toBeGreaterThan(0);
    expect(PERSOS.durif.coups.fsmash.hitboxes.length).toBeGreaterThan(0);
    expect(PERSOS.durif.coups.fsmash.variantes).toHaveLength(3);
    for (const c of [PERSOS.trefle.coups.downB, PERSOS.durif.coups.neutralB]) {
      expect(c.contre, c.id).toBeDefined();
      expect(c.contre!.fenetre[0]).toBeLessThanOrEqual(c.contre!.fenetre[1]);
      expect(c.contre!.fenetre[1]).toBeLessThanOrEqual(c.total);
    }
    expect(PERSOS.trefle.coups.downB.contre!.riposte.hitboxes.length).toBeGreaterThan(0);
    const suites = PERSOS.trefle.coups.sideB.suites!;
    for (const k of ["S2Hi", "S2Lw", "S3Hi", "S3S", "S3Lw", "S4Hi", "S4S", "S4Lw"]) expect(suites[k]?.hitboxes.length, k).toBeGreaterThan(0);
  });

  it("projectiles et objets des persos (Dragdown, articles importés)", () => {
    const ids = (p: Perso) => p.projectiles.map((x) => x.id).sort();
    expect(ids(PERSOS.kirk)).toEqual(["rugissement"]);
    expect(ids(PERSOS.elsa)).toEqual(["burger", "cocotte", "frite"]);
    expect(ids(PERSOS.durif)).toEqual(["carotte", "spore"]);
    expect(ids(PERSOS.mijote)).toEqual([]);
    for (const p of tous) for (const pr of p.projectiles) {
      expect(pr.hitboxes.length, `${p.id}.${pr.id}`).toBeGreaterThan(0);
      expect(pr.duree).toBeGreaterThan(0);
      expect(p.coups[pr.coup as keyof typeof p.coups], pr.coup).toBeDefined();
    }
    const carotte = PERSOS.durif.projectiles.find((x) => x.id === "carotte")!;
    expect(carotte.tirages!.map((t) => t.id)).toEqual(expect.arrayContaining(["cristal", "pierreDeLune"]));
    expect(PERSOS.elsa.projectiles.find((x) => x.id === "burger")!.retour).toBe(true);
    expect(PERSOS.elsa.projectiles.find((x) => x.id === "cocotte")!.objet).toBe(true);
  });

  it("aucun nom de Nintendo dans les textes", () => {
    const noire = /falco|link|ganon|peach|marth|falcon|fox|smash|melee|nintendo/i;
    for (const p of tous) for (const t of textes(p)) expect(t, `${p.id} : ${t}`).not.toMatch(noire);
  });

  it("jamais de tiret cadratin", () => {
    for (const p of tous) for (const t of textes(p)) expect(t).not.toContain("—");
  });
});
