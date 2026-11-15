import { describe, expect, it } from "vitest";
import { BOUTON, entreeNulle, type EntreeFrame } from "../contrat";
import { DECOMPTE } from "../match";
import { SalleBaston, type Sortie } from "./salle";
import { creerHorloge } from "./horloge";
import { creerSourceEnLigne, type SourceEnLigne } from "./jeu-en-ligne";
import { appliquerConnexion, appliquerMessage, etatLobbyInitial, monPort, suisHote } from "./lobby-en-ligne";
import { ecrireMonde } from "./serialisation";
import type { MessageServeur } from "./protocole";

const E = (p: Partial<EntreeFrame> = {}): EntreeFrame => ({ ...entreeNulle(), ...p });

describe("horloge", () => {
  it("estime la frame du serveur et affiche un demi aller-retour en avance", () => {
    const h = creerHorloge();
    const L = 50; // ms par sens
    const serveur = (t: number) => Math.floor((t * 60) / 1000);
    for (let t = 0; t < 5000; t += 100) h.pong(t - 2 * L, serveur(t - L), t);
    const t = 5000;
    expect(Math.abs(h.frameServeur(t) - serveur(t))).toBeLessThanOrEqual(2);
    expect(h.rtt()).toBeCloseTo(2 * L, 0);
    expect(h.frameAffichee(t)).toBeGreaterThanOrEqual(serveur(t) + Math.ceil((L * 60) / 1000));
  });
});

describe("lobby en ligne", () => {
  it("applique les messages du serveur", () => {
    let e = appliquerConnexion(etatLobbyInitial(), "connexion");
    e = appliquerMessage(e, { t: "bienvenue", v: 1, joueur: 3 });
    expect(e.connexion).toBe("ouverte");
    e = appliquerMessage(e, { t: "session", code: "ABCD", joueur: 3, jeton: "j" });
    expect(e.reprise).toEqual({ code: "ABCD", joueur: 3, jeton: "j" });
    e = appliquerMessage(e, { t: "salon", salon: { code: "ABCD", phase: "salon", reglages: { stage: "hasard", stocks: 4, dureeMin: 8, equipes: false, tirAllie: true, visible: true }, votesRevanche: [], joueurs: [{ id: 3, nom: "A", perso: "tigre", couleur: 0, equipe: 0, connecte: true, hote: true }] } });
    expect(suisHote(e)).toBe(true);
    e = appliquerMessage(e, { t: "refus", quoi: "lancer", raison: "joueurs" });
    expect(e.erreur).toContain("2 joueurs");
    e = appliquerMessage(e, { t: "debut", numero: 1, config: { stage: "toit", stocks: 4, dureeMin: 8, equipes: false, tirAllie: true, joueurs: [] }, graine: 1, ports: { 3: 1 }, frame: 0 });
    expect(monPort(e)).toBe(1);
    expect(appliquerConnexion(e, "fermee").debut).toBeNull();
  });
});

/** Salle locale + 2 sources, latence `L` ms par sens ; `delai` d'entrée. Rend la salle et les sources après `frames`. */
function partie(delai: number, L: number, entree: (port: number, t: number, src: SourceEnLigne) => EntreeFrame, finMs: number, observer?: (s: SalleBaston) => void) {
  const s = new SalleBaston("TEST", 5, 0);
  s.ajouter(1, "A", "a", 0); s.ajouter(2, "B", "b", 0);
  const sorties: { t: number; a: number; s: Sortie }[] = [];
  const pousser = (out: Sortie[], t: number) => { for (const o of out) for (const a of [1, 2]) if (o.a === "tous" || o.a === a) sorties.push({ t: t + L, a, s: o }); };
  pousser(s.recevoir(1, { t: "lancer" }, 0), 0);
  const debut = sorties.find((x) => x.s.texte?.t === "debut")!.s.texte as Extract<MessageServeur, { t: "debut" }>;
  const versServeur: { t: number; id: number; tr: Uint8Array }[] = [];
  const sources: SourceEnLigne[] = [1, 2].map((id) => creerSourceEnLigne({ debut, moi: id, delai, lien: { envoyerTrame: (tr) => versServeur.push({ t: now + L, id, tr }) } }));
  let now = 0;
  for (; now <= finMs; now += 1000 / 60) {
    for (const x of versServeur.filter((x) => x.t <= now)) s.recevoirEntrees(x.id, x.tr);
    versServeur.splice(0, versServeur.length, ...versServeur.filter((x) => x.t > now));
    pousser(s.tic(now), now);
    observer?.(s);
    if (Math.round(now) % 250 < 17) sources.forEach((src, i) => src.horloge.pong(now - 2 * L, s.monde!.frame - Math.round((L * 60) / 1000), now));
    const arr = sorties.filter((x) => x.t <= now);
    sorties.splice(0, sorties.length, ...sorties.filter((x) => x.t > now));
    for (const x of arr) if (x.s.binaire) sources[x.a - 1].recevoirSnap(x.s.binaire, now);
    sources.forEach((src) => src.image(now, entree(src.port, now, src)));
  }
  return { s, sources };
}

