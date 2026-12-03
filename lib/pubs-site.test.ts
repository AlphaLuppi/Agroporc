import { describe, expect, it } from "vitest";
import { RESTAURANTS } from "./restaurants";
import { PUBS_SITE, delaiRotationMs, tirerPub, vuesPub, type GabaritPub } from "./pubs-site";

/** Générateur déterministe (mulberry32). */
function graine(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("catalogue des fausses pubs", () => {
  it("chaque restaurant de la liste a au moins cinq variantes, dans les quatre gabarits", () => {
    for (const r of RESTAURANTS) {
      const pubs = PUBS_SITE.filter((p) => p.resto === r.slug);
      expect(pubs.length, r.nom).toBeGreaterThanOrEqual(5);
      const gabarits = new Set<GabaritPub>(pubs.map((p) => p.gabarit));
      expect(gabarits.size, r.nom).toBe(4);
    }
  });

  it("aucune pub pour un restaurant inconnu, ids uniques", () => {
    const slugs = new Set(RESTAURANTS.map((r) => r.slug));
    for (const p of PUBS_SITE) expect(slugs.has(p.resto), p.id).toBe(true);
    expect(new Set(PUBS_SITE.map((p) => p.id)).size).toBe(PUBS_SITE.length);
  });

  it("textes remplis, accroches en capitales et assez courtes pour la colonne", () => {
    for (const p of PUBS_SITE) {
      for (const t of [p.badge, p.accroche, p.sous, p.cta]) expect(t.trim().length, p.id).toBeGreaterThan(0);
      expect(p.accroche, p.id).toBe(p.accroche.toUpperCase());
      expect(p.accroche.length, p.id).toBeLessThanOrEqual(70);
      expect(p.badge.length, p.id).toBeLessThanOrEqual(12);
      expect(p.sous.length, p.id).toBeLessThanOrEqual(60);
    }
    expect(new Set(PUBS_SITE.map((p) => p.accroche)).size).toBe(PUBS_SITE.length);
  });
});

describe("tirerPub", () => {
  it("même graine, même suite", () => {
    const a = graine(7), b = graine(7);
    for (let i = 0; i < 20; i++) expect(tirerPub(a).id).toBe(tirerPub(b).id);
  });

  it("évite les ids et les restaurants demandés", () => {
    const alea = graine(3);
    for (let i = 0; i < 200; i++) {
      const p = tirerPub(alea, { ids: ["dubble-1"], restos: ["vival", "la_mijote"], gabarits: ["choc"] });
      expect(p.id).not.toBe("dubble-1");
      expect(p.gabarit).not.toBe("choc");
      expect(["vival", "la_mijote"]).not.toContain(p.resto);
    }
  });

  it("atteint toutes les variantes", () => {
    const alea = graine(11), vus = new Set<string>();
    for (let i = 0; i < 4000; i++) vus.add(tirerPub(alea).id);
    expect(vus.size).toBe(PUBS_SITE.length);
  });

  it("relâche les exclusions plutôt que de ne rien rendre, et tient les bornes du générateur", () => {
    const tous = RESTAURANTS.map((r) => r.slug);
    expect(tirerPub(() => 0.5, { restos: tous })).toBeDefined();
    expect(tirerPub(() => 0.5, { gabarits: ["miniature", "choc", "promo", "temoin"], restos: ["vival"] }).resto).not.toBe("vival");
    expect(tirerPub(() => 0.5, { ids: PUBS_SITE.map((p) => p.id) })).toBeDefined();
    expect(tirerPub(() => 1)).toBe(PUBS_SITE[PUBS_SITE.length - 1]);
    expect(tirerPub(() => 0)).toBe(PUBS_SITE[0]);
  });
});

describe("habillage", () => {
  it("compteur de vues stable et entre 1,1 et 90 M", () => {
    for (const p of PUBS_SITE) {
      const v = vuesPub(p.id);
      expect(v).toBe(vuesPub(p.id));
      expect(v).toMatch(/^\d{1,2},\d M de vues$/);
    }
  });

  it("rotation entre 14 et 26 s", () => {
    expect(delaiRotationMs(() => 0)).toBe(14000);
    expect(delaiRotationMs(() => 0.9999)).toBeLessThan(26000);
  });
});
