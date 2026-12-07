/**
 * Couleurs des particules selon le fond du thème. PUR (testé) : le composant lit la couleur de
 * fond calculée du <body> et la passe ici. On ne liste pas les thèmes : un thème ajouté plus tard
 * est classé clair ou sombre d'après sa couleur de fond.
 */
import type { MelangeParticules } from "./config";

/** « #rgb », « #rrggbb », « rgb(r, g, b) » ou « rgba(r, g, b, a) » → [r, g, b] (0–255), null sinon. */
export function lireCouleur(c: string): [number, number, number] | null {
  const s = c.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split("").map((x) => x + x).join("") : hex[1];
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgb = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(s);
  return rgb ? [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])] : null;
}

/** Luminance relative (WCAG) d'une couleur sRGB. */
export function luminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** Le fond est-il clair ? (illisible ou transparent : on le suppose sombre, le thème par défaut). */
export function fondClair(couleurFond: string): boolean {
  const c = lireCouleur(couleurFond);
  if (!c || /rgba\(.*,\s*0\s*\)$/.test(couleurFond.trim())) return false;
  return luminance(c) > 0.4;
}

/** Couleur et contour d'une particule : sa teinte (0..1) choisit dans la palette du fond. */
export function peindre(m: MelangeParticules, teinte: number, clair: boolean): { couleur: string; contour: string | null } {
  const palette = clair ? m.couleurs.clair : m.couleurs.sombre;
  const couleur = palette[Math.min(palette.length - 1, Math.floor(teinte * palette.length))];
  return { couleur, contour: clair ? m.contourClair ?? null : null };
}
