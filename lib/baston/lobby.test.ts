import { describe, expect, it } from "vitest";
import { normaliserConfigLobby } from "./lobby";
import { ID_PERSOS } from "./persos/types";

describe("normaliserConfigLobby", () => {
  it("un réglage mémorisé avec l'ancien perso tigre retombe sur des valeurs valides", () => {
    const c = normaliserConfigLobby({ perso: "tigre", adversaires: ["tigre", "macron"] });
    expect(c.perso).toBe("kirk");
    expect(c.adversaires).toEqual(["macron"]);
  });
  it("des adversaires tous inconnus retombent sur les adversaires par défaut", () => {
    const c = normaliserConfigLobby({ adversaires: ["tigre"] });
    expect(c.adversaires.length).toBeGreaterThan(0);
    expect(c.adversaires.every((p) => ID_PERSOS.includes(p))).toBe(true);
  });
});
