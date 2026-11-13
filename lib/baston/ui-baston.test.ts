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
    const { config } = configPourLancer({ ...configLobbyParDefaut(), perso: "durif", adversaires: ["tigre", "elsa"] as IdPerso[] }, 0.5);
    expect(config.joueurs.map((j) => j.perso)).toEqual(["durif", "tigre", "elsa"]);
    expect(["toit", "parking", "truck"]).toContain(config.stage);
  });

  it("garde : ni jeu, ni rendu, ni réseau en import statique depuis la vue Palantir ou les composants", () => {
    const fichiers = ["app/components/Agroparc3D.tsx", ...readdirSync("app/components/baston").filter((f) => /\.tsx?$/.test(f)).map((f) => join("app/components/baston", f))];
    const interdit = /from\s+["']@\/lib\/baston\/(jeu|rendu[^"']*|anim|effets|sons|camera|match|combat|reseau\/client|reseau\/prediction|reseau\/serialisation|reseau\/horloge|persos(\/index)?)["']/;
    for (const f of fichiers) {
      const src = readFileSync(f, "utf8").split("\n").filter((l) => /^\s*import\s/.test(l) && !/^\s*import\s+type\s/.test(l)).join("\n");
      expect(src, f).not.toMatch(interdit);
    }
    expect(readFileSync("app/components/Agroparc3D.tsx", "utf8")).toContain('import("@/lib/baston/jeu")');
  });
});
