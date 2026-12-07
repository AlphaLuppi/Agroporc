import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IDS_SAISONS, SAISONS } from "./config";
import { AccessoiresSaison, cssSaisons, SymbolesSaison } from "./accessoires-svg";
import { creerPorteAccessoire } from "./accessoire-3d";
import { Object3D, Quaternion, Vector3 } from "three";

describe("accessoires 2D et symboles", () => {
  it("chaque saison a son accessoire, rendu caché sauf la saison de <html>", () => {
    const html = renderToStaticMarkup(createElement(AccessoiresSaison, { place: { x: "50%", y: "10%", largeur: "80%" } }));
    for (const id of IDS_SAISONS) expect(html).toContain(`data-pour-saison="${id}"`);
    expect(html).toContain('aria-hidden="true"');
    const css = cssSaisons();
    expect(css).toContain("[data-pour-saison]{display:none}");
    for (const id of IDS_SAISONS) expect(css).toContain(`html[data-saison="${id}"] [data-pour-saison="${id}"]{display:block}`);
  });

  it("un symbole par saison qui en déclare un ; le soleil ne s'efface que s'il est remplacé", () => {
    const html = renderToStaticMarkup(createElement(SymbolesSaison, {}));
    const css = cssSaisons();
    for (const id of IDS_SAISONS) {
      const a = SAISONS[id].symbole !== null;
      expect(html.includes(`data-pour-saison="${id}"`)).toBe(a);
      expect(css.includes(`html[data-saison="${id}"][data-theme="normal"] .pdj-soleil-theme`)).toBe(a);
    }
  });
});

describe("accessoires 3D", () => {
  it("se construisent pour chaque saison, ne montrent que la saison demandée et se libèrent", () => {
    const os = new Object3D();
    const porte = creerPorteAccessoire(os, { p: new Vector3(0, 1, 0), q: new Quaternion(), s: 0.5 }, { point: [0, 1.2, 0], taille: 0.3 }, true);
    const visibles = () => os.children.flatMap((c) => c.children).filter((c) => c.visible).length;
    porte.saison(null);
    expect(visibles()).toBe(0);
    for (const id of IDS_SAISONS) {
      porte.saison(id);
      porte.animer(1 / 60);
      expect(visibles()).toBe(1);
    }
    porte.dispose();
    expect(os.children.length).toBe(0);
  });
});
