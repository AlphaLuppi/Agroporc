/**
 * Dessin des particules de saison sur un canvas 2D (aucun état : tout vient de la particule).
 * Chaque genre a sa fonction ; `contour` (fond clair seulement) entoure la forme d'un fin trait
 * pour qu'une particule pâle reste visible sur un fond crème.
 */
import type { GenreParticule } from "./config";
import type { Particule } from "./particules";

export interface Peinture {
  couleur: string;
  contour: string | null;
  /** Fond sombre : la poussière dorée brille en mode additif. */
  fondSombre: boolean;
}

type Dessin = (ctx: CanvasRenderingContext2D, p: Particule, t: number, peinture: Peinture) => void;

/** Assombrit (k < 0) ou éclaircit (k > 0) une couleur « #rrggbb ». */
export function nuancer(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Flocon : petit = point rond et doux ; grand = étoile à six branches avec ses barbules. */
const flocon: Dessin = (ctx, p, _t, { couleur, contour }) => {
  const r = p.taille;
  ctx.translate(p.x, p.y);
  if (r < 3.2) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.globalAlpha = 0.55 + 0.4 * p.z;
    ctx.fillStyle = couleur;
    ctx.fill();
    if (contour) { ctx.lineWidth = 0.9; ctx.strokeStyle = contour; ctx.stroke(); }
    return;
  }
  ctx.rotate(p.angle);
  const l = r * 1.7;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3, ca = Math.cos(a), sa = Math.sin(a);
    ctx.moveTo(0, 0);
    ctx.lineTo(ca * l, sa * l);
    // Barbules à 60 % de la branche.
    const bx = ca * l * 0.6, by = sa * l * 0.6, b = l * 0.32;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.75) * b, by + Math.sin(a + 0.75) * b);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.75) * b, by + Math.sin(a - 0.75) * b);
  }
  ctx.lineCap = "round";
  ctx.globalAlpha = 0.6 + 0.4 * p.z;
  if (contour) { ctx.lineWidth = Math.max(1.2, r * 0.32) + 1.6; ctx.strokeStyle = contour; ctx.stroke(); }
  ctx.lineWidth = Math.max(1.2, r * 0.32);
  ctx.strokeStyle = couleur;
  ctx.stroke();
};

/** Pétale de cerisier : goutte encochée, qui se retourne en tombant (largeur ∝ cos). */
const petale: Dessin = (ctx, p, t, { couleur, contour }) => {
  const r = p.taille;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.scale(0.35 + 0.65 * Math.abs(Math.cos(p.phase + t * p.omega * 2.3)), 1);
  ctx.beginPath();
  ctx.moveTo(0, r);
  ctx.bezierCurveTo(r * 0.95, r * 0.45, r * 0.75, -r * 0.8, r * 0.18, -r);
  ctx.lineTo(0, -r * 0.72);
  ctx.lineTo(-r * 0.18, -r);
  ctx.bezierCurveTo(-r * 0.75, -r * 0.8, -r * 0.95, r * 0.45, 0, r);
  ctx.closePath();
  ctx.globalAlpha = 0.75 + 0.25 * p.z;
  ctx.fillStyle = couleur;
  ctx.fill();
  if (contour) { ctx.lineWidth = 0.8; ctx.strokeStyle = contour; ctx.stroke(); }
  // Cœur du pétale plus soutenu.
  ctx.beginPath();
  ctx.moveTo(0, r * 0.85);
  ctx.lineTo(0, -r * 0.2);
  ctx.lineWidth = Math.max(0.6, r * 0.09);
  ctx.strokeStyle = nuancer(couleur.startsWith("#") ? couleur : "#ff99cc", -0.18);
  ctx.globalAlpha *= 0.5;
  ctx.stroke();
};

/** Poussière dorée : point lumineux à halo qui scintille doucement. */
const poussiere: Dessin = (ctx, p, t, { couleur, contour, fondSombre }) => {
  const scintille = 0.55 + 0.45 * Math.sin(p.phase * 3 + t * (1.6 + p.omega * 2));
  if (fondSombre) {
    // Fond sombre : halo additif (elle « brille »).
    const r = p.taille * 3.2;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
    g.addColorStop(0, couleur);
    g.addColorStop(0.25, couleur);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.55 * scintille * (0.6 + 0.4 * p.z);
    ctx.fillStyle = g;
    ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    return;
  }
  // Fond clair : un halo ne se voit pas ; paillette pleine à fin contour, croix d'éclat qui scintille.
  const r = p.taille * 0.9;
  ctx.globalAlpha = (0.7 + 0.3 * scintille) * (0.65 + 0.35 * p.z);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = couleur;
  ctx.fill();
  if (contour) { ctx.lineWidth = 0.8; ctx.strokeStyle = contour; ctx.stroke(); }
  const l = r * (1.6 + 1.6 * scintille);
  ctx.beginPath();
  ctx.moveTo(p.x - l, p.y); ctx.lineTo(p.x + l, p.y);
  ctx.moveTo(p.x, p.y - l); ctx.lineTo(p.x, p.y + l);
  ctx.lineWidth = 1;
  ctx.strokeStyle = couleur;
  ctx.stroke();
};

