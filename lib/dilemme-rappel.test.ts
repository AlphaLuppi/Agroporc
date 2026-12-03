import { describe, expect, it } from "vitest";
import { statutVote } from "./dilemme-rappel";

const duel = (ouvert: boolean) => ({ ouvert, votes: [{ votant: "Thomas", choix: "b" as const }] });

describe("statutVote", () => {
  it("inconnu tant que le personnage n'est pas lu (rendu serveur, hydratation)", () => {
    expect(statutVote(duel(true), "Thomas", false)).toEqual({ statut: "inconnu" });
  });
  it("duel clos : aucun rappel, même sans vote", () => {
    expect(statutVote(duel(false), "Gab", true)).toEqual({ statut: "clos" });
  });
  it("sans personnage choisi : à voter", () => {
    expect(statutVote(duel(true), null, true)).toEqual({ statut: "a-voter" });
  });
  it("personnage sans vote : à voter", () => {
    expect(statutVote(duel(true), "Gab", true)).toEqual({ statut: "a-voter" });
  });
  it("personnage qui a voté : son choix", () => {
    expect(statutVote(duel(true), "Thomas", true)).toEqual({ statut: "vote", choix: "b" });
  });
});
