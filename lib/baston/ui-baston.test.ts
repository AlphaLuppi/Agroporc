import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import LobbyBaston from "../../app/components/baston/LobbyBaston";
import HudBastonUi from "../../app/components/baston/HudBaston";
import MenuPauseBaston from "../../app/components/baston/MenuPauseBaston";
import FinBaston from "../../app/components/baston/FinBaston";
import PanneauBaston from "../../app/components/baston/PanneauBaston";
import LiaisonsBaston from "../../app/components/baston/LiaisonsBaston";
import LobbyBastonEnLigne from "../../app/components/baston/LobbyBastonEnLigne";
import HudReseauBaston from "../../app/components/baston/HudReseauBaston";
import { etatLobbyInitial, ecrireReprise, lireReprise, effacerReprise, type EtatLobbyEnLigne } from "./reseau/lobby-en-ligne";
import { REGLAGES_SALLE_DEFAUT } from "./reseau/protocole";
import { configLobbyParDefaut, configPourLancer } from "./lobby";
import { reglagesParDefaut } from "./reglages";
import { FICHES } from "./persos/fiches";
import { PERSOS } from "./persos";
import { ID_PERSOS, type IdPerso } from "./persos/types";
import type { HudBaston } from "./jeu";

const rien = () => {};
const hud6 = (): HudBaston => ({
  phase: "jeu", decompte: 0, chrono: 312, suddenDeath: false, pause: false, commentaire: { nom: "Hervé", texte: "Tu n'es pas le chef de ce stage !" }, fin: null,
  bulles: [{ id: 1, x: 100, y: 80, texte: "BONK !", couleur: "#ff5a5a" }],
  joueurs: ID_PERSOS.map((p, i) => ({ port: i, nom: `J${i + 1}`, perso: p, nomPerso: FICHES[p].nom, pourcent: 10 * i, stocks: 4 - (i % 4), couleur: "#5aa8ff", equipe: i, elimine: i === 5 })),
});
const radios = (html: string, nom: string) => Array.from(html.matchAll(new RegExp(`<input[^>]*type="radio"[^>]*name="[^"]*${nom}[^"]*"[^>]*>`, "g")));

