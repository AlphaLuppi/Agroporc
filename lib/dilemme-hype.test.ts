import { describe, expect, it } from "vitest";
import { RESTAURANTS } from "./restaurants";
import { commentaireScore, formatCompteARebours, lignesBandeau, secondesAvantMinuitParis, surnomResto } from "./dilemme-hype";

describe("surnomResto", () => {
  it("donne un surnom propre à chaque restaurant de la liste", () => {
    const surnoms = RESTAURANTS.map((r) => surnomResto(r.nom));
    expect(surnoms).not.toContain("l'Outsider");
    expect(new Set(surnoms).size).toBe(surnoms.length);
  });
  it("repli pour un restaurant inconnu", () => {
    expect(surnomResto("Chez Personne")).toBe("l'Outsider");
  });
});

describe("commentaireScore", () => {
  it("aucun vote", () => expect(commentaireScore({ total: 0, pctA: 0, pctB: 0 })).toBe("Personne n'a encore frappé"));
  it("selon la part de celui qui mène, quel que soit son côté", () => {
    expect(commentaireScore({ total: 5, pctA: 20, pctB: 80 })).toBe("C'est un massacre");
    expect(commentaireScore({ total: 5, pctA: 60, pctB: 40 })).toBe("Ça cogne fort d'un côté");
    expect(commentaireScore({ total: 9, pctA: 56, pctB: 44 })).toBe("Combat serré");
    expect(commentaireScore({ total: 4, pctA: 50, pctB: 50 })).toBe("Coude-à-coude");
  });
});

describe("compte à rebours", () => {
  it("secondes avant minuit à Paris, heure d'hiver et d'été", () => {
    // Hiver (UTC+1) : 22:59:59 UTC = 23:59:59 Paris, 11:00 UTC = 12:00 Paris.
    expect(secondesAvantMinuitParis(new Date("2026-12-03T22:59:59Z"))).toBe(1);
    expect(secondesAvantMinuitParis(new Date("2026-12-03T11:00:00Z"))).toBe(12 * 3600);
    // Été (UTC+2) : 12:00 UTC = 14:00 Paris.
    expect(secondesAvantMinuitParis(new Date("2026-07-01T12:00:00Z"))).toBe(10 * 3600);
  });
  it("format hh:mm:ss", () => {
    expect(formatCompteARebours(5 * 3600 + 12 * 60 + 3)).toBe("05:12:03");
    expect(formatCompteARebours(-4)).toBe("00:00:00");
  });
});

describe("lignesBandeau", () => {
  it("cite les deux plats", () => {
    expect(lignesBandeau("Croziflette", "Pâtes carbo")).toContain("Croziflette contre Pâtes carbo");
  });
});