describe("jeu en ligne contre une salle locale", () => {
  for (const delai of [0, 1, 2, 3, 4]) {
    it(`délai d'entrée ${delai} : les entrées arrivent à temps et les mondes convergent`, () => {
      const fin = ((DECOMPTE + 240) * 1000) / 60;
      const { s, sources } = partie(delai, 40, (port, t) => (t < fin - 1500 && Math.floor(t / 400) % 2 === port ? E({ sx: 80 }) : E()), fin);
      // aucune entrée tardive au point de devoir rembobiner souvent : la prédiction est en avance
      expect(s.rembobinages).toBeLessThan(5);
      for (const src of sources) {
        expect(src.stats().rollbacks).toBeGreaterThan(10);
        // le monde prédit à la frame du serveur est celui du serveur : on compare l'état autoritaire rejoué
        expect(src.monde.frame).toBeGreaterThanOrEqual(s.monde!.frame);
      }
      // entrées neutres depuis 1,5 s : à frames égales, mondes prédits et serveur identiques à l'octet
      const f = sources[0].monde.frame;
      expect(sources[1].monde.frame).toBe(f);
      let t = fin;
      while (s.monde!.frame < f) { t += 4; s.tic(t); }
      expect(s.monde!.frame).toBe(f);
      for (const src of sources) expect(ecrireMonde(src.monde)).toEqual(ecrireMonde(s.monde!));
      // les entrées ont bien été jouées : les persos ont couru
      const p0 = s.monde!.persos[0];
      expect(p0.stocks < 4 || Math.abs(p0.x - (-40)) > 5).toBe(true);
    });
  }

  it("un rollback corrige un écart du monde prédit", () => {
    const fin = ((DECOMPTE + 120) * 1000) / 60;
    const { s, sources } = partie(1, 30, () => E(), fin);
    const src = sources[0];
    src.monde.persos[1].x += 25; // écart local
    // instantané suivant : le serveur continue, les entrées sont neutres
    let now = fin;
    for (let k = 0; k < 10; k++) {
      now += 1000 / 60;
      for (const o of s.tic(now)) if (o.binaire) src.recevoirSnap(o.binaire, now);
      src.image(now, E());
    }
    const autre = sources[1];
    expect(Math.abs(src.monde.persos[1].x - s.monde!.persos[1].x)).toBeLessThan(1e-9 + Math.abs(autre.monde.persos[1].x - s.monde!.persos[1].x) + 1);
    // à frames égales, mondes identiques
    if (src.monde.frame === s.monde!.frame) expect(ecrireMonde(src.monde)).toEqual(ecrireMonde(s.monde!));
  });

  it("un saut lu à l'image t part à la première frame envoyée après elle, décalée du délai d'entrée", () => {
    for (const delai of [0, 3]) {
      let envoye = -1, serveur = -1;
      const debutJeu = ((DECOMPTE + 30) * 1000) / 60;
      partie(delai, 20, (port, t, src) => {
        if (port === 0 && envoye < 0 && t >= debutJeu) { envoye = src.stats().derniereEnvoyee + 1; return E({ b: BOUTON.X }); }
        return E();
      }, debutJeu + 1500, (s) => {
        const p = s.monde!.persos[0];
        if (serveur < 0 && p.action === "jumpSquat") serveur = s.monde!.frame - p.fa + 1;
      });
      expect(envoye).toBeGreaterThan(DECOMPTE);
      expect(serveur).toBe(envoye);
    }
  });
});

import { lireMessageClient } from "./validation";
describe("validation du nom à la création", () => {
  it("creer et rejoindre portent le nom saisi au lobby", () => {
    expect(lireMessageClient(JSON.stringify({ t: "creer", nom: "Léa" }))).toEqual({ t: "creer", reglages: {}, nom: "Léa" });
    expect(lireMessageClient(JSON.stringify({ t: "rejoindre", code: "ABCD", nom: "Tom" }))).toEqual({ t: "rejoindre", code: "ABCD", nom: "Tom" });
    expect(lireMessageClient(JSON.stringify({ t: "rejoindre", code: "ABCD", nom: 3 }))).toBeNull();
  });
});