describe("interface de La Baston du Midi", () => {
  it("fiches légères identiques aux tables des persos", () => {
    for (const id of ID_PERSOS) {
      expect(FICHES[id].nom).toBe(PERSOS[id].nom);
      expect(FICHES[id].sousTitre).toBe(PERSOS[id].sousTitre);
      expect(FICHES[id].victoire).toBe(PERSOS[id].lore.victoire);
    }
  });

  it("lobby : radios natives pour les persos et le stage, champs étiquetés", () => {
    const html = renderToStaticMarkup(createElement(LobbyBaston, { config: configLobbyParDefaut(), surConfig: rien, surLancer: rien, surFermer: rien, reglages: reglagesParDefaut(), surReglages: rien }));
    expect(html).toContain('aria-label="La Baston du Midi"');
    expect(radios(html, "perso")).toHaveLength(6);
    expect(radios(html, "stage")).toHaveLength(4);
    for (const f of Object.values(FICHES)) { expect(html).toContain(f.nom); expect(html).toContain(f.sousTitre.replace(/'/g, "&#x27;")); }
    for (const id of ["stocks", "duree", "nbAdversaires"]) {
      const m = html.match(new RegExp(`id="([^"]*${id})"`));
      expect(m).not.toBeNull();
      expect(html).toContain(`for="${m![1]}"`);
    }
    expect(html).toMatch(/<button[^>]*>Lancer l&#x27;entraînement<\/button>/);
  });

  it("panneau : Hors ligne / En ligne en radios natives", () => {
    const html = renderToStaticMarkup(createElement(PanneauBaston, { mode: "local", surMode: rien, children: createElement("p", null, "lobby") }));
    expect(radios(html, "mode")).toHaveLength(2);
    expect(html).toContain("Hors ligne");
    expect(html).toContain("En ligne");
  });

  it("HUD à 6 joueurs : pourcentages, stocks, chrono, région aria-live", () => {
    const html = renderToStaticMarkup(createElement(HudBastonUi, { hud: hud6() }));
    for (let i = 0; i < 6; i++) expect(html).toContain(`${10 * i}<small>%</small>`);
    expect(html).toContain("5:12");
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("BONK !");
    expect(html).toContain("Hervé");
    expect((html.match(/data-elimine="true"/g) ?? []).length).toBe(1);
  });

  it("menu pause et écran de fin", () => {
    const pause = renderToStaticMarkup(createElement(MenuPauseBaston, { surReprendre: rien, surQuitter: rien, hitboxes: false, surHitboxes: rien, reglages: reglagesParDefaut(), surReglages: rien }));
    expect(pause).toContain('role="dialog"');
    expect(pause).toContain('aria-modal="true"');
    expect(pause).toContain("Reprendre");
    expect(pause).toMatch(/<input[^>]*type="checkbox"/);
    const fin = renderToStaticMarkup(createElement(FinBaston, { hud: { ...hud6(), phase: "fin", fin: { fini: true, gagnants: [4], suddenDeath: false } }, surRejouer: rien, surQuitter: rien }));
    expect(fin).toContain(FICHES.trefle.victoire);
    expect(fin).toContain("Rejouer");
  });

  it("liaisons : Échap et Start affichés fixes sur la pause", () => {
    const html = renderToStaticMarkup(createElement(LiaisonsBaston, { reglages: reglagesParDefaut(), surReglages: rien }));
    expect(html).toContain("Échap");
    expect(html).toContain("Start");
    expect(html).toContain("Saut (X)");
  });

  it("config de lancement : joueur au port 0, adversaires ensuite", () => {
    const { config } = configPourLancer({ ...configLobbyParDefaut(), perso: "durif", adversaires: ["kirk", "elsa"] as IdPerso[] }, 0.5);
    expect(config.joueurs.map((j) => j.perso)).toEqual(["durif", "kirk", "elsa"]);
    expect(["toit", "parking", "truck"]).toContain(config.stage);
  });

  it("garde : ni jeu, ni rendu, ni réseau en import statique depuis la vue Palantir ou les composants", () => {
    const fichiers = ["app/components/Agroparc3D.tsx", ...readdirSync("app/components/baston").filter((f) => /\.tsx?$/.test(f)).map((f) => join("app/components/baston", f))];
    const interdit = /from\s+["']@\/lib\/baston\/(jeu|rendu[^"']*|anim|effets|sons|camera|match|combat|reseau\/client|reseau\/prediction|reseau\/serialisation|reseau\/horloge|reseau\/jeu-en-ligne|reseau\/salle|persos(\/index)?)["']/;
    for (const f of fichiers) {
      const src = readFileSync(f, "utf8").split("\n").filter((l) => /^\s*import\s/.test(l) && !/^\s*import\s+type\s/.test(l)).join("\n");
      expect(src, f).not.toMatch(interdit);
    }
    expect(readFileSync("app/components/Agroparc3D.tsx", "utf8")).toContain('import("@/lib/baston/jeu")');
  });

  it("atelier d'animation : page de développement seulement, rien en import statique hors des types", () => {
    expect(readFileSync("app/dev/baston-atelier/page.tsx", "utf8")).toMatch(/NODE_ENV === "production"\) notFound\(\)/);
    const src = readFileSync("app/dev/baston-atelier/AtelierBaston.tsx", "utf8").split("\n").filter((l) => /^\s*import\s/.test(l) && !/^\s*import\s+type\s/.test(l)).join("\n");
    expect(src).not.toMatch(/@\/lib\/baston\/(atelier|rendu|anim|jeu|camera|stages)["']/);
    for (const f of ["app/components/Agroparc3D.tsx", ...readdirSync("app/components/baston").map((f) => join("app/components/baston", f))]) expect(readFileSync(f, "utf8"), f).not.toContain("atelier");
  });

  it("lobby en ligne : créer, rejoindre par code, liste des parties", () => {
    const actions = new Proxy({}, { get: () => rien }) as never;
    const etat: EtatLobbyEnLigne = { ...etatLobbyInitial(), connexion: "ouverte", liste: [{ code: "ABCD", hote: "Léa", joueurs: 2, places: 6 }] };
    const html = renderToStaticMarkup(createElement(LobbyBastonEnLigne, { etat, actions, pseudo: "", surPseudo: rien, perso: "kirk", surPerso: rien, surFermer: rien }));
    expect(html).toContain('aria-label="La Baston du Midi en ligne"');
    expect(html).toMatch(/<button[^>]*>Créer une partie<\/button>/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Rejoindre<\/button>/);
    const m = html.match(/<label for="([^"]+)">Code de la partie<\/label>/);
    expect(m).not.toBeNull();
    expect(html).toContain(`id="${m![1]}"`);
    expect(html).toContain('aria-label="Rejoindre la partie ABCD"');
    expect(radios(html, "perso")).toHaveLength(6);
  });

  it("salon en ligne : code, joueurs, lancement réservé à l'hôte", () => {
    const actions = new Proxy({}, { get: () => rien }) as never;
    const salon = { code: "WXYZ", phase: "salon" as const, reglages: REGLAGES_SALLE_DEFAUT(), votesRevanche: [], joueurs: [
      { id: 1, nom: "Léa", perso: "elsa" as const, couleur: 0, equipe: 0, connecte: true, hote: true },
      { id: 2, nom: "Tom", perso: "durif" as const, couleur: 1, equipe: 1, connecte: true, hote: false },
    ] };
    const rendre = (moi: number) => renderToStaticMarkup(createElement(LobbyBastonEnLigne, { etat: { ...etatLobbyInitial(), connexion: "ouverte", moi, salon }, actions, pseudo: "", surPseudo: rien, perso: "elsa", surPerso: rien, surFermer: rien }));
    const hote = rendre(1);
    expect(hote).toContain('data-baston-code="WXYZ"');
    expect((hote.match(/data-baston-joueur=/g) ?? []).length).toBe(2);
    expect(hote).toMatch(/<button[^>]*>Lancer la partie<\/button>/);
    expect(rendre(2)).not.toContain("Lancer la partie");
  });

  it("pastille réseau et revanche en ligne", () => {
    const html = renderToStaticMarkup(createElement(HudReseauBaston, { stats: { etat: "ouverte", ping: 42, rollbacks: 7 } }));
    expect(html).toContain("data-baston-reseau");
    expect(html).toContain('data-ping="42"');
    expect(html).toContain('data-rollbacks="7"');
    const fin = renderToStaticMarkup(createElement(FinBaston, { hud: { ...hud6(), phase: "fin", fin: { fini: true, gagnants: [0], suddenDeath: false } }, surRejouer: rien, surQuitter: rien, enLigne: { votes: 1, joueurs: 2, aVote: false } }));
    expect(fin).toMatch(/<button[^>]*>Revanche<\/button>/);
    expect(fin).toContain("1 / 2");
  });

  it("reprise mémorisée 20 s au plus", () => {
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    ecrireReprise({ code: "ABCD", joueur: 3, jeton: "j" }, 1000, s);
    expect(lireReprise(s, 15_000)).toEqual({ code: "ABCD", joueur: 3, jeton: "j" });
    expect(lireReprise(s, 22_000)).toBeNull();
    effacerReprise(s);
    expect(lireReprise(s, 2000)).toBeNull();
  });
});