/** Feuille : lobes, nervure centrale et queue ; elle tourbillonne et se retourne. */
const feuille: Dessin = (ctx, p, t, { couleur, contour }) => {
  const r = p.taille;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  ctx.scale(0.3 + 0.7 * Math.abs(Math.cos(p.phase + t * p.omega * 1.7)), 1);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  // Bord dentelé : trois lobes de chaque côté.
  ctx.quadraticCurveTo(r * 0.35, -r * 0.75, r * 0.3, -r * 0.45);
  ctx.quadraticCurveTo(r * 0.72, -r * 0.5, r * 0.55, -r * 0.08);
  ctx.quadraticCurveTo(r * 0.75, r * 0.15, r * 0.4, r * 0.35);
  ctx.quadraticCurveTo(r * 0.3, r * 0.65, 0, r * 0.7);
  ctx.quadraticCurveTo(-r * 0.3, r * 0.65, -r * 0.4, r * 0.35);
  ctx.quadraticCurveTo(-r * 0.75, r * 0.15, -r * 0.55, -r * 0.08);
  ctx.quadraticCurveTo(-r * 0.72, -r * 0.5, -r * 0.3, -r * 0.45);
  ctx.quadraticCurveTo(-r * 0.35, -r * 0.75, 0, -r);
  ctx.closePath();
  ctx.globalAlpha = 0.85 + 0.15 * p.z;
  ctx.fillStyle = couleur;
  ctx.fill();
  if (contour) { ctx.lineWidth = 0.8; ctx.strokeStyle = contour; ctx.stroke(); }
  // Nervure et queue.
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.85);
  ctx.lineTo(0, r * 1.05);
  ctx.moveTo(0, -r * 0.1);
  ctx.lineTo(r * 0.35, -r * 0.35);
  ctx.moveTo(0, -r * 0.1);
  ctx.lineTo(-r * 0.35, -r * 0.35);
  ctx.lineWidth = Math.max(0.7, r * 0.07);
  ctx.strokeStyle = nuancer(couleur, -0.35);
  ctx.stroke();
};

/** Chauve-souris : corps, oreilles, ailes festonnées qui battent (≈ 8 battements par seconde). */
const chauveSouris: Dessin = (ctx, p, t, { couleur, contour }) => {
  const r = p.taille;
  const battement = Math.sin(p.phase * 5 + t * (14 + p.omega * 4));
  ctx.translate(p.x, p.y + battement * r * 0.12);
  // Légère inclinaison dans le sens du vol.
  ctx.rotate(Math.sign(p.vx) * 0.08 + Math.cos(p.phase + t * p.omega) * 0.12);
  const haut = -battement * r * 0.75;
  ctx.beginPath();
  for (const s of [1, -1]) {
    ctx.moveTo(0, -r * 0.08);
    ctx.quadraticCurveTo(s * r * 0.5, haut * 0.6 - r * 0.3, s * r * 1.1, haut);
    // Bord de fuite festonné (trois arcs).
    ctx.quadraticCurveTo(s * r * 0.95, haut * 0.5 + r * 0.25, s * r * 0.72, haut * 0.35 + r * 0.12);
    ctx.quadraticCurveTo(s * r * 0.6, haut * 0.3 + r * 0.38, s * r * 0.4, haut * 0.2 + r * 0.18);
    ctx.quadraticCurveTo(s * r * 0.25, r * 0.4, 0, r * 0.2);
  }
  ctx.closePath();
  // Corps et oreilles.
  ctx.moveTo(r * 0.2, 0);
  ctx.ellipse(0, 0.05 * r, r * 0.2, r * 0.32, 0, 0, Math.PI * 2);
  ctx.moveTo(-r * 0.15, -r * 0.18);
  ctx.lineTo(-r * 0.12, -r * 0.42);
  ctx.lineTo(-r * 0.02, -r * 0.24);
  ctx.lineTo(r * 0.02, -r * 0.24);
  ctx.lineTo(r * 0.12, -r * 0.42);
  ctx.lineTo(r * 0.15, -r * 0.18);
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = couleur;
  ctx.fill();
  if (contour) { ctx.lineWidth = 1; ctx.strokeStyle = contour; ctx.stroke(); }
  // Petits yeux orangés.
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#ffb347";
  ctx.beginPath();
  ctx.arc(-r * 0.07, -r * 0.05, Math.max(0.7, r * 0.045), 0, Math.PI * 2);
  ctx.arc(r * 0.07, -r * 0.05, Math.max(0.7, r * 0.045), 0, Math.PI * 2);
  ctx.fill();
};

export const DESSINS: Record<GenreParticule, Dessin> = {
  flocon, petale, poussiere, feuille, "chauve-souris": chauveSouris,
};

/** Dessine une particule, contexte sauvegardé et restauré autour. */
export function dessinerParticule(ctx: CanvasRenderingContext2D, p: Particule, t: number, peinture: Peinture): void {
  ctx.save();
  DESSINS[p.genre](ctx, p, t, peinture);
  ctx.restore();
}
