"use client";

import { useEffect, useRef, useState } from "react";
import { SAISONS, type IdSaison } from "@/lib/saisons/config";
import { ecouterSaison, lireSaison, mouvementReduit } from "@/lib/saisons/dom";
import { fondClair, peindre } from "@/lib/saisons/couleurs";
import { dessinerParticule } from "@/lib/saisons/dessins";
import {
  avancer, creerEssaim, estMobile, majVent, nombreParticules, redimensionner, type Entrees, type Essaim,
} from "@/lib/saisons/particules";
import styles from "./ParticulesSaison.module.css";

/** Pas de temps maximal d'une image (s) : une image très en retard ne téléporte pas les particules. */
const DT_MAX = 0.05;

/**
 * Particules de la saison (neige, pétales, poussière dorée, feuilles, chauves-souris) sur tout
 * l'écran : un canvas fixe, décoratif, qui ne capte aucun clic, au-dessus du contenu et sous la
 * navigation. Rien hors saison ni avec prefers-reduced-motion ; animation en pause quand l'onglet
 * est caché. Moteur pur dans lib/saisons/particules.ts, dessins dans lib/saisons/dessins.ts.
 */
export function ParticulesSaison() {
  const [saison, setSaison] = useState<IdSaison | null>(null);
  const [reduit, setReduit] = useState(true);

  useEffect(() => {
    const maj = () => setSaison(lireSaison());
    maj();
    const arreter = ecouterSaison(maj);
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const majMouvement = () => setReduit(mouvementReduit());
    majMouvement();
    mq.addEventListener("change", majMouvement);
    return () => { arreter(); mq.removeEventListener("change", majMouvement); };
  }, []);

  if (!saison || reduit) return null;
  // Une saison = un essaim neuf (key) : rien ne survit d'une saison à l'autre.
  return <EssaimSaison key={saison} saison={saison} />;
}

function EssaimSaison({ saison }: { saison: IdSaison }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const cfg = SAISONS[saison].particules;
    const alea = Math.random;
    const tactile = window.matchMedia("(pointer: coarse)").matches;
    let largeur = window.innerWidth, hauteur = window.innerHeight;
    let dpr = 1;
    let essaim: Essaim;

    /** Taille du canvas (px physiques, plafonnés à 2× ; 1,5× sur mobile) et nombre de particules. */
    const dimensionner = () => {
      largeur = window.innerWidth;
      hauteur = window.innerHeight;
      const mobile = estMobile(largeur, tactile);
      dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
      canvas.width = Math.round(largeur * dpr);
      canvas.height = Math.round(hauteur * dpr);
      const n = nombreParticules(largeur, hauteur, cfg, mobile);
      if (essaim) redimensionner(essaim, cfg, largeur, hauteur, n, alea);
      else essaim = creerEssaim(cfg, largeur, hauteur, n, alea);
    };
    dimensionner();

    // Couleurs selon le fond du thème (--bg, et non le fond calculé du body, qui est en transition).
    let clair = false;
    const majFond = () => {
      clair = fondClair(getComputedStyle(document.documentElement).getPropertyValue("--bg"));
    };
    majFond();
    const arreterTheme = ecouterSaison(majFond);

    // Entrées : vent de la souris, position du curseur, défilement.
    const entrees: Entrees = { vent: 0, curseur: null, defilement: 0 };
    let dxPointeur = 0, dernierX: number | null = null;
    let dernierScroll = window.scrollY;
    const surMouvement = (e: PointerEvent) => {
      if (dernierX !== null) dxPointeur += e.clientX - dernierX;
      dernierX = e.clientX;
      entrees.curseur = { x: e.clientX, y: e.clientY };
    };
    const surSortie = (e: PointerEvent) => {
      // Un doigt levé, ou la souris qui quitte la fenêtre : plus de curseur.
      if (e.pointerType !== "mouse" || !e.relatedTarget) { entrees.curseur = null; dernierX = null; }
    };
    window.addEventListener("pointermove", surMouvement, { passive: true });
    window.addEventListener("pointerup", surSortie, { passive: true });
    window.addEventListener("pointercancel", surSortie, { passive: true });
    document.addEventListener("pointerout", surSortie, { passive: true });

    let raf = 0, dernier = 0;
    const image = (now: number) => {
      raf = requestAnimationFrame(image);
      const dt = dernier ? Math.min(DT_MAX, (now - dernier) / 1000) : 0;
      dernier = now;
      const scroll = window.scrollY;
      entrees.defilement = scroll - dernierScroll;
      dernierScroll = scroll;
      entrees.vent = majVent(entrees.vent, dxPointeur, dt);
      dxPointeur = 0;
      avancer(essaim, dt, entrees, alea);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, largeur, hauteur);
      for (const p of essaim.particules) {
        const m = cfg.melange[p.melange];
        dessinerParticule(ctx, p, essaim.t, { ...peindre(m, p.teinte, clair), fondSombre: !clair });
      }
    };
    const demarrer = () => {
      if (raf || document.hidden) return;
      dernier = 0;
      dernierScroll = window.scrollY;
      raf = requestAnimationFrame(image);
    };
    const arreter = () => { cancelAnimationFrame(raf); raf = 0; };
    // Onglet caché : la boucle s'arrête (aucun calcul), elle reprend où elle en était.
    const surVisibilite = () => (document.hidden ? arreter() : demarrer());
    document.addEventListener("visibilitychange", surVisibilite);
    let minuteurTaille: ReturnType<typeof setTimeout> | undefined;
    const surTaille = () => { clearTimeout(minuteurTaille); minuteurTaille = setTimeout(dimensionner, 120); };
    window.addEventListener("resize", surTaille);
    demarrer();

    // Crochet de développement : état de l'essaim (tests, captures, vidéo de démonstration).
    if (process.env.NODE_ENV !== "production") {
      window.__saisons = { essaim: () => essaim, entrees: () => entrees, actif: () => raf !== 0 };
    }

    return () => {
      arreter();
      arreterTheme();
      clearTimeout(minuteurTaille);
      document.removeEventListener("visibilitychange", surVisibilite);
      window.removeEventListener("resize", surTaille);
      window.removeEventListener("pointermove", surMouvement);
      window.removeEventListener("pointerup", surSortie);
      window.removeEventListener("pointercancel", surSortie);
      document.removeEventListener("pointerout", surSortie);
      if (process.env.NODE_ENV !== "production") delete window.__saisons;
    };
  }, [saison]);

  return <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" data-saison-particules={saison} />;
}

declare global {
  interface Window {
    __saisons?: { essaim(): Essaim; entrees(): Entrees; actif(): boolean };
  }
}
