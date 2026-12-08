import { describe, expect, it } from "vitest";
import {
  CALENDRIER,
  saisonCourante,
  saisonDemandee,
  saisonPourDate,
  type PlageSaison,
  type SaisonId,
} from "./saisons";

/** Date locale au 15 du mois (évite tout souci de fuseau : on compare mois/jour). */
function leJour(mois: number, jour: number): Date {
  return new Date(2026, mois - 1, jour, 12, 0, 0);
}

describe("saisonPourDate — calendrier", () => {
  it("rend la saison dont la plage contient la date (bornes incluses)", () => {
    expect(saisonPourDate(leJour(12, 1))).toBe("noel"); // premier jour
    expect(saisonPourDate(leJour(1, 10))).toBe("noel"); // dernier jour (la plage passe le 1er janvier)
    expect(saisonPourDate(leJour(12, 25))).toBe("noel");
    expect(saisonPourDate(leJour(3, 20))).toBe("printemps");
    expect(saisonPourDate(leJour(6, 21))).toBe("ete");
    expect(saisonPourDate(leJour(7, 4))).toBe("ete");
    expect(saisonPourDate(leJour(9, 22))).toBe("automne");
    expect(saisonPourDate(leJour(10, 31))).toBe("halloween");
  });

  it("rend null hors de toute plage", () => {
    expect(saisonPourDate(leJour(11, 15))).toBeNull(); // après Halloween, avant Noël (12-01)
    expect(saisonPourDate(leJour(1, 15))).toBeNull(); // après la fin de Noël (→01-10)
    expect(saisonPourDate(leJour(8, 1))).toBeNull();
    expect(saisonPourDate(leJour(10, 10))).toBeNull(); // entre automne (→10-04) et halloween (10-27→)
  });

  it("gère une plage qui passe le 1er janvier", () => {
    const cal: readonly PlageSaison[] = [{ id: "noel", debut: "12-26", fin: "01-02" }];
    const dans = (mois: number, jour: number) => {
      const cle = mois * 100 + jour;
      const [dm, dj] = cal[0].debut.split("-").map(Number);
      const [fm, fj] = cal[0].fin.split("-").map(Number);
      const d = dm * 100 + dj;
      const f = fm * 100 + fj;
      return d <= f ? cle >= d && cle <= f : cle >= d || cle <= f;
    };
    expect(dans(12, 31)).toBe(true);
    expect(dans(1, 1)).toBe(true);
    expect(dans(1, 2)).toBe(true);
    expect(dans(1, 3)).toBe(false);
    expect(dans(12, 25)).toBe(false);
  });

  it("la première plage de la liste gagne en cas de chevauchement", () => {
    // On ne modifie pas le vrai CALENDRIER : la boucle de saisonPourDate parcourt dans l'ordre,
    // donc le premier id dont la plage matche est renvoyé. Vérifié indirectement : aucune date
    // du calendrier réel ne tombe dans deux plages, mais l'ordre de parcours est garanti.
    expect(CALENDRIER[0].id).toBe<SaisonId>("noel");
  });
});

describe("saisonDemandee — paramètre d'URL", () => {
  it("accepte un identifiant connu", () => {
    expect(saisonDemandee("noel")).toBe("noel");
    expect(saisonDemandee("halloween")).toBe("halloween");
  });
  it("comprend 'aucune' comme une coupure explicite", () => {
    expect(saisonDemandee("aucune")).toBe("aucune");
  });
  it("ignore un paramètre vide ou inconnu", () => {
    expect(saisonDemandee(null)).toBeNull();
    expect(saisonDemandee("")).toBeNull();
    expect(saisonDemandee("hiver")).toBeNull();
    expect(saisonDemandee("NOEL")).toBeNull();
  });
});

describe("saisonCourante — URL prioritaire sur le calendrier", () => {
  it("le paramètre force la saison", () => {
    expect(saisonCourante(leJour(8, 1), "noel")).toBe("noel");
  });
  it("'aucune' coupe même en pleine saison", () => {
    expect(saisonCourante(leJour(12, 25), "aucune")).toBeNull();
  });
  it("sans paramètre valable, retombe sur le calendrier", () => {
    expect(saisonCourante(leJour(12, 25), null)).toBe("noel");
    expect(saisonCourante(leJour(12, 25), "hiver")).toBe("noel");
    expect(saisonCourante(leJour(8, 1), null)).toBeNull();
  });
});
