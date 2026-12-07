"use client";

import { useEffect, useRef, useState } from "react";
import { CONFIG, palettePourFond } from "@/lib/saison-config";
import {
  avancer,
  creerParticule,
  nombreParticules,
  type ContexteAvance,
  type Particule,
} from "@/lib/saison-particules";
import { SAISONS, saisonDemandee, saisonPourDate, type SaisonId } from "@/lib/saisons";
import styles from "./SaisonAmbiance.module.css";

/** Facteurs du vent de la souris et de la poussée du défilement (avec leur amortissement par image). */
const VENT_FACTEUR = 9;
const VENT_AMORTI = 0.9;
const VENT_MAX = 420;
const DEFIL_FACTEUR = 6;
const DEFIL_AMORTI = 0.86;
const DEFIL_MAX = 260;
/** Vitesse de battement d'ailes (chauves-souris) et de scintillement (poussière), en rad/s. */
const BATTEMENT = 9;
const SCINTILLEMENT = 5;

/** Mouvement réduit demandé par le visiteur : pas de particules (les accessoires restent, immobiles). */
function mouvementReduit() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Le fond du thème courant est-il clair ? (luminance de la couleur de fond du body). */
function fondEstClair(): boolean {
  if (typeof getComputedStyle !== "function") return false;
  const c = getComputedStyle(document.body).backgroundColor;
  const m = c.match(/\d+(\.\d+)?/g);
  if (!m || m.length < 3) return false;
  const [r, g, b] = m.map(Number);
  // Luminance perçue (0–255) ; > 150 ≈ fond clair (le thème terrasse).
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/** Saison forcée par l'URL : ?saison=<id> force, ?saison=aucune coupe, sinon null. */
function saisonUrl(): SaisonId | "aucune" | null {
  if (typeof location === "undefined") return null;
  return saisonDemandee(new URLSearchParams(location.search).get("saison"));
}

/**
 * Ambiance de saison, superposée à TOUS les thèmes et indépendante du thème choisi. Elle :
 *  - choisit la saison à chaque chargement d'après la date (lib/saisons.ts), qu'un ?saison=
 *    d'URL ou le sélecteur de dev peut forcer ;
 *  - pose `data-saison` sur <html> (lu par le CSS du logo et par le tigre pour son accessoire) ;
 *  - dessine les particules dans un canvas plein écran (neige, pétales, poussière, feuilles,
 *    chauves-souris), qui dérivent avec le vent de la souris, s'écartent du curseur et réagissent
 *    au défilement, aux couleurs adaptées au thème.
 *
 * Contraintes : rien avec prefers-reduced-motion (accessoires laissés en place par le CSS), pause
 * quand l'onglet est caché, nombre de particules borné selon la taille de l'écran (moins sur mobile).
 */
export function SaisonAmbiance() {
  // Override local : null = suivre le calendrier ; "aucune" = couper ; sinon saison forcée.
  // Départ à null pour que le rendu serveur et le premier rendu client coïncident (location n'existe
  // pas au SSR) ; le paramètre d'URL est appliqué juste après le montage, sans erreur d'hydratation.
  const [override, setOverride] = useState<SaisonId | "aucune" | null>(null);
  const dateRef = useRef<Date | null>(null);
  dateRef.current ??= new Date();
  const saisonCalendrier = saisonPourDate(dateRef.current);
  const saison: SaisonId | null =
    override === null ? saisonCalendrier : override === "aucune" ? null : override;

  const [reduit, setReduit] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Paramètre d'URL (?saison=) appliqué après le montage (évite la divergence SSR/client).
  useEffect(() => {
    const u = saisonUrl();
    if (u !== null) setOverride(u);
  }, []);

  // prefers-reduced-motion, suivi en direct.
  useEffect(() => {
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const maj = () => setReduit(mq.matches);
    maj();
    mq.addEventListener("change", maj);
    return () => mq.removeEventListener("change", maj);
  }, []);

  // Crochet de développement : forcer une saison (sélecteur, captures de la démo).
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    window.__saison = { set: (id) => setOverride(id), liste: () => [...SAISONS] };
    return () => { delete window.__saison; };
  }, []);

  // Pose `data-saison` sur <html> et prévient le reste de l'appli (tigre : accessoire de tête).
  useEffect(() => {
    const el = document.documentElement;
    if (saison) el.dataset.saison = saison;
    else delete el.dataset.saison;
    window.dispatchEvent(new CustomEvent("pdj:saison", { detail: saison }));
    return () => { delete el.dataset.saison; };
  }, [saison]);

  // ── Boucle de particules ─────────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !saison || reduit) return;
    const config = CONFIG[saison];
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0;
    let particules: Particule[] = [];
    let teintes = palettePourFond(config, fondEstClair());
    let fondClair = fondEstClair();
    let ventX = 0, ventCible = 0, defil = 0;
    const souris = { x: 0, y: 0, actif: false };
    let temps = 0;
    const alea = Math.random;

    const dimensionner = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const mobile = w < 640;
      const n = nombreParticules(w, h, config.particules.densite, mobile);
      // Ajuste le tableau sans tout recréer (garde les particules existantes au redimensionnement).
      while (particules.length < n) particules.push(creerParticule(w, h, config.particules, teintes, alea, true));
      if (particules.length > n) particules.length = n;
    };

    const recolorer = () => {
      fondClair = fondEstClair();
      teintes = palettePourFond(config, fondClair);
      for (const p of particules) p.teinte = teintes[Math.floor(alea() * teintes.length)] ?? teintes[0];
    };

    dimensionner();

    // ── Rendu d'une particule selon son genre ──
    const dessiner = (p: Particule) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      switch (p.genre) {
        case "neige": {
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fillStyle = p.teinte;
          ctx.globalAlpha = 0.85;
          ctx.fill();
          if (fondClair && config.palette.contourClair) {
            ctx.lineWidth = 1;
            ctx.strokeStyle = config.palette.contourClair;
            ctx.stroke();
          }
          break;
        }
        case "poussiere": {
          // Scintillement : l'opacité bat lentement, avec un léger halo.
          const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(temps * SCINTILLEMENT + p.phase));
          ctx.globalAlpha = a;
          ctx.fillStyle = p.teinte;
          ctx.shadowColor = p.teinte;
          ctx.shadowBlur = p.r * 3;
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "petales": {
          ctx.rotate(p.rot);
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = p.teinte;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r, p.r * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "feuilles": {
          ctx.rotate(p.rot);
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = p.teinte;
          // Feuille : deux arcs symétriques (pointe en haut et en bas).
          ctx.beginPath();
          ctx.moveTo(0, -p.r);
          ctx.quadraticCurveTo(p.r, 0, 0, p.r);
          ctx.quadraticCurveTo(-p.r, 0, 0, -p.r);
          ctx.fill();
          // Nervure centrale, un ton sombre.
          ctx.globalAlpha = 0.35;
          ctx.strokeStyle = "rgba(60, 30, 10, 0.9)";
          ctx.lineWidth = Math.max(0.8, p.r * 0.1);
          ctx.beginPath();
          ctx.moveTo(0, -p.r);
          ctx.lineTo(0, p.r);
          ctx.stroke();
          break;
        }
        case "chauves-souris": {
          // Battement d'ailes : l'angle des ailes oscille autour du corps.
          const flap = Math.sin(temps * BATTEMENT + p.phase);
          const s = p.r;
          ctx.fillStyle = p.teinte;
          ctx.globalAlpha = 0.9;
          ctx.beginPath();
          // Corps + ailes festonnées, de gauche à droite ; la pointe des ailes monte/descend (flap).
          const yAile = -0.15 * s + flap * 0.5 * s;
          ctx.moveTo(0, -0.15 * s);
          ctx.quadraticCurveTo(-0.5 * s, -0.3 * s + flap * 0.3 * s, -1 * s, yAile);
          ctx.quadraticCurveTo(-0.7 * s, 0.1 * s, -0.55 * s, 0.35 * s);
          ctx.quadraticCurveTo(-0.45 * s, 0.1 * s, -0.18 * s, 0.25 * s);
          ctx.quadraticCurveTo(0, 0.5 * s, 0.18 * s, 0.25 * s);
          ctx.quadraticCurveTo(0.45 * s, 0.1 * s, 0.55 * s, 0.35 * s);
          ctx.quadraticCurveTo(0.7 * s, 0.1 * s, 1 * s, yAile);
          ctx.quadraticCurveTo(0.5 * s, -0.3 * s + flap * 0.3 * s, 0, -0.15 * s);
          ctx.fill();
          // Deux oreilles pointues.
          ctx.beginPath();
          ctx.moveTo(-0.14 * s, -0.2 * s);
          ctx.lineTo(-0.2 * s, -0.55 * s);
          ctx.lineTo(-0.04 * s, -0.28 * s);
          ctx.moveTo(0.14 * s, -0.2 * s);
          ctx.lineTo(0.2 * s, -0.55 * s);
          ctx.lineTo(0.04 * s, -0.28 * s);
          ctx.fill();
          break;
        }
      }
      ctx.restore();
    };

    // ── Entrées : vent de la souris, position du curseur, défilement ──
    let dernierX: number | null = null;
    const surMove = (e: PointerEvent) => {
      if (dernierX != null) ventCible += (e.clientX - dernierX) * VENT_FACTEUR * 0.05;
      ventCible = Math.max(-VENT_MAX, Math.min(VENT_MAX, ventCible));
      dernierX = e.clientX;
      souris.x = e.clientX;
      souris.y = e.clientY;
      souris.actif = true;
    };
    const surLeave = () => { souris.actif = false; dernierX = null; };
    let scrollY = window.scrollY;
    const surScroll = () => {
      const d = window.scrollY - scrollY;
      scrollY = window.scrollY;
      defil = Math.max(-DEFIL_MAX, Math.min(DEFIL_MAX, defil - d * DEFIL_FACTEUR));
    };
    window.addEventListener("pointermove", surMove, { passive: true });
    window.addEventListener("pointerleave", surLeave);
    window.addEventListener("scroll", surScroll, { passive: true });
    window.addEventListener("resize", dimensionner);

    // Recolorer quand le thème change (fond clair/sombre).
    const obs = new MutationObserver(recolorer);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // ── Boucle ──
    let raf = 0;
    let dernier = performance.now();
    const contexte: ContexteAvance = { w, h, ventX: 0, souris, defilement: 0, alea };
    const image = (now: number) => {
      const dt = Math.min(0.05, (now - dernier) / 1000);
      dernier = now;
      temps += dt;
      // Vent et défilement convergent vers 0 (amortissement) après chaque impulsion.
      ventX += (ventCible - ventX) * Math.min(1, dt * 12);
      ventCible *= VENT_AMORTI;
      defil *= DEFIL_AMORTI;
      contexte.w = w; contexte.h = h; contexte.ventX = ventX; contexte.defilement = defil;
      ctx.clearRect(0, 0, w, h);
      for (const p of particules) {
        avancer(p, dt, contexte);
        dessiner(p);
      }
      raf = requestAnimationFrame(image);
    };
    const demarrer = () => { if (!raf) { dernier = performance.now(); raf = requestAnimationFrame(image); } };
    const arreter = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    // Pause quand l'onglet est caché.
    const surVisibilite = () => { if (document.hidden) arreter(); else demarrer(); };
    document.addEventListener("visibilitychange", surVisibilite);
    if (!document.hidden) demarrer();

    return () => {
      arreter();
      obs.disconnect();
      document.removeEventListener("visibilitychange", surVisibilite);
      window.removeEventListener("pointermove", surMove);
      window.removeEventListener("pointerleave", surLeave);
      window.removeEventListener("scroll", surScroll);
      window.removeEventListener("resize", dimensionner);
      ctx.clearRect(0, 0, w, h);
    };
  }, [saison, reduit]);

  const dev = process.env.NODE_ENV !== "production";
  return (
    <>
      {saison && !reduit && <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />}
      {dev && (
        <div className={styles.selecteur} role="group" aria-label="Saison (développement)">
          <p className={styles.titre}>Saison (dev)</p>
          <SelBouton actif={override === null} onClick={() => setOverride(null)}>
            Calendrier{saisonCalendrier ? ` · ${CONFIG[saisonCalendrier].libelle}` : " · aucune"}
          </SelBouton>
          <SelBouton actif={override === "aucune"} onClick={() => setOverride("aucune")}>
            Aucune
          </SelBouton>
          {SAISONS.map((id) => (
            <SelBouton key={id} actif={override === id} onClick={() => setOverride(id)}>
              {CONFIG[id].symbole} {CONFIG[id].libelle}
            </SelBouton>
          ))}
        </div>
      )}
    </>
  );
}

function SelBouton({ actif, onClick, children }: { actif: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={actif ? styles.actif : ""} aria-pressed={actif} onClick={onClick}>
      {children}
    </button>
  );
}

declare global {
  interface Window {
    /** Crochet de développement : forcer une saison (null = calendrier, "aucune" = coupée). */
    __saison?: {
      set(id: SaisonId | "aucune" | null): void;
      liste(): SaisonId[];
    };
  }
}
