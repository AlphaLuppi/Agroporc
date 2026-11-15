/**
 * La Baston du Midi : la boucle du jeu local (le SEUL module qui assemble moteur, three, DOM, horloge et sons). Montée par
 * `import("@/lib/baston/jeu")` depuis la vue Palantir, jamais en import statique.
 *
 *   image (rAF) → entrées (clavier, manette) → accumulateur à 60 Hz (4 pas au plus par image) → `pasMonde` → animation, effets, sons,
 *   commentaires, bulles → caméra (ressort) → rendu interpolé entre les deux dernières frames logiques.
 *
 * Entraînement local : le joueur tient le port `portLocal`, les autres persos restent immobiles (aucune IA en v1) sauf entrées imposées
 * par le crochet de développement. Pause : Échap ou Start. Crochet hors production : `window.__baston`
 * (etat, monde, avancer, geler, entrees, teleporter).
 */
import type { EntreeFrame } from "./contrat";
import { BOUTON, entreeNulle } from "./contrat";
import { appuye } from "./entree";
import type { ConfigMatch } from "./config";
import { creerMonde, pasMonde, type EvenementMatch, type MondeBaston, type ResultatMatch, resultat } from "./match";
import { entreeDepuisSources, type ManetteBaston } from "./entrees";
import { reglagesParDefaut, type ReglagesBaston } from "./reglages";
import { creerAnimateur, type Pose } from "./anim";
import { cadrer, suivre, type Cadre } from "./camera";
import { effetsContinus, effetsDepuis, type Ancre } from "./effets-modele";
import { commentaire, type Moment } from "./commentaires";
import { creerRendu, couleurDe, type RenduBaston } from "./rendu";
import { creerSons, type Matiere, type SonsBaston } from "./sons";
import { type EtatPerso, persoDe } from "./perso";
import { PERSOS } from "./persos";
import { STAGES } from "./stages";
import type { IdPerso } from "./persos/types";
import { manetteDepuisGamepad, manetteStandard } from "../rocket/manette";
import { captureEnCours } from "../rocket/capture";
import type { SourceEnLigne } from "./reseau/jeu-en-ligne";

export const PAS_S = 1 / 60;
export const PAS_MAX_PAR_IMAGE = 4;

export interface JoueurHud {
  port: number; nom: string; perso: IdPerso; nomPerso: string; pourcent: number; stocks: number; couleur: string; equipe: number; elimine: boolean;
}
export interface BulleHud { id: number; x: number; y: number; texte: string; couleur: string }
export interface HudBaston {
  phase: MondeBaston["phase"];
  /** secondes du décompte restantes (0 en jeu) */
  decompte: number;
  /** secondes restantes, null sans limite */
  chrono: number | null;
  suddenDeath: boolean;
  joueurs: JoueurHud[];
  bulles: BulleHud[];
  commentaire: { nom: string; texte: string } | null;
  fin: ResultatMatch | null;
  pause: boolean;
}

export interface OptionsJeuBaston {
  config: ConfigMatch;
  graine: number;
  reglages?: ReglagesBaston;
  reduit?: boolean;
  portLocal?: number;
  hitboxes?: boolean;
  noms?: Record<number, string>;
  surPause?(pause: boolean): void;
  surFin?(r: ResultatMatch): void;
  /** partie en ligne : le monde vient de la source (prédiction), pas de pause du jeu (Échap ouvre le menu, la partie continue) */
  enLigne?: { source: SourceEnLigne };
}

export interface JeuBastonHandle {
  hud(): HudBaston;
  monde(): MondeBaston;
  pause(on: boolean): void;
  hitboxes(on: boolean): void;
  /** réglages modifiés en jeu (touches) */
  regler(r: ReglagesBaston): void;
  redimensionner(w: number, h: number): void;
  detruire(): void;
}

