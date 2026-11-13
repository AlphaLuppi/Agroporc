/**
 * Sons de La Baston du Midi (WebAudio) : chaque impact est joué en couches (attaque transitoire synthétisée, corps échantillonné selon la
 * matière, queue grave), avec variation de hauteur et de gain, intensité selon les dégâts, panoramique selon la position à l'écran et
 * une réverbération courte par stage. Fichiers de `public/baston/sons/` (Kenney, CC0), chargés au lancement du jeu ; repli synthétisé si
 * un fichier manque. Aucun son de Nintendo, rien de cartoon.
 */
import type { IdStage } from "./stages";

export const FICHIERS_SONS = {
  coupLourd: "/baston/sons/coup-lourd.mp3",
  coupMoyen: "/baston/sons/coup-moyen.mp3",
  coupLeger: "/baston/sons/coup-leger.mp3",
  metalLourd: "/baston/sons/metal-lourd.mp3",
  metalLeger: "/baston/sons/metal-leger.mp3",
  cocotte: "/baston/sons/cocotte.mp3",
  shieldCasse: "/baston/sons/shield-casse.mp3",
  ko: "/baston/sons/ko.mp3",
  atterrissage: "/baston/sons/atterrissage.mp3",
  bois: "/baston/sons/bois.mp3",
} as const;
export type NomSon = keyof typeof FICHIERS_SONS;

export type Matiere = "poing" | "lame" | "metal" | "feu" | "electrique" | "griffe";

export interface SonsBaston {
  /** reprend le contexte audio (premier geste) */
  reprendre(): void;
  impact(degats: number, matiere: Matiere, pan: number): void;
  shield(degats: number, casse: boolean, pan: number): void;
  ko(pan: number): void;
  pas(pan: number, fort?: boolean): void;
  saut(pan: number): void;
  dispose(): void;
}

const alea = (() => { let s = 12345; return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; }; })();

export function creerSons(stage: IdStage, volume = 0.8): SonsBaston {
  const Ctx = (globalThis as unknown as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!Ctx) return { reprendre() {}, impact() {}, shield() {}, ko() {}, pas() {}, saut() {}, dispose() {} };
  const ctx = new Ctx();
  const maitre = ctx.createGain();
  maitre.gain.value = volume;
  maitre.connect(ctx.destination);
  // réverbération courte, propre à chaque stage (toit ouvert, parking, rue)
  const reverb = ctx.createConvolver();
  const duree = stage === "parking" ? 0.9 : stage === "truck" ? 0.6 : 1.2;
  const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * duree), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (alea() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  }
  reverb.buffer = ir;
  const humide = ctx.createGain();
  humide.gain.value = 0.18;
  reverb.connect(humide).connect(maitre);
  const tampons = new Map<NomSon, AudioBuffer>();
  for (const [nom, url] of Object.entries(FICHIERS_SONS) as [NomSon, string][]) {
    fetch(url).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).then((t) => tampons.set(nom, t)).catch(() => undefined);
  }
  const sortie = (pan: number) => {
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(maitre);
    p.connect(reverb);
    return p;
  };
  const jouer = (nom: NomSon, gain: number, pitch: number, pan: number): boolean => {
    const t = tampons.get(nom);
    if (!t) return false;
    const s = ctx.createBufferSource();
    s.buffer = t;
    s.playbackRate.value = pitch * (0.94 + alea() * 0.12);
    const g = ctx.createGain();
    g.gain.value = gain * (0.85 + alea() * 0.3);
    s.connect(g).connect(sortie(pan));
    s.start();
    return true;
  };
  /** couche synthétisée : bruit filtré bref (attaque) ou sinus descendant (queue grave) */
  const bruit = (duree: number, freq: number, gain: number, pan: number, q = 1) => {
    const n = Math.floor(ctx.sampleRate * duree);
    const b = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (alea() * 2 - 1) * Math.pow(1 - i / n, 4);
    const s = ctx.createBufferSource();
    s.buffer = b;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.value = gain;
    s.connect(f).connect(g).connect(sortie(pan));
    s.start();
  };
  const grave = (f0: number, f1: number, duree: number, gain: number, pan: number) => {
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(f0, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + duree);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duree);
    o.connect(g).connect(sortie(pan));
    o.start();
    o.stop(ctx.currentTime + duree);
  };
  return {
    reprendre() { if (ctx.state === "suspended") void ctx.resume(); },
    impact(degats, matiere, pan) {
      const k = Math.min(1, degats / 25);
      bruit(0.05, matiere === "lame" ? 4200 : matiere === "electrique" ? 6000 : 2200, 0.35 + 0.4 * k, pan, 0.8);
      const corps: NomSon = matiere === "metal" ? (k > 0.5 ? "cocotte" : "metalLeger") : matiere === "lame" ? "metalLeger"
        : k > 0.6 ? "coupLourd" : k > 0.3 ? "coupMoyen" : "coupLeger";
      if (!jouer(corps, 0.6 + 0.6 * k, matiere === "griffe" ? 1.15 : 1, pan)) bruit(0.18, 600, 0.5 * (0.5 + k), pan, 0.6);
      if (matiere === "feu") bruit(0.35, 1500, 0.25 * (0.5 + k), pan, 0.3);
      if (matiere === "electrique") bruit(0.25, 7000, 0.18, pan, 6);
      if (k > 0.4) grave(110, 40, 0.25 + 0.3 * k, 0.4 * k, pan);
    },
    shield(degats, casse, pan) {
      if (casse) { if (!jouer("shieldCasse", 1, 1, pan)) bruit(0.5, 3000, 0.6, pan, 0.5); grave(220, 60, 0.6, 0.4, pan); return; }
      bruit(0.08, 1800, 0.2 + Math.min(0.4, degats / 40), pan, 2);
    },
    ko(pan) { if (!jouer("ko", 1, 0.8, pan)) bruit(0.6, 300, 0.7, pan, 0.4); grave(90, 30, 0.9, 0.7, pan); },
    pas(pan, fort) { if (!jouer("atterrissage", fort ? 0.6 : 0.3, 1, pan)) bruit(0.06, 900, 0.15, pan); },
    saut(pan) { bruit(0.08, 1200, 0.12, pan, 0.7); },
    dispose() { void ctx.close(); },
  };
}
