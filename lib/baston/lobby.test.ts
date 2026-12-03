import { describe, expect, it } from "vitest";
import { configLobbyParDefaut, configPourLancer, normaliserConfigLobby } from "./lobby";
import { ID_PERSOS } from "./persos/types";

describe("normaliserConfigLobby", () => {
  it("un réglage mémorisé avec l'ancien perso tigre retombe sur des valeurs valides", () => {
    const c = normaliserConfigLobby({ perso: "tigre", adversaires: ["tigre", "macron"] });
    expect(c.perso).toBe("kirk");
    expect(c.adversaires).toEqual(["macron"]);
    expect(c.tapJump).toBe(false);
  });
  it("des adversaires tous inconnus retombent sur les adversaires par défaut", () => {
    const c = normaliserConfigLobby({ adversaires: ["tigre"] });
    expect(c.adversaires.length).toBeGreaterThan(0);
    expect(c.adversaires.every((p) => ID_PERSOS.includes(p))).toBe(true);
  });
});

describe("tap jump", () => {
  it("transmis au seul joueur, désactivé par défaut", () => {
    expect(configPourLancer(configLobbyParDefaut(), 0.1).config.joueurs.some((j) => j.tapJump)).toBe(false);
    const j = configPourLancer({ ...configLobbyParDefaut(), tapJump: true }, 0.1).config.joueurs;
    expect(j[0].tapJump).toBe(true);
    expect(j.slice(1).some((x) => x.tapJump)).toBe(false);
  });
});
