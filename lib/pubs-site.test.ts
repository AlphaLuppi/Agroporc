import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { RESTAURANTS } from "./restaurants";
import {
  PARTENAIRES,
  PUBS_PARTENAIRES,
  PUBS_SITE,
  delaiRotationMs,
  partenaireDe,
  poolPubs,
  tirerCote,
  tirerPub,
  vuesPub,
  type GabaritPub,
  type PubSite,
} from "./pubs-site";

/** Générateur déterministe (mulberry32). */
function graine(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TOUTES = [...PUBS_SITE, ...PUBS_PARTENAIRES];
const QUATRE_GABARITS: GabaritPub[] = ["miniature", "choc", "promo", "temoin"];

describe("catalogue des fausses pubs", () => {
  it("chaque restaurant de la liste a au moins cinq variantes, dans les quatre gabarits", () => {
    for (const r of RESTAURANTS) {
      const pubs = PUBS_SITE.filter((p) => p.annonceur === r.slug);
      expect(pubs.length, r.nom).toBeGreaterThanOrEqual(5);
      const gabarits = new Set<GabaritPub>(pubs.map((p) => p.gabarit));
      expect(gabarits.size, r.nom).toBe(4);
    }
  });

  it("aucune pub pour un restaurant inconnu, ids uniques", () => {
    const slugs = new Set(RESTAURANTS.map((r) => r.slug));
    for (const p of PUBS_SITE) expect(slugs.has(p.annonceur), p.id).toBe(true);
    expect(new Set(PUBS_SITE.map((p) => p.id)).size).toBe(PUBS_SITE.length);
  });
});

describe("catalogue des sites partenaires", () => {
  it("chaque partenaire a au moins cinq pubs, dans les quatre gabarits", () => {
    for (const part of PARTENAIRES) {
      const pubs = PUBS_PARTENAIRES.filter((p) => p.annonceur === part.cle);
      expect(pubs.length, part.cle).toBeGreaterThanOrEqual(5);
      const gabarits = new Set<GabaritPub>(pubs.map((p) => p.gabarit));
      expect(gabarits.size, part.cle).toBe(4);
    }
  });

  it("toute pub partenaire a pour annonceur un partenaire connu", () => {
    const cles = new Set(PARTENAIRES.map((p) => p.cle));
    for (const p of PUBS_PARTENAIRES) expect(cles.has(p.annonceur), p.id).toBe(true);
  });

  it("aucune clé de partenaire n'est un slug de restaurant", () => {
    const slugs = new Set(RESTAURANTS.map((r) => r.slug));
    for (const part of PARTENAIRES) expect(slugs.has(part.cle), part.cle).toBe(false);
  });

  it("clés de partenaires uniques", () => {
    expect(new Set(PARTENAIRES.map((p) => p.cle)).size).toBe(PARTENAIRES.length);
  });

  it("l'url est en https et son domaine correspond", () => {
    for (const part of PARTENAIRES) {
      const url = new URL(part.url);
      expect(url.protocol, part.cle).toBe("https:");
      expect([part.domaine, `www.${part.domaine}`], part.cle).toContain(url.hostname);
    }
  });

  it("couleur au format #rrggbb", () => {
    for (const part of PARTENAIRES) expect(part.couleur, part.cle).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it("picto non vide, avec au moins un tracé", () => {
    for (const part of PARTENAIRES) {
      expect(part.picto.trim().length, part.cle).toBeGreaterThan(0);
      expect(part.picto.includes("<path") || part.picto.includes("<rect"), part.cle).toBe(true);
    }
  });

  it("le fichier du visage existe dans public", () => {
    for (const part of PARTENAIRES) {
      expect(existsSync(join(process.cwd(), "public", part.visage)), `${part.cle} ${part.visage}`).toBe(true);
    }
  });
});

describe("textes de toutes les pubs", () => {
  it("textes remplis, accroches en capitales et assez courtes pour la colonne", () => {
    for (const p of TOUTES) {
      for (const t of [p.badge, p.accroche, p.sous, p.cta]) expect(t.trim().length, p.id).toBeGreaterThan(0);
      expect(p.accroche, p.id).toBe(p.accroche.toUpperCase());
      expect(p.accroche.length, p.id).toBeLessThanOrEqual(70);
      expect(p.badge.length, p.id).toBeLessThanOrEqual(12);
      expect(p.sous.length, p.id).toBeLessThanOrEqual(60);
      expect(p.cta.length, p.id).toBeLessThanOrEqual(22);
      expect(p.cta, p.id).toBe(p.cta.toUpperCase());
    }
  });

  it("ids et accroches uniques sur les deux catalogues", () => {
    expect(new Set(TOUTES.map((p) => p.id)).size).toBe(TOUTES.length);
    expect(new Set(TOUTES.map((p) => p.accroche)).size).toBe(TOUTES.length);
  });
});

describe("poolPubs", () => {
  it("sans restaurants, exactement les pubs des partenaires", () => {
    const pool = poolPubs(false);
    expect(pool.length).toBe(PUBS_PARTENAIRES.length);
    expect(new Set(pool.map((p) => p.id))).toEqual(new Set(PUBS_PARTENAIRES.map((p) => p.id)));
  });

  it("avec restaurants, chaque pub des deux catalogues exactement une fois", () => {
    const pool = poolPubs(true);
    expect(pool.length).toBe(TOUTES.length);
    expect(new Set(pool.map((p) => p.id))).toEqual(new Set(TOUTES.map((p) => p.id)));
  });
});

describe("partenaireDe", () => {
  it("rend le bon partenaire pour une pub partenaire", () => {
    for (const p of PUBS_PARTENAIRES) expect(partenaireDe(p)?.cle, p.id).toBe(p.annonceur);
  });

  it("rend undefined pour une pub de restaurant", () => {
    for (const p of PUBS_SITE) expect(partenaireDe(p), p.id).toBeUndefined();
  });
});

describe("tirerPub", () => {
  it("même graine, même suite", () => {
    const a = graine(7), b = graine(7);
    for (let i = 0; i < 20; i++) expect(tirerPub(a).id).toBe(tirerPub(b).id);
  });

  it("évite les ids, les annonceurs et les gabarits demandés", () => {
    const alea = graine(3);
    for (let i = 0; i < 200; i++) {
      const p = tirerPub(alea, { ids: ["dubble-1"], annonceurs: ["vival", "la_mijote"], gabarits: ["choc"] });
      expect(p.id).not.toBe("dubble-1");
      expect(p.gabarit).not.toBe("choc");
      expect(["vival", "la_mijote"]).not.toContain(p.annonceur);
    }
  });

  it("atteint toutes les variantes", () => {
    const alea = graine(11), vus = new Set<string>();
    for (let i = 0; i < 4000; i++) vus.add(tirerPub(alea).id);
    expect(vus.size).toBe(PUBS_SITE.length);
  });

  it("relâche les exclusions plutôt que de ne rien rendre, et tient les bornes du générateur", () => {
    const tous = RESTAURANTS.map((r) => r.slug);
    expect(tirerPub(() => 0.5, { annonceurs: tous })).toBeDefined();
    expect(tirerPub(() => 0.5, { gabarits: QUATRE_GABARITS, annonceurs: ["vival"] }).annonceur).not.toBe("vival");
    expect(tirerPub(() => 0.5, { ids: PUBS_SITE.map((p) => p.id) })).toBeDefined();
    expect(tirerPub(() => 1)).toBe(PUBS_SITE[PUBS_SITE.length - 1]);
    expect(tirerPub(() => 0)).toBe(PUBS_SITE[0]);
  });
});

/** Simule les deux côtés de l'écran et vérifie les contraintes à chaque rotation. Rend les pubs vues. */
function simuler(pool: readonly PubSite[], seed: number, tours: number): Set<string> {
  const alea = graine(seed);
  const vus = new Set<string>();
  const cotes: PubSite[] = [];
  cotes[0] = tirerCote(alea, null, null, pool);
  cotes[1] = tirerCote(alea, null, cotes[0], pool);
  vus.add(cotes[0].id);
  vus.add(cotes[1].id);
  for (let i = 0; i < tours; i++) {
    const k = i % 2;
    const ancienne = cotes[k];
    const autre = cotes[1 - k];
    const nouvelle = tirerCote(alea, ancienne, autre, pool);
    const ctx = `tour ${i} ${ancienne.id} -> ${nouvelle.id} (autre ${autre.id})`;
    expect(nouvelle.id, ctx).not.toBe(ancienne.id);
    expect(nouvelle.annonceur, ctx).not.toBe(autre.annonceur);
    expect(nouvelle.annonceur, ctx).not.toBe(ancienne.annonceur);
    expect(nouvelle.gabarit, ctx).not.toBe(autre.gabarit);
    cotes[k] = nouvelle;
    vus.add(nouvelle.id);
  }
  return vus;
}

describe("tirerCote", () => {
  it("pool des partenaires : contraintes tenues sur 600 tours, toutes les pubs atteintes", () => {
    const vus = simuler(poolPubs(false), 21, 600);
    for (const p of PUBS_PARTENAIRES) expect(vus.has(p.id), p.id).toBe(true);
  });

  it("pool complet : contraintes tenues sur 600 tours, restaurants et partenaires présents", () => {
    const pool = poolPubs(true);
    const vus = simuler(pool, 42, 600);
    const vues = pool.filter((p) => vus.has(p.id));
    expect(vues.some((p) => partenaireDe(p) === undefined)).toBe(true);
    expect(vues.some((p) => partenaireDe(p) !== undefined)).toBe(true);
  });
});

describe("habillage", () => {
  it("compteur de vues stable et entre 1,1 et 90 M", () => {
    for (const p of TOUTES) {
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