export interface CrochetBaston {
  etat(): { frame: number; phase: string; persos: { port: number; perso: string; action: string; x: number; y: number; pourcent: number; stocks: number }[] };
  monde(): MondeBaston;
  avancer(n: number): void;
  geler(on: boolean): void;
  entrees(port: number, e: EntreeFrame | null): void;
  teleporter(port: number, x: number, y: number): void;
  hud(): HudBaston;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;

/** Matière d'un coup pour le son. */
function matiere(perso: IdPerso | undefined, effet: string, coup: string): Matiere {
  if (effet === "feu" || effet === "tenebres") return "feu";
  if (effet === "electrique") return "electrique";
  if (effet === "coupe") return "lame";
  if (perso === "mijote" && (coup.startsWith("fsmash") || coup.startsWith("neutralB"))) return "metal";
  if (perso === "elsa") return "metal";
  if (perso === "tigre") return "griffe";
  return "poing";
}

export function creerJeuBaston(canvas: HTMLCanvasElement, opts: OptionsJeuBaston): JeuBastonHandle {
  let reglages = opts.reglages ?? reglagesParDefaut();
  const reduit = opts.reduit ?? (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const portLocal = opts.portLocal ?? opts.config.joueurs[0]?.port ?? 0;
  const enLigne = opts.enLigne ?? null;
  const m = enLigne ? enLigne.source.monde : creerMonde(opts.config, opts.graine);
  const rendu: RenduBaston = creerRendu(canvas, m, reduit);
  const sons: SonsBaston = creerSons(m.stage);
  const animateur = creerAnimateur();
  let prec = new Map<number, Pose>(), cour = new Map<number, Pose>();
  /** dernière position connue de chaque perso en jeu (le KO le déplace dans la frame : le souffle part d'où il est sorti) */
  const derniers = new Map<number, { x: number; y: number }>();
  const horsJeu = (e: EtatPerso) => e.action === "elimine" || e.action === "respawn";
  const poser = () => {
    prec = cour;
    cour = new Map(m.persos.map((e) => [e.port, animateur.poser(e)]));
    for (const e of m.persos) {
      if (horsJeu(e)) { rendu.effets.trainee(e.port, null, 0, false); continue; }
      derniers.set(e.port, { x: e.x, y: e.y });
      // traînée du membre ou de la lame qui frappe
      const f = cour.get(e.port)?.frappe;
      rendu.effets.trainee(e.port, f ? { a: { x: e.x + f.a.x * e.dir, y: e.y + f.a.y }, b: { x: e.x + f.b.x * e.dir, y: e.y + f.b.y } } : null, couleurDe(m, e), !!f?.arme);
    }
  };
  poser(); prec = cour;

  const touches = new Set<string>();
  const imposees = new Map<number, EntreeFrame>();
  let entreePrec = entreeNulle();
  let enPause = false, gele = false, hitboxes = !!opts.hitboxes, finSignalee = false;
  let bulles: (BulleHud & { vie: number; port: number })[] = [];
  let idBulle = 1;
  let com: { nom: string; texte: string; vie: number } | null = null;
  const vCam: Cadre = { x: 0, y: 0, distance: 0 };
  let w = canvas.clientWidth || 1280, h = canvas.clientHeight || 720;
  let cadre = cadrer(m.persos.map((e) => ({ x: e.x, y: e.y })), STAGES[m.stage], w / h);
  rendu.redimensionner(w, h);

  const lireManette = (): ManetteBaston | null => {
    const nav = globalThis.navigator as Navigator | undefined;
    if (!nav?.getGamepads) return null;
    const g = manetteStandard([...nav.getGamepads()].map((x) => manetteDepuisGamepad(x)));
    return g ? { axes: g.axes, boutons: g.boutons } : null;
  };
  const centre = (port: number) => {
    const e = m.persos.find((p) => p.port === port);
    if (!e) return null;
    const o = horsJeu(e) ? derniers.get(port) ?? e : e;
    return { x: o.x, y: o.y + persoDe(e).attributs.hauteurEcb * 0.6 };
  };
  const ctxEffets = {
    ou(port: number, ancre?: Ancre) {
      const e = m.persos.find((p) => p.port === port);
      if (!e) return null;
      const o = horsJeu(e) ? derniers.get(port) ?? e : e;
      if (ancre === "pieds") return { x: o.x, y: o.y };
      const main = ancre === "mains" ? cour.get(port)?.j.mainD : undefined;
      return main ? { x: o.x + main.x * e.dir, y: o.y + main.y } : centre(port);
    },
    couleur: (port: number) => { const e = m.persos.find((p) => p.port === port); return e ? couleurDe(m, e) : 0x9be9ff; },
    dir: (port: number): 1 | -1 => m.persos.find((p) => p.port === port)?.dir ?? 1,
  };
  /** Angle (degrés) du bord par où le perso est sorti vers le milieu du stage. */
  const sortieDe = (port: number) => { const o = derniers.get(port); return o ? (Math.atan2(40 - o.y, -o.x) * 180) / Math.PI : 90; };
  const panDe = (port: number) => {
    const c = centre(port);
    return c ? Math.max(-1, Math.min(1, (c.x - cadre.x) / 150)) : 0;
  };
  const dire = (moment: Moment) => { const c = commentaire(moment, m.frame); com = { ...c, vie: 240 }; };

  const traiter = (ev: EvenementMatch[]) => {
    const persoDePort = (p: number) => m.persos.find((e) => e.port === p)?.perso;
    const effets = effetsDepuis(ev, { reduit }, { perso: persoDePort, sortie: sortieDe });
    rendu.effets.ajouter(effets, ctxEffets);
    rendu.effets.ajouter(effetsContinus(m.persos, m.frame, { reduit }), ctxEffets);
    for (const f of effets) if (f.type === "bulle" && f.texte && f.port !== undefined) {
      const e = m.persos.find((p) => p.port === f.port);
      bulles.push({ id: idBulle++, x: 0, y: 0, texte: f.texte, couleur: e ? hex(couleurDe(m, e)) : "#9be9ff", vie: f.duree, port: f.port });
    }
    for (const x of ev) {
      if (x.t === "touche") {
        sons.impact(x.degats, matiere(persoDePort(x.att), x.effet, x.coup), panDe(x.vic));
        if (x.tipper) dire("tipper");
      } else if (x.t === "shield") { sons.shield(x.degats, x.casse, panDe(x.vic)); if (x.casse) dire("shieldCasse"); }
      else if (x.t === "ko") { sons.ko(panDe(x.port)); dire("ko"); }
      else if (x.t === "atterrissage" || x.t === "wavedash") sons.pas(panDe(x.port), x.t === "wavedash");
      else if (x.t === "saut" || x.t === "doubleSaut") sons.saut(panDe(x.port));
      else if (x.t === "suddenDeath") dire("suddenDeath");
      else if (x.t === "go") dire("debut");
      else if (x.t === "fin") { dire("fin"); if (!finSignalee) { finSignalee = true; opts.surFin?.(resultat(m)); } }
    }
    // Macron Punch raté : le coup finit sans avoir touché personne
    for (const e of m.persos) if (e.perso === "macron" && e.action === "coup" && e.coup.startsWith("neutralB") && e.fa === 99 && e.touches === "") dire("macronPunchRate");
  };

  const pas = () => {
    const man = lireManette();
    // pendant la capture d'une touche (éditeur des liaisons), le jeu est sourd
    const locale = captureEnCours() ? entreeNulle() : entreeDepuisSources({ touches }, man, reglages.liaisons);
    // pause : Échap ou Start (front)
    if (appuye(locale, entreePrec, BOUTON.START)) { entreePrec = locale; definirPause(!enPause); return; }
    entreePrec = locale;
    const entrees = m.persos.map((e) => imposees.get(e.port) ?? (e.port === portLocal ? { ...locale, b: locale.b & ~BOUTON.START } : entreeNulle()));
    const ev = pasMonde(m, entrees);
    poser();
    traiter(ev);
    rendu.effets.avancer();
    for (const b of bulles) b.vie--;
    bulles = bulles.filter((b) => b.vie > 0);
    if (com && --com.vie <= 0) com = null;
  };

  const definirPause = (on: boolean) => {
    if (enPause === on) return;
    enPause = on;
    acc = 0;
    opts.surPause?.(on);
  };

  let acc = 0, dernier = performance.now(), raf = 0, vivant = true;
  const image = (t: number) => {
    if (!vivant) return;
    raf = requestAnimationFrame(image);
    const dt = Math.min(0.1, Math.max(0, (t - dernier) / 1000));
    dernier = t;
    if (enLigne) {
      // en ligne : la source avance le monde prédit jusqu'à la frame affichée ; le menu ne gèle rien
      // crochet des essais : `__baston.entrees(monPort, e)` remplace l'entrée lue (elle part au serveur comme une vraie)
      const locale = imposees.get(portLocal) ?? (captureEnCours() ? entreeNulle() : entreeDepuisSources({ touches }, lireManette(), reglages.liaisons));
      if (appuye(locale, entreePrec, BOUTON.START)) definirPause(!enPause);
      entreePrec = locale;
      const frameAvant = m.frame;
      const ev = enLigne.source.image(t, enPause ? entreeNulle() : { ...locale, b: locale.b & ~BOUTON.START });
      if (m.frame !== frameAvant) {
        poser();
        traiter(ev);
        for (let k = 0; k < Math.min(4, m.frame - frameAvant); k++) rendu.effets.avancer();
        for (const b of bulles) b.vie -= m.frame - frameAvant;
        bulles = bulles.filter((b) => b.vie > 0);
        if (com) { com.vie -= m.frame - frameAvant; if (com.vie <= 0) com = null; }
      }
      acc = PAS_S;
    } else if (!enPause && !gele) {
      acc += dt;
      let n = 0;
      while (acc >= PAS_S && n < PAS_MAX_PAR_IMAGE) { pas(); acc -= PAS_S; n++; }
      if (n === PAS_MAX_PAR_IMAGE) acc = 0;
    } else if (enPause) {
      // la pause se quitte aussi à Start / Échap
      const locale = entreeDepuisSources({ touches }, lireManette(), reglages.liaisons);
      if (appuye(locale, entreePrec, BOUTON.START)) definirPause(false);
      entreePrec = locale;
    }
    const vivants = m.persos.filter((e) => e.action !== "elimine" && !(e.action === "respawn" && e.fa < 60));
    const pts = vivants.flatMap((e) => [{ x: e.x, y: e.y }, { x: e.x, y: e.y + persoDe(e).attributs.hauteurEcb }]);
    cadre = suivre(cadre, cadrer(pts, STAGES[m.stage], w / Math.max(1, h)), vCam, dt);
    rendu.rendre(m, prec, cour, Math.min(1, acc / PAS_S), cadre, hitboxes);
  };
  raf = requestAnimationFrame(image);

  const clavier = (on: boolean) => (ev: KeyboardEvent) => {
    const cible = ev.target as HTMLElement | null;
    if (cible && (cible.tagName === "INPUT" || cible.tagName === "TEXTAREA" || cible.isContentEditable)) return;
    if (on) touches.add(ev.code); else touches.delete(ev.code);
    sons.reprendre();
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(ev.code) || ev.altKey) ev.preventDefault();
  };
  const bas = clavier(true), haut = clavier(false);
  const souris = (on: boolean) => (ev: MouseEvent) => { if (on) touches.add(`Souris${ev.button}`); else touches.delete(`Souris${ev.button}`); };
  const sBas = souris(true), sHaut = souris(false);
  const flou = () => { touches.clear(); definirPause(true); };
  window.addEventListener("keydown", bas);
  window.addEventListener("keyup", haut);
  canvas.addEventListener("mousedown", sBas);
  window.addEventListener("mouseup", sHaut);
  window.addEventListener("blur", flou);

  const hud = (): HudBaston => ({
    phase: m.phase,
    decompte: m.phase === "decompte" ? Math.ceil(m.decompte / 60) : 0,
    chrono: m.chrono < 0 ? null : Math.ceil(m.chrono / 60),
    suddenDeath: m.suddenDeath,
    joueurs: m.persos.map((e) => ({
      port: e.port, nom: opts.noms?.[e.port] ?? `J${e.port + 1}`, perso: e.perso, nomPerso: PERSOS[e.perso].nom, pourcent: Math.floor(e.pourcent),
      stocks: e.stocks, couleur: hex(couleurDe(m, e)), equipe: e.equipe, elimine: e.stocks <= 0,
    })),
    bulles: bulles.map((b) => {
      const c = centre(b.port);
      const p = c ? rendu.versEcran({ x: c.x, y: c.y + 14 }) : { x: 0, y: 0 };
      return { id: b.id, x: p.x, y: p.y, texte: b.texte, couleur: b.couleur };
    }),
    commentaire: com ? { nom: com.nom, texte: com.texte } : null,
    fin: m.phase === "fin" ? resultat(m) : null,
    pause: enPause,
  });

  let nettoyerCrochet = () => undefined as void;
  if (process.env.NODE_ENV !== "production") {
    const crochet: CrochetBaston = {
      etat: () => ({ frame: m.frame, phase: m.phase, persos: m.persos.map((e) => ({ port: e.port, perso: e.perso, action: e.action, x: e.x, y: e.y, pourcent: e.pourcent, stocks: e.stocks })) }),
      monde: () => m,
      avancer: (n) => { if (!enLigne) for (let i = 0; i < n; i++) pas(); },
      geler: (on) => { gele = on; },
      entrees: (port, e) => { if (e) imposees.set(port, e); else imposees.delete(port); },
      teleporter: (port, x, y) => { const e = m.persos.find((p) => p.port === port); if (e) { e.x = x; e.y = y; e.vx = e.vy = e.kbx = e.kby = 0; } },
      hud,
    };
    (window as unknown as { __baston?: CrochetBaston }).__baston = crochet;
    nettoyerCrochet = () => { delete (window as unknown as { __baston?: CrochetBaston }).__baston; };
  }

  return {
    hud,
    monde: () => m,
    pause: definirPause,
    hitboxes(on) { hitboxes = on; },
    regler(r) { reglages = r; },
    redimensionner(nw, nh) { w = nw; h = nh; rendu.redimensionner(nw, nh); },
    detruire() {
      vivant = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", bas);
      window.removeEventListener("keyup", haut);
      canvas.removeEventListener("mousedown", sBas);
      window.removeEventListener("mouseup", sHaut);
      window.removeEventListener("blur", flou);
      nettoyerCrochet();
      sons.dispose();
      rendu.dispose();
    },
  };
}
