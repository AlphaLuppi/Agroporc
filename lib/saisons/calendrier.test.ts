import { describe, expect, it } from "vitest";
import {
  ATTRIBUT_SAISON, dansPlage, moisJour, PLAGES, saisonAAfficher, saisonDuJour, saisonForcee, scriptSaison,
  type Plage,
} from "./calendrier";
import { IDS_SAISONS, SAISONS } from "./config";

/** Date locale (mois de 1 à 12). */
const le = (a: number, m: number, j: number) => new Date(a, m - 1, j, 12);

describe("calendrier des saisons", () => {
  it("toutes les plages sont bien formées et pointent vers une saison configurée", () => {
    for (const p of PLAGES) {
      expect(moisJour(p.debut), p.debut).not.toBeNaN();
      expect(moisJour(p.fin), p.fin).not.toBeNaN();
      expect(IDS_SAISONS).toContain(p.saison);
    }
  });

  it("chaque saison configurée a au moins une plage", () => {
    for (const id of IDS_SAISONS) expect(PLAGES.some((p) => p.saison === id), id).toBe(true);
  });

  it("bornes incluses, veille et lendemain exclus", () => {
    const cas: Array<[number, number, string | null]> = [
      [12, 17, null], [12, 18, "noel"], [12, 25, "noel"], [12, 31, "noel"], [1, 1, null],
      [3, 19, null], [3, 20, "printemps"], [3, 31, "printemps"], [4, 1, null],
      [6, 20, null], [6, 21, "ete"], [7, 4, "ete"], [7, 5, null],
      [9, 21, null], [9, 22, "automne"], [10, 4, "automne"], [10, 5, null],
      [10, 26, null], [10, 27, "halloween"], [10, 31, "halloween"], [11, 1, null],
      [12, 7, null], [2, 29, null],
    ];
    for (const [m, j, attendu] of cas) {
      const a = m === 2 && j === 29 ? 2028 : 2026;
      expect(saisonDuJour(le(a, m, j)), `${m}-${j}`).toBe(attendu);
    }
  });

  it("une plage peut passer le 1er janvier", () => {
    const plages: Plage[] = [{ saison: "noel", debut: "12-26", fin: "01-02" }];
    expect(saisonDuJour(le(2026, 12, 25), plages)).toBeNull();
    expect(saisonDuJour(le(2026, 12, 26), plages)).toBe("noel");
    expect(saisonDuJour(le(2027, 1, 1), plages)).toBe("noel");
    expect(saisonDuJour(le(2027, 1, 2), plages)).toBe("noel");
    expect(saisonDuJour(le(2027, 1, 3), plages)).toBeNull();
  });

  it("deux plages qui se chevauchent : la première de la liste gagne", () => {
    const plages: Plage[] = [
      { saison: "halloween", debut: "10-20", fin: "10-31" },
      { saison: "automne", debut: "09-22", fin: "10-31" },
    ];
    expect(saisonDuJour(le(2026, 10, 25), plages)).toBe("halloween");
    expect(saisonDuJour(le(2026, 10, 10), plages)).toBe("automne");
  });

  it("une plage mal écrite est ignorée sans erreur", () => {
    expect(dansPlage(1225, { saison: "noel", debut: "12/18", fin: "12-31" })).toBe(false);
    expect(moisJour("13-01")).toBeNaN();
  });

  it("forçage par l'URL", () => {
    expect(saisonForcee("?saison=halloween")).toBe("halloween");
    expect(saisonForcee("?x=1&saison=aucune")).toBeNull();
    expect(saisonForcee("?saison=paques")).toBeUndefined();
    expect(saisonForcee("")).toBeUndefined();
    expect(saisonAAfficher(le(2026, 12, 20), "?saison=aucune")).toBeNull();
    expect(saisonAAfficher(le(2026, 8, 1), "?saison=ete")).toBe("ete");
    expect(saisonAAfficher(le(2026, 12, 20), "?saison=inconnue")).toBe("noel");
  });
});

describe("script du <head>", () => {
  /** Exécute le script dans un faux navigateur, à la date et avec la recherche données. */
  function executer(date: Date, recherche = "", plages: readonly Plage[] = PLAGES): string | null {
    const attributs = new Map<string, string>();
    const document = { documentElement: { setAttribute: (k: string, v: string) => attributs.set(k, v) } };
    const VraieDate = Date;
    const FausseDate = function () { return new VraieDate(date.getTime()); } as unknown as DateConstructor;
    new Function("document", "location", "Date", scriptSaison(plages))(document, { search: recherche }, FausseDate);
    return attributs.get(ATTRIBUT_SAISON) ?? null;
  }

  it("donne la même saison que saisonAAfficher, chaque jour de l'année", () => {
    for (let t = le(2028, 1, 1).getTime(); t < le(2029, 1, 1).getTime(); t += 86_400_000) {
      const d = new Date(t);
      expect(executer(d), d.toDateString()).toBe(saisonDuJour(d));
    }
  });

  it("respecte le forçage par l'URL et les plages qui passent le 1er janvier", () => {
    expect(executer(le(2026, 8, 1), "?saison=noel")).toBe("noel");
    expect(executer(le(2026, 12, 20), "?saison=aucune")).toBeNull();
    expect(executer(le(2026, 12, 20), "?saison=xx")).toBe("noel");
    const plages: Plage[] = [{ saison: "ete", debut: "12-30", fin: "01-02" }];
    expect(executer(le(2027, 1, 2), "", plages)).toBe("ete");
  });

  it("n'embarque que des saisons connues", () => {
    expect(scriptSaison()).toContain(JSON.stringify(Object.keys(SAISONS)));
  });
});
