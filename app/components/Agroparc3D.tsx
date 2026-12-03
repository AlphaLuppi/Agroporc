"use client";

import type { Difficulte } from "@/lib/fps/zombies-vagues";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Chakra_Petch, IBM_Plex_Mono } from "next/font/google";
import type { Carte, PdjEntry, Plat } from "@/lib/db";
import type { DecorOsm, Poi, SceneData } from "@/lib/agroparc3d/types";
import type { SceneHandle } from "@/lib/agroparc3d/scene";
import type { ApercuDirect, Bandeau, JoueurAerien } from "@/lib/fps/apercu-source";
import type { JeuHandle, HudEtat } from "@/lib/fps/jeu";
import type { HudLive } from "@/lib/fps/jeu-types";
import { MODES_SALLE, PARTIE_AUTO, PARTIE_NOUVELLE, type ArmeFeuId, type ArmeMeleeId, type ArmePrincipaleId, type ArmeSecondaireId, type ModeSalle, type Slot, type Vec3 } from "@/lib/fps/protocole";
import { donneesZombies } from "@/lib/fps/zombies-carte";
import { donneesBr } from "@/lib/fps/br-carte";
import { ecrireEquipement, estPrincipale, estSecondaire, lireEquipement } from "@/lib/fps/equipement";
import { creerRadarFrame } from "@/lib/fps/radar";
import { nomPersonnage } from "@/lib/characters";
import { lireCachettes, type Cachette, type FichierCachettes } from "@/lib/agroparc3d/cachettes";
import { lireDecor } from "@/lib/agroparc3d/decor-osm";
import { etatRestaurant } from "@/lib/agroparc3d/panneau";
import { couleurNote, remplissage } from "@/lib/agroparc3d/jauge";
import { MODE_LABEL, noteMode, trierCarte, type Mode } from "@/lib/carte-tri";
import { useModeSite } from "@/app/menus/useModeSite";
import { variantesPlat, type VariantePlat } from "@/lib/plat-options";
import { restoParNom } from "@/lib/restaurants";
import { CLE_CLASSEMENT, messageEnregistre } from "@/lib/tigre-scores";
import RestoBadge from "./RestoBadge";
import Arene from "./arene/Arene";
import BadgeApercu from "./arene/BadgeApercu";
import ChoixMode from "./arene/ChoixMode";
import { PARTIE_HALL, flecheReserveeAuChamp, listesDepuisSalons, reglagesDeMaPartie } from "./arene/lobby-modele";
import type { ReglagesArene } from "@/lib/fps/reglages-arene";
import { gardeSortieBr } from "@/lib/fps/garde-sortie-br";
import { armerEntreeAuto, confirmerEntreeAuto, entreeApresContexte, type EntreeAuto } from "@/lib/fps/entree-auto";
import HudArene from "./arene/HudArene";
import LobbyZombies from "./arene/LobbyZombies";
import LobbyBR from "./arene/LobbyBR";
import { useArene } from "./arene/useArene";
import type { EquipementChoisi } from "./arene/contrats";
import { actionsSansTouche, ecrireTouches, lireTouches, stockageNavigateur, type ConfigTouches } from "@/lib/fps/touches";
import { ecrireReglagesVoix, lireReglagesVoix, type ReglagesVoix } from "@/lib/fps/voix";
import { useReglagesHud } from "./arene/hud/useReglagesHud";
import { CLASSEMENT_INDISPONIBLE, EnregistrerScore, PanneauClassement } from "./ClassementTigre";
import type { ConfigMatch, HudRocket as EtatHudRocket, JeuRocketHandle, ReglagesRocket } from "@/lib/rocket/contrat";
import { configInitiale, configPourLancer, ecrireConfig } from "@/lib/rocket/lobby";
import { ecrireReglages, lireReglages } from "@/lib/rocket/reglages";
import { ecrireModeRocket, ecrireReglagesSalon, lireModeRocket, lireReglagesSalon, sansRenduActif, type DebutRocket, type ModeRocket } from "@/lib/rocket/reseau/lobby-en-ligne";
import type { HudReseau, ReglagesSalon } from "@/lib/rocket/reseau/protocole";
import HudRocketUi from "./rocket/HudRocket";
import LobbyRocket from "./rocket/LobbyRocket";
import PanneauRocket from "./rocket/PanneauRocket";
import { useSalonRocket } from "./rocket/useSalonRocket";
import type { HudBaston as EtatHudBaston, JeuBastonHandle } from "@/lib/baston/jeu";
import { configPourLancer as configBastonPourLancer, ecrireConfigLobby, lireConfigLobby, type ConfigLobby } from "@/lib/baston/lobby";
import { ecrireReglages as ecrireReglagesBaston, lireReglages as lireReglagesBaston, type ReglagesBaston } from "@/lib/baston/reglages";
import type { ConfigMatch as ConfigMatchBaston } from "@/lib/baston/config";
import PanneauBaston, { type ModeBaston } from "./baston/PanneauBaston";
import LobbyBaston from "./baston/LobbyBaston";
import HudBastonUi from "./baston/HudBaston";
import MenuPauseBaston from "./baston/MenuPauseBaston";
import FinBaston from "./baston/FinBaston";
import LobbyBastonEnLigne from "./baston/LobbyBastonEnLigne";
import HudReseauBaston, { type StatsReseauBaston } from "./baston/HudReseauBaston";
import { useSalonBaston } from "./baston/useSalonBaston";
import { monPort as monPortBaston, type DebutBaston } from "@/lib/baston/reseau/lobby-en-ligne";
import { RESEAU_BASTON } from "@/lib/baston/reseau/protocole";
import styles from "./Agroparc3D.module.css";

const display = Chakra_Petch({ subsets: ["latin"], weight: ["400", "600", "700"], variable: "--ag-display", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--ag-mono", display: "swap" });

interface Ev { id: number; time: string; tag: string; text: string }

/** Score de la chasse au tigre, gardé par `MyrtilleEasterEgg` : il survit à la fermeture de la vue. */
export interface PartieTigre { score: number; tigres: number }

/** Cachettes précalculées (scripts/agroparc/generer_cachettes.mjs). Indisponibles : pas de chasse. */
async function fetchCachettes(): Promise<Cachette[]> {
  try {
    const r = await fetch("/agroparc/cachettes.json");
    return r.ok ? lireCachettes((await r.json()) as FichierCachettes) : [];
  } catch {
    return [];
  }
}

/** Détails de décor OpenStreetMap (scripts/agroparc/build_decor.py). Indisponibles ou illisibles : le décor se dessine avec les seules règles de scene.json. */
async function fetchDecor(): Promise<DecorOsm | undefined> {
  try {
    const r = await fetch("/agroparc/decor.json");
    return r.ok ? lireDecor(await r.json()) : undefined;
  } catch {
    return undefined;
  }
}

const fmtDate = (iso: string, long = true) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("fr-FR", long
    ? { weekday: "long", day: "numeric", month: "long" }
    : { weekday: "short", day: "numeric", month: "short" });
};
const fmtNote = (n?: number) => (n == null ? "—" : `${n}/10`);

function lireClassementOuvert(): boolean {
  try { return localStorage.getItem(CLE_CLASSEMENT) === "1"; } catch { return false; }
}

/** Échap ne ferme pas la vue quand on tape dans un champ (pseudo du classement). */
function dansUnChamp(cible: EventTarget | null): boolean {
  const el = cible as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

const CLE_PSEUDO = "pdj-fps-pseudo";
/** Mode de jeu choisi au dernier passage (« arene » par défaut) : il ne fait que présélectionner la carte du choix du mode. */
const CLE_MODE = "pdj-fps-mode";
/** Accroupi : « 1 » = bascule, « 0 » (défaut) = maintenir. */
const CLE_ACCROUPI_BASCULE = "pdj-fps-accroupi-bascule";
const CLE_SENSIBILITE = "pdj-fps-sensibilite";
/** Personnage choisi dans les commentaires (app/CommentForm.tsx) : pseudo par défaut dans l'arène. */
const CLE_PERSONNAGE = "pdj-selected-character";

/** Pseudo enregistré, sinon le personnage des commentaires, sinon « Agent ». */
function pseudoInitial(): string {
  try {
    const p = localStorage.getItem(CLE_PSEUDO);
    if (p) return p;
    const c = localStorage.getItem(CLE_PERSONNAGE);
    if (c) return nomPersonnage(c);
  } catch { /* stockage indisponible */ }
  return "Agent";
}
function modeInitial(): ModeSalle {
  try {
    const m = localStorage.getItem(CLE_MODE);
    if ((MODES_SALLE as readonly string[]).includes(m ?? "")) return m as ModeSalle;
  } catch { /* stockage indisponible */ }
  return "arene";
}
/** Équipement mémorisé (clé `pdj-fps-equipement`, migration de l'ancienne clé `pdj-fps-arme` faite par `lireEquipement`). */
function equipementInitial(): EquipementChoisi {
  return lireEquipement(stockageNavigateur());
}
function accroupiBasculeInitial(): boolean {
  try { return localStorage.getItem(CLE_ACCROUPI_BASCULE) === "1"; } catch { return false; }
}
/** Valeurs de repli du HUD tant que la partie n'est pas lancée (objets stables). */
const LIVE_VIDE: HudLive = { recharge: 0, vitesse: 0, vitesseKmh: 0, regenDelai: 1 };
const RADAR_VIDE = creerRadarFrame();

/** HUD de repos (à pied, vivant, fusil d'assaut + pistolet) : base de `window.__arene.forcerHud`, qui y superpose un état partiel. */
const HUD_REPOS: HudEtat = {
  pv: 100, bouclier: 0, arme: "fusil_assaut", slot: "principale",
  slots: "principale:fusil_assaut:30:30:-1|secondaire:pistolet:12:12:-1|couteau:couteau:0:0",
  equipSuivant: "fusil_assaut|pistolet", munitions: 30, chargeur: 30, reserve: -1, recharge: false, degainage: false,
  vise: false, lunette: false, zoomX: 0, zoomNiveau: -1, zoomNiveaux: 0, viseur: "fer", ameliorees: "", munitionsG: -1, ecartViseur: 0, distanceVisee: -1, mur: false, mort: false, reapparitionDans: 0, reapparitionDelai: 0, protege: false,
  protegeRestant: 0, verrouille: true, connecte: true, entracte: false, accroupi: false, glisse: false, regen: false,
  bonusVitesse: 1, invite: "", inviteDetail: "", vehicule: false, vehiculeId: -1, siege: -1, tireInterdit: false,
  embarquement: false, killcam: -1, killcamPhase: "", sort: false, voix: "", voixParlants: "", titan: false,
  // mode zombies (champs optionnels de HudEtat) : valeurs neutres, `forcerHud({ mode: "zombies", argent: 1250… })` les surcharge
  mode: "arene", argent: 0, manche: 0, restants: 0, aTerre: false, elimine: false, invitePrix: 0, inviteAssez: true, reanime: false,
};
function sensibiliteInitiale(): number {
  try {
    const v = Number(localStorage.getItem(CLE_SENSIBILITE));
    if (Number.isFinite(v) && v >= 0.2 && v <= 3) return v;
  } catch { /* stockage indisponible */ }
  return 1;
}

/** Menu du jour : celui d'aujourd'hui si publié, sinon le plus récent. */
async function fetchPdj(): Promise<PdjEntry | null> {
  const today = new Date().toLocaleDateString("en-CA");
  for (const url of [`/api/pdj?date=${today}`, "/api/pdj"]) {
    try {
      const r = await fetch(url);
      if (r.ok) return (await r.json()) as PdjEntry;
    } catch { /* on tente l'URL suivante */ }
  }
  return null;
}

interface Props {
  onClose?: () => void;
  partie?: PartieTigre;
  /** Le joueur vient de débusquer le tigre dans la cachette `c`. */
  surTigre?: (c: Cachette) => void;
  /** Le score vient d'être enregistré dans le classement : la partie repart de 0. */
  remettreAZero?: () => void;
}

export default function Agroparc3D({ onClose, partie = { score: 0, tigres: 0 }, surTigre, remettreAZero }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<SceneHandle | null>(null);
  const [scene, setScene] = useState<{ data: SceneData; cachettes: Cachette[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [pdj, setPdj] = useState<PdjEntry | null>(null);
  const [selected, setSelected] = useState<Poi | null>(null);
  const [events, setEvents] = useState<Ev[]>([]);
  /** Dernier tigre trouvé, affiché un instant à côté du score (le journal est masqué sur mobile). */
  const [gain, setGain] = useState<{ id: number; points: number } | null>(null);
  const surTigreRef = useRef(surTigre);
  surTigreRef.current = surTigre;
  // Classement : ouvert ou fermé (gardé en localStorage), rechargé après chaque enregistrement.
  // Le composant n'est monté qu'au clavier (jamais rendu côté serveur) : lecture directe.
  const [classementOuvert, setClassementOuvert] = useState(lireClassementOuvert);
  const [versionClassement, setVersionClassement] = useState(0);
  const [message, setMessage] = useState<{ id: number; texte: string } | null>(null);
  const ouvrirClassement = (v: boolean) => {
    setClassementOuvert(v);
    if (v) { setSelected(null); setRocketOuvert(false); }
    try { localStorage.setItem(CLE_CLASSEMENT, v ? "1" : "0"); } catch { /* stockage indisponible : état non retenu */ }
  };
  // Mode choisi sur le site : les jauges le suivent, la vue ne le modifie pas.
  const [mode] = useModeSite();

  // ---------- arène FPS ----------
  // Le canvas est NEUF à chaque bascule (vue aérienne ↔ arène) : un contexte WebGL perdu à la
  // destruction de la vue précédente ne peut pas être réutilisé sur le même élément.
  const [enArene, setEnArene] = useState(false);
  const [cleCanvas, setCleCanvas] = useState(0);
  const [areneOuverte, setAreneOuverte] = useState(false);
  // aperçu par mode : bandeau « simulation » / « en direct » publié par la scène (null : panneau fermé)
  const [bandeau, setBandeau] = useState<Bandeau | null>(null);
  const [hudJeu, setHud] = useState<HudEtat | null>(null);
  // dev : état forcé par `window.__arene.forcerHud` (captures des états du HUD sans jouer) ; null = le vrai état du jeu
  const [hudForce, setHudForce] = useState<Partial<HudEtat> | null>(null);
  // `verrouille` à vrai par défaut : sans pointer lock (captures, tests) le menu pause masquerait l'état forcé
  const hud = hudForce ? { ...(hudJeu ?? HUD_REPOS), verrouille: true, ...hudForce } : hudJeu;
  const [pseudoSaisi, setPseudoSaisi] = useState(pseudoInitial);
  const [pseudoConnecte, setPseudoConnecte] = useState(() => pseudoInitial().trim() || "Agent");
  const [equipement, setEquipement] = useState<EquipementChoisi>(equipementInitial);
  const [accroupiBascule, setAccroupiBascule] = useState(accroupiBasculeInitial);
  // chat vocal de proximité (v3 §5) : réglages gardés (`pdj-fps-voix`), message si le micro est refusé
  const [reglagesVoix, setReglagesVoix] = useState<ReglagesVoix>(() => lireReglagesVoix(stockageNavigateur()));
  const [voixErreur, setVoixErreur] = useState("");
  const [sensibilite, setSensibilite] = useState(sensibiliteInitiale);
  const [touches, setTouches] = useState<ConfigTouches>(() => lireTouches(stockageNavigateur()));
  // mini-map et taille de l'interface (clés `pdj-fps-minimap` et `pdj-fps-hud`), réglables au lobby comme en pause
  const [reglagesHud, setReglagesHud] = useReglagesHud();
  const [tactile, setTactile] = useState(false);
  // ---------- La Baston du Midi (entraînement local ou en ligne) ----------
  const [bastonOuvert, setBastonOuvert] = useState(false);
  const [enBaston, setEnBaston] = useState(false);
  const [modeBaston, setModeBaston] = useState<ModeBaston>("local");
  const [configBaston, setConfigBaston] = useState<ConfigLobby>(() => lireConfigLobby(stockageNavigateur()));
  const [reglagesBaston, setReglagesBaston] = useState<ReglagesBaston>(() => lireReglagesBaston(stockageNavigateur()));
  const [hudBaston, setHudBaston] = useState<EtatHudBaston | null>(null);
  const [erreurBaston, setErreurBaston] = useState<string | null>(null);
  const [hitboxesBaston, setHitboxesBaston] = useState(false);
  const jeuBastonRef = useRef<JeuBastonHandle | null>(null);
  const lancementBastonRef = useRef<{ config: ConfigMatchBaston; graine: number } | null>(null);
  const reglagesBastonRef = useRef(reglagesBaston);
  reglagesBastonRef.current = reglagesBaston;
  const enBastonRef = useRef(enBaston);
  enBastonRef.current = enBaston;
  // en ligne : la connexion survit à la fermeture du panneau tant qu'on est dans un salon ; le match démarre à chaque `debut` (revanche comprise)
  const [dansSalonBaston, setDansSalonBaston] = useState(false);
  const ligneBastonActif = modeBaston === "ligne" && (bastonOuvert || enBaston || dansSalonBaston);
  const salonBaston = useSalonBaston({ actif: ligneBastonActif, nom: configBaston.pseudo, perso: configBaston.perso });
  const salonBastonRef = useRef(salonBaston);
  salonBastonRef.current = salonBaston;
  const auSalonBaston = salonBaston.etat.salon !== null;
  useEffect(() => { setDansSalonBaston(auSalonBaston); }, [auSalonBaston]);
  /** match en ligne en cours (null : entraînement local) */
  const debutBastonRef = useRef<DebutBaston | null>(null);
  const [reseauBaston, setReseauBaston] = useState<StatsReseauBaston | null>(null);

  // ---------- Rocket Muche (jeu local, sans serveur) ----------
  // Même principe que l'arène : canvas NEUF à chaque entrée / sortie (`cleCanvas`), la vue aérienne est détruite pendant la partie.
  const [rocketOuvert, setRocketOuvert] = useState(false);
  const [enRocket, setEnRocket] = useState(false);
  const [configRocket, setConfigRocket] = useState<ConfigMatch>(() => configInitiale(stockageNavigateur(), pseudoInitial()));
  const [reglagesRocket, setReglagesRocket] = useState<ReglagesRocket>(() => lireReglages(stockageNavigateur()));
  const [hudRocket, setHudRocket] = useState<EtatHudRocket | null>(null);
  const [manette, setManette] = useState(false);
  const [erreurRocket, setErreurRocket] = useState<string | null>(null);
  const jeuRocketRef = useRef<JeuRocketHandle | null>(null);
  // Rocket Muche EN LIGNE : commutateur Hors ligne / En ligne (mémorisé), réglages d'hôte, réseau du HUD ; le hook ne se connecte que si « En ligne » est choisi
  const [modeRocket, setModeRocket] = useState<ModeRocket>(() => lireModeRocket(stockageNavigateur()));
  const [reglagesSalonRocket, setReglagesSalonRocket] = useState<ReglagesSalon>(() => lireReglagesSalon(stockageNavigateur()));
  const [hudReseauRocket, setHudReseauRocket] = useState<HudReseau | null>(null);
  /** `debut` du match en ligne lancé : lu par l'effet qui monte le jeu (qui ne se crée qu'à sa réception) */
  const debutRocketRef = useRef<DebutRocket | null>(null);
  /** la partie en cours est une partie en ligne (l'effet de sortie s'y limite) */
  const enRocketLigneRef = useRef(false);
  /** configuration (graine comprise) du match lancé : lue par l'effet qui monte le jeu */
  const configLanceeRef = useRef<ConfigMatch>(configRocket);
  const reglagesRocketRef = useRef(reglagesRocket);
  reglagesRocketRef.current = reglagesRocket;
  const enRocketRef = useRef(enRocket);
  enRocketRef.current = enRocket;
  // la connexion en ligne survit à la fermeture du panneau tant que le joueur est dans un salon : « Fermer », Échap, « Arène » ou « Classement » ne
  // doivent pas lui faire quitter la partie sans le dire (seuls « Quitter le salon » et « Quitter la partie » sont des départs)
  const [dansSalonRocket, setDansSalonRocket] = useState(false);
  const dansSalonRocketRef = useRef(dansSalonRocket);
  dansSalonRocketRef.current = dansSalonRocket;
  const rocketOuvertRef = useRef(rocketOuvert);
  rocketOuvertRef.current = rocketOuvert;
  const ligneActif = modeRocket === "ligne" && (rocketOuvert || enRocket || dansSalonRocket);
  const salonRocket = useSalonRocket({ actif: ligneActif, nom: configRocket.nomJoueur, listeVisible: rocketOuvert && !enRocket, skin: reglagesRocket.skin });
  const salonRocketRef = useRef(salonRocket);
  salonRocketRef.current = salonRocket;
  const auSalonRocket = salonRocket.etat.salon !== null;
  useEffect(() => { setDansSalonRocket(auSalonRocket); }, [auSalonRocket]);
  // mode de jeu mémorisé : présélectionne la carte du choix du mode (v5) ; le panneau l'envoie à son ouverture
  const [modeMemo, setModeMemo] = useState<ModeSalle>(modeInitial);
  const jeuRef = useRef<JeuHandle | null>(null);
  const arene = useArene(pseudoConnecte, jeuRef);
  // identité stable : le HUD le lit en rAF (mini-map, flèche d'Elsa), sans repasser par React
  const radar = useCallback(() => jeuRef.current?.radar() ?? RADAR_VIDE, []);
  const monstres = useCallback(() => jeuRef.current?.monstres() ?? null, []);
  const etatZombies = useCallback(() => jeuRef.current?.zombies() ?? null, []);
  const etatBr = useCallback(() => jeuRef.current?.br?.() ?? null, []);
  // dernier rendu de `useArene` : le jeu se monte dans un effet, qui doit lire l'état Battle Royale d'AUJOURD'HUI et pas celui du rendu où il a été défini
  const areneRef = useRef(arene);
  areneRef.current = arene;
  /** Mode de la salle où le jeu est lancé ("arene" par défaut) : lu au lancement de `lancerJeu`, qui bâtit le monde du mode. */
  const modeJeuRef = useRef<ModeSalle>("arene");
  /** zombies : sortie volontaire ou forcée en cours, tant que le serveur n'a pas montré « non admis » le jeu ne se remonte pas */
  const sortieZombies = useRef(false);
  /** Battle Royale : même garde (le décompte peut durer encore 30 s après une sortie) */
  const sortieBr = useRef(false);
  /** Battle Royale : le jeu monté regarde la partie en cours sans y jouer (`regarder` au lieu de `rejoindre`), lu au lancement de `lancerJeu` */
  const spectateurJeuRef = useRef(false);
  /** Battle Royale : partie à regarder dès que le serveur nous y aura placés (« Regarder » sur une autre partie que la mienne) */
  const regarderApres = useRef<string | null>(null);
  const enAreneRef = useRef(enArene);
  enAreneRef.current = enArene;
  // aperçu par mode (vue Palantir) : actif quand le panneau « Arène » est ouvert et qu'aucun restaurant n'est choisi ; le mode affiché est la carte cochée
  const apercuActif = areneOuverte && !selected && !enArene;
  const modeAffiche: ModeSalle = areneOuverte && !selected ? arene.modeVoulu : "arene";
  /** mode du cadrage de départ d'une scène (re)créée : celui du lobby si le panneau est ouvert (retour d'une partie) */
  const modeInitialRef = useRef<ModeSalle>("arene");
  modeInitialRef.current = modeAffiche;
  const equipementRef = useRef(equipement);
  equipementRef.current = equipement;
  const accroupiBasculeRef = useRef(accroupiBascule);
  accroupiBasculeRef.current = accroupiBascule;
  const reglagesVoixRef = useRef(reglagesVoix);
  reglagesVoixRef.current = reglagesVoix;
  const sensibiliteRef = useRef(sensibilite);
  sensibiliteRef.current = sensibilite;

  useEffect(() => {
    setTactile(matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches);
  }, []);
  // Rocket Muche : une manette branchée lève la restriction du tactile (la Gamepad API ne la signale qu'après un premier appui sur un bouton)
  useEffect(() => {
    const lire = () => setManette(Array.from(navigator.getGamepads?.() ?? []).some((g) => !!g?.connected));
    lire();
    window.addEventListener("gamepadconnected", lire);
    window.addEventListener("gamepaddisconnected", lire);
    return () => { window.removeEventListener("gamepadconnected", lire); window.removeEventListener("gamepaddisconnected", lire); };
  }, []);
  // un seul panneau à droite : « Arène » ou un restaurant ouvert referme celui de Rocket Muche
  useEffect(() => {
    if (areneOuverte || selected) setRocketOuvert(false);
  }, [areneOuverte, selected]);
  useEffect(() => {
    if (areneOuverte || selected || rocketOuvert || classementOuvert) setBastonOuvert(false);
  }, [areneOuverte, selected, rocketOuvert, classementOuvert]);
  // Le pseudo saisi part au serveur après une courte pause de frappe (message « pseudo », sans
  // reconnexion : possible aussi en pleine partie, depuis le menu pause).
  useEffect(() => {
    const t = setTimeout(() => setPseudoConnecte(pseudoSaisi.trim() || "Agent"), 400);
    return () => clearTimeout(t);
  }, [pseudoSaisi]);
  const saisirPseudo = (v: string) => {
    setPseudoSaisi(v);
    try { localStorage.setItem(CLE_PSEUDO, v); } catch { /* non retenu */ }
  };
  // Lobby, écran de mort et pause : l'équipement de la prochaine apparition (principale, secondaire, arme blanche : couteau ou épée).
  // Mémorisé tout de suite ; en partie, `equiper` le transmet au jeu (immédiat si mort). `melee` omis (raccourcis clavier qui ne changent
  // que les armes à feu) = l'arme blanche déjà choisie ; l'épée seule est écrite, couteau = absent.
  const choisirEquipement = (principale: ArmePrincipaleId, secondaire: ArmeSecondaireId, meleeChoisie?: ArmeMeleeId) => {
    const melee = meleeChoisie ?? equipementRef.current.melee ?? "couteau";
    const eq: EquipementChoisi = melee === "epee" ? { principale, secondaire, melee } : { principale, secondaire };
    equipementRef.current = eq;
    setEquipement(eq);
    jeuRef.current?.equiper(principale, secondaire, melee);
    ecrireEquipement(eq, stockageNavigateur());
  };
  const reglerAccroupiBascule = (b: boolean) => {
    setAccroupiBascule(b);
    jeuRef.current?.accroupiBascule(b);
    try { localStorage.setItem(CLE_ACCROUPI_BASCULE, b ? "1" : "0"); } catch { /* non retenu */ }
  };
  /** Active le micro de la partie en cours ; en cas d'échec, la voix est décochée et la raison affichée dans le menu pause. */
  const activerVoix = useCallback((jeu: JeuHandle, r: ReglagesVoix) => {
    void jeu.voix.activer().then((res) => {
      if (res === "ok") return;
      setVoixErreur(res === "refuse"
        ? "Micro refusé : autorisez-le pour ce site dans le navigateur, puis réessayez."
        : "Chat vocal indisponible dans ce navigateur.");
      const coupe = { ...r, actif: false };
      setReglagesVoix(coupe);
      ecrireReglagesVoix(coupe, stockageNavigateur());
    });
  }, []);
  const reglerVoix = (r: ReglagesVoix) => {
    setVoixErreur("");
    const jeu = jeuRef.current;
    if (jeu) {
      jeu.voix.mode(r.mode);
      if (r.actif && !reglagesVoixRef.current.actif) activerVoix(jeu, r);
      else if (!r.actif) jeu.voix.desactiver();
    }
    setReglagesVoix(r);
    ecrireReglagesVoix(r, stockageNavigateur());
  };
  const regler = (x: number) => {
    setSensibilite(x);
    jeuRef.current?.sensibilite(x);
    try { localStorage.setItem(CLE_SENSIBILITE, String(x)); } catch { /* non retenu */ }
  };
  const reglerTouches = (cfg: ConfigTouches) => {
    setTouches(cfg);
    jeuRef.current?.touches(cfg);
    ecrireTouches(cfg, stockageNavigateur());
  };
  /**
   * Monte le jeu sur un canvas neuf pour le mode `m` (le monde, le décor et les règles en dépendent : lu au lancement par `lancerJeu`).
   * `spectateur` (Battle Royale) : regarder la partie en cours sans y jouer.
   */
  const monterJeu = (m: ModeSalle, spectateur = false) => {
    spectateurJeuRef.current = spectateur;
    // le nom tapé juste avant d'entrer part tout de suite, sans attendre la pause de frappe
    const nom = pseudoSaisi.trim() || "Agent";
    setPseudoConnecte(nom);
    arene.clientRef.current?.renommer(nom);
    modeJeuRef.current = m;
    setSelected(null);
    setAreneOuverte(false);
    setCleCanvas((k) => k + 1);
    setEnArene(true);
  };
  /**
   * Arène : l'arène n'a ni lobby ni « lancer », tout client atterrit dans le hall `ar1` ; le débordement se décide ici, à l'entrée. Sur un serveur à parties
   * parallèles on demande d'abord `mode{arene, partie:"auto"}` (la plus peuplée qui accueille, sinon une nouvelle) et le jeu ne se monte (donc `rejoindre` ne
   * part) qu'une fois le serveur ayant placé le client (`confirmationsMode`). Une arène choisie à la main (« Rejoindre », « Créer une arène », « Changer
   * d'arène ») n'est pas réévaluée. Serveur d'avant : on entre tout de suite.
   */
  const entrerArene = () => {
    if (!scene || !arene.monId) return;
    if (!arene.salons?.listes || areneChoisie.current) { monterJeu("arene"); return; }
    entreeAuto.current = armerEntreeAuto(areneOuverte);
    arene.choisirMode("arene", PARTIE_AUTO);
  };
  /** entrée en attente de la confirmation du serveur (`lib/fps/entree-auto.ts`) : elle ne survit ni au panneau fermé, ni à une coupure, ni à un autre choix de partie */
  const entreeAuto = useRef<EntreeAuto>(null);
  const areneChoisie = useRef(false);
  useEffect(() => {
    const r = confirmerEntreeAuto(entreeAuto.current, { enArene, mode: arene.mode, monId: arene.monId, areneOuverte });
    entreeAuto.current = r.entree;
    if (r.monter) monterJeu("arene");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arene.confirmationsMode]);
  // `mode` refusé (toutes les arènes pleines et plus de place pour en créer) : l'entrée en attente est abandonnée, le message d'erreur est dans le panneau
  useEffect(() => { entreeAuto.current = null; }, [arene.refusMode]);
  // panneau fermé (Fermer, bouton « Arène », plat ou restaurant ouvert) ou connexion perdue : plus rien n'est attendu
  useEffect(() => {
    entreeAuto.current = entreeApresContexte(entreeAuto.current, { areneOuverte, autrePanneau: !!selected, connecte: arene.etat === "ouvert" });
  }, [areneOuverte, selected, arene.etat]);
  // arène pleine (`refus{rejoindre, plein}`) : le jeu se referme, le panneau rouvre pour afficher le message et « Changer d'arène »
  useEffect(() => {
    if (arene.refusRejoindre > 0) setAreneOuverte(true);
  }, [arene.refusRejoindre]);
  /**
   * Sortie du jeu. En zombies on revient au lobby de la salle (panneau rouvert) et le jeu ne se remonte pas tout seul tant que le serveur ne
   * nous a pas montré « non admis » (état d'avant la sortie encore en mémoire, fin de partie, reconnexion).
   */
  const quitterArene = () => {
    setCleCanvas((k) => k + 1);
    setEnArene(false);
    areneChoisie.current = false;
    if (modeJeuRef.current === "zombies") {
      sortieZombies.current = true;
      setAreneOuverte(true);
    } else if (modeJeuRef.current === "br") {
      sortieBr.current = true;
      setAreneOuverte(true);
    }
  };
  /** Zombies et Battle Royale : sort de la partie ET referme le panneau (retour à la vue aérienne). */
  const quitterEtFermer = () => {
    quitterArene();
    setAreneOuverte(false);
  };
  const quitterRef = useRef(quitterArene);
  quitterRef.current = quitterArene;

  // ---------- La Baston du Midi ----------
  const basculerPanneauBaston = () => {
    entreeAuto.current = null;
    setSelected(null);
    setAreneOuverte(false);
    setRocketOuvert(false);
    setClassementOuvert(false);
    setErreurBaston(null);
    setBastonOuvert((o) => !o);
  };
  const prechargerBaston = () => { void import("@/lib/baston/jeu").catch(() => { /* le lancement montrera l'erreur */ }); };
  const lancerBaston = () => {
    if (enBaston) return;
    debutBastonRef.current = null;
    ecrireConfigLobby(configBaston, stockageNavigateur());
    lancementBastonRef.current = configBastonPourLancer(configBaston, Math.random());
    setErreurBaston(null);
    setBastonOuvert(false);
    setCleCanvas((k) => k + 1);
    setEnBaston(true);
  };
  const quitterBaston = () => {
    if (debutBastonRef.current) { debutBastonRef.current = null; salonBastonRef.current.actions.quitter(); }
    setCleCanvas((k) => k + 1);
    setEnBaston(false);
    setBastonOuvert(true);
  };
  const reglerBaston = (r: ReglagesBaston) => { setReglagesBaston(r); ecrireReglagesBaston(r, stockageNavigateur()); jeuBastonRef.current?.regler(r); };

  // ---------- Rocket Muche ----------
  /** Ouvre ou ferme le panneau « Rocket Muche » (il referme « Arène », le classement et le restaurant choisi). */
  const basculerPanneauRocket = () => {
    entreeAuto.current = null;
    setSelected(null);
    setAreneOuverte(false);
    setErreurRocket(null);
    setRocketOuvert((o) => !o);
  };
  /** Charge d'avance three et le jeu quand le joueur survole « Lancer » : le lancement attend moins. Sans effet s'ils sont déjà chargés. */
  const precharger = () => { void import("@/lib/rocket/jeu").catch(() => { /* le lancement montrera l'erreur */ }); };
  /** « Lancer » : config normalisée avec une graine neuve (mémorisée sans elle), canvas neuf, panneau fermé, vue aérienne détruite. */
  const lancerRocket = () => {
    if (!scene || enRocket) return;
    const config = configPourLancer(configRocket, Math.random());
    ecrireConfig(config, stockageNavigateur());
    configLanceeRef.current = config;
    setConfigRocket({ ...config });
    setErreurRocket(null);
    setSelected(null);
    setAreneOuverte(false);
    setRocketOuvert(false);
    setCleCanvas((k) => k + 1);
    setEnRocket(true);
  };
  /**
   * Le match en ligne démarre (message `debut`, jamais avant : la vue aérienne n'est détruite qu'à ce moment) : canvas neuf, panneau fermé.
   * Le jeu est créé par l'effet ci-dessous, avec `debut`, le client réseau et le dernier instantané reçu pendant le chargement.
   */
  const lancerRocketEnLigne = (debut: DebutRocket) => {
    if (!scene || enRocketRef.current) return;
    debutRocketRef.current = debut;
    enRocketLigneRef.current = true;
    configLanceeRef.current = debut.config;
    setErreurRocket(null);
    setSelected(null);
    setAreneOuverte(false);
    setRocketOuvert(false);
    setCleCanvas((k) => k + 1);
    setEnRocket(true);
  };
  /** Sortie de la partie (menu pause, écran de fin, échec du démarrage) : vue aérienne recréée, panneau Rocket rouvert. */
  const quitterRocket = () => {
    enRocketLigneRef.current = false;
    debutRocketRef.current = null;
    setCleCanvas((k) => k + 1);
    setEnRocket(false);
    setRocketOuvert(true);
  };
  /** Sort de la partie ET referme le panneau (retour à la vue Agroparc). */
  const quitterRocketEtFermer = () => {
    quitterRocket();
    setRocketOuvert(false);
  };
  /** Départ VOLONTAIRE ou forcé : en ligne, on le dit au serveur (un bot prend la voiture) avant de rendre la vue aérienne. */
  const sortirRocket = (fermerPanneau = false) => {
    if (enRocketLigneRef.current) salonRocketRef.current.actions.quitter();
    if (fermerPanneau) quitterRocketEtFermer();
    else quitterRocket();
  };
  const quitterRocketRef = useRef(sortirRocket);
  quitterRocketRef.current = sortirRocket;
  /** Réglages de Rocket Muche : appliqués en direct au jeu, mémorisés (`pdj-rocket-reglages`). */
  const reglerRocket = (r: ReglagesRocket) => {
    setReglagesRocket(r);
    jeuRocketRef.current?.reglages(r);
    ecrireReglages(r, stockageNavigateur());
  };
  /**
   * Zombies et Battle Royale : le jeu n'a pas pu se monter alors que nous sommes admis à la partie. Sans `rejoindre` il n'y a pas de message `quitter` qui vaille
   * (le serveur ne retire que les joueurs en jeu) : l'admis resterait un « fantôme debout » qui empêche la défaite. On quitte la salle, une fois
   * le jeu démonté (le serveur refuse le changement de salle d'un joueur encore en jeu).
   */
  const [abandonZ, setAbandonZ] = useState(0);
  const abandonnerZombiesRef = useRef(() => {});
  abandonnerZombiesRef.current = () => { if (modeJeuRef.current !== "arene") setAbandonZ((n) => n + 1); };
  useEffect(() => {
    if (abandonZ === 0 || enArene) return;
    setAbandonZ(0); // une seule fois : une sortie normale ultérieure ne doit pas ramener à l'arène
    arene.choisirMode("arene");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abandonZ, enArene]);
  // ---------- choix du mode (v5) ----------
  const choisirMode = (m: ModeSalle) => {
    // un écran tactile ne joue ni aux zombies ni au Battle Royale : s'il y entrait, il resterait au lobby (voire hôte, sans pouvoir lancer) ou admis sans jamais jouer
    if (tactile && m !== "arene") return;
    entreeAuto.current = null;
    setModeMemo(m);
    try { localStorage.setItem(CLE_MODE, m); } catch { /* non retenu */ }
    arene.choisirMode(m);
  };
  /** Ouvre ou ferme le panneau « Arène ». À l'ouverture, le mode mémorisé est demandé au serveur (une action du joueur : rien ne part au chargement). */
  const basculerPanneauArene = () => {
    entreeAuto.current = null;
    setSelected(null);
    if (!areneOuverte && modeMemo !== arene.modeVoulu && !(tactile && modeMemo !== "arene")) arene.choisirMode(modeMemo);
    setAreneOuverte((o) => !o);
  };
  /** Hôte du lobby des zombies : lance la partie (le nom tapé part avant). */
  const lancerZombies = (difficulte?: Difficulte) => {
    const nom = pseudoSaisi.trim() || "Agent";
    setPseudoConnecte(nom);
    arene.clientRef.current?.renommer(nom);
    arene.lancerPartie(difficulte);
  };
  /** Battle Royale : regarde la partie en cours de ma salle (`id` null ou la mienne), ou va d'abord dans la partie `id` puis la regarde. */
  const regarderBr = (id: string | null) => {
    if (!scene || tactile) return;
    if (id === null || id === arene.partie) {
      regarderApres.current = null;
      monterJeu("br", true);
      return;
    }
    regarderApres.current = id;
    arene.choisirMode("br", id);
  };
  /** Va dans la partie `id` du mode `m` (« Rejoindre » d'une liste de parties, « Changer d'arène »). Une arène choisie ainsi n'est pas réévaluée à l'entrée. */
  const rejoindrePartie = (m: ModeSalle, id: string) => {
    if (tactile && m !== "arene") return;
    regarderApres.current = null;
    entreeAuto.current = null;
    if (m === "arene") areneChoisie.current = true;
    arene.choisirMode(m, id);
  };
  /** Crée ma partie dans le mode `m` (le serveur reprend d'abord une partie vide ; refus `limite` au plafond) : « Créer ma partie » / « Créer une arène ». */
  const creerPartie = (m: ModeSalle, reglages?: ReglagesArene) => {
    if (tactile && m !== "arene") return;
    regarderApres.current = null;
    entreeAuto.current = null;
    if (m === "arene") areneChoisie.current = true;
    arene.choisirMode(m, PARTIE_NOUVELLE, m === "arene" ? reglages : undefined);
  };
  /** Battle Royale : créer ma partie pendant que la mienne est lancée (le serveur reprend une salle vide s'il y en a une). */
  const creerPartieBr = () => creerPartie("br");
  // « Regarder » une autre partie : une fois le serveur nous y a placés et la partie toujours en cours, le jeu se monte en spectateur
  const phaseBr = arene.br?.phase;
  useEffect(() => {
    const voulue = regarderApres.current;
    if (!voulue || arene.mode !== "br" || arene.partie !== voulue || !phaseBr || enArene || !areneOuverte) return;
    regarderApres.current = null;
    if (phaseBr === "decompte" || phaseBr === "vol" || phaseBr === "jeu") monterJeu("br", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arene.mode, arene.partie, phaseBr, enArene, areneOuverte]);
  /**
   * Hôte du lobby Battle Royale : lance la partie. Le nom tapé part avant : les statistiques sont rattachées au pseudo affiché dans la salle. `bots` (entier) et
   * `difficulte` (niveau des bots) viennent du réglage du lobby ; absents, le serveur remplit seul en solo (`BR.botsSolo` bots) et n'en met aucun à plusieurs.
   */
  const lancerBr = (difficulte?: Difficulte, bots?: number, police?: boolean) => {
    const nom = pseudoSaisi.trim() || "Agent";
    setPseudoConnecte(nom);
    arene.clientRef.current?.renommer(nom);
    arene.lancerPartie(difficulte, bots, police);
  };
  // Le serveur dit « non admis » (ou lobby) : la sortie est actée, le jeu pourra se remonter à la prochaine admission.
  const moiZ = arene.zombies?.joueurs.find((j) => j.id === arene.monId) ?? null;
  const admisZ = arene.mode === "zombies" && !!moiZ?.admis && arene.zombies?.phase !== "lobby";
  useEffect(() => {
    if (arene.mode !== "zombies" || !admisZ) sortieZombies.current = false;
  }, [arene.mode, admisZ]);
  // Zombies : admis à une partie lancée (lancement par l'hôte, ou prochaine pause pour un arrivant) pendant que le panneau est ouvert : le jeu se monte.
  useEffect(() => {
    if (!admisZ || enArene || !areneOuverte || !scene || tactile || sortieZombies.current) return;
    monterJeu("zombies");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admisZ, enArene, areneOuverte, scene, tactile]);
  // Battle Royale : admis à la partie (décompte, ou vol pour un retardataire) pendant que le panneau est ouvert : le jeu se monte et envoie `rejoindre`.
  // `br{etat}` ne porte la liste des joueurs (donc `admis`) qu'au lobby, au décompte et à la fin : seul le décompte lance le montage ici.
  const moiBr = arene.br?.joueurs?.find((j) => j.id === arene.monId) ?? null;
  const admisBR = arene.mode === "br" && !!moiBr?.admis && arene.br?.phase === "decompte";
  // La garde ne vaut que pour le décompte d'où l'on sort : elle tombe dès que la phase change (`admisBR` seul ne suffit pas, il est déjà faux
  // quand la sortie a lieu en jeu ou en fin de partie, et la garde bloquerait alors tous les décomptes suivants).
  useEffect(() => {
    sortieBr.current = gardeSortieBr(sortieBr.current, arene.mode, arene.br?.phase);
  }, [arene.mode, arene.br?.phase]);
  useEffect(() => {
    if (!admisBR || enArene || !areneOuverte || !scene || tactile || sortieBr.current) return;
    monterJeu("br");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [admisBR, enArene, areneOuverte, scene, tactile]);

  // Panneau refermé hors partie : on libère sa place dans la salle zombies (8 places, lobby compris) ou Battle Royale (50). Rouvrir la redemande.
  useEffect(() => {
    if (!areneOuverte && !enArene && arene.mode !== "arene" && arene.modeVoulu === arene.mode) arene.choisirMode("arene");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areneOuverte, enArene, arene.mode, arene.modeVoulu]);

  // Le bouton « Entrer » / « Quitter l'arène » disparaît avec son panneau : sans cela le focus tombe sur
  // <body>, hors du dialogue. On le ramène sur la racine à chaque bascule (pas au montage : déjà fait plus bas).
  const basculeVue = useRef(false);
  useEffect(() => {
    if (basculeVue.current) rootRef.current?.focus({ preventScroll: true });
    basculeVue.current = true;
  }, [enArene, enRocket, enBaston]);

  // Échap ferme la vue, sauf dans un champ de saisie (le champ gère alors Échap lui-même).
  const fermerRef = useRef(onClose);
  fermerRef.current = onClose;
  useEffect(() => {
    const surTouche = (e: KeyboardEvent) => {
      // En arène, Échap libère la souris (menu pause) : il ne ferme jamais la vue ; dans Rocket Muche le jeu l'écoute lui-même (pause).
      if (e.key !== "Escape" || e.defaultPrevented || enAreneRef.current || enRocketRef.current || enBastonRef.current || dansUnChamp(e.target)) return;
      e.preventDefault();
      // dans un salon en ligne, Échap replie le panneau (le salon reste ouvert) au lieu de fermer toute la vue, et donc la connexion
      if (rocketOuvertRef.current && dansSalonRocketRef.current) { setRocketOuvert(false); return; }
      fermerRef.current?.();
    };
    window.addEventListener("keydown", surTouche);
    return () => window.removeEventListener("keydown", surTouche);
  }, []);

  // Les flèches déplacent la carte (OrbitControls écoute `window` et appelle preventDefault) : dans un champ, une liste ou une radio elles doivent
  // garder leur rôle natif (caret du nom de joueur, flèches du choix du mode). L'arrêt se fait au document, avant la phase de bulle de `window`.
  useEffect(() => {
    const garder = (e: KeyboardEvent) => {
      if (flecheReserveeAuChamp(e.code, e.target as HTMLElement | null)) e.stopPropagation();
    };
    document.addEventListener("keydown", garder);
    return () => document.removeEventListener("keydown", garder);
  }, []);

  // Le site derrière ne doit plus défiler tant que la vue 3D est ouverte.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Dialogue modal : le reste de la page devient inerte (sinon Tab part dans la navbar ou le panier
  // masqués), le focus entre sur le dialogue et revient où il était à la fermeture.
  useEffect(() => {
    const racine = rootRef.current;
    const precedent = document.activeElement as HTMLElement | null;
    const rendus: HTMLElement[] = [];
    if (racine) {
      for (const el of Array.from(document.body.children) as HTMLElement[]) {
        if (el === racine || el.contains(racine) || el.inert) continue;
        el.inert = true;
        rendus.push(el);
      }
    }
    racine?.focus({ preventScroll: true });
    return () => {
      rendus.forEach((el) => { el.inert = false; });
      if (precedent?.isConnected) precedent.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const data = fetch("/agroparc/scene.json")
      .then((r) => { if (!r.ok) throw new Error(`scene.json ${r.status}`); return r.json() as Promise<SceneData>; });
    Promise.all([data, fetchCachettes(), fetchDecor()])
      .then(([d, cachettes, decor]) => { if (!cancelled) setScene({ data: decor ? { ...d, decor } : d, cachettes }); })
      .catch((e: Error) => { if (!cancelled) setError(`Impossible de charger la carte (${e.message}).`); });
    fetchPdj().then((d) => { if (!cancelled) setPdj(d); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    // En arène, c'est lib/fps/jeu.ts qui dessine : la vue aérienne est détruite puis recréée à la sortie.
    if (!scene || enArene || enRocket || enBaston || !canvasRef.current || !labelsRef.current) return;
    let handle: SceneHandle | null = null;
    let cancelled = false;
    import("@/lib/agroparc3d/scene")
      .then(({ createAgroparcScene }) => {
        if (cancelled || !canvasRef.current || !labelsRef.current) return;
        const journal = (tag: string, text: string) => {
          const now = new Date();
          const time = [now.getHours(), now.getMinutes(), now.getSeconds()].map((n) => String(n).padStart(2, "0")).join(":");
          setEvents((evs) => [...evs, { id: now.getTime() + Math.random(), time, tag, text }].slice(-3));
        };
        handle = createAgroparcScene(canvasRef.current, labelsRef.current, scene.data, {
          onSelect: (poi) => { setSelected(poi); setAreneOuverte(false); setRocketOuvert(false); },
          onEvent: journal,
          onApercu: setBandeau,
          onTigre: (c) => {
            journal("TIGRE", `Tigre débusqué, cachette ${c.palier}, +${c.points}`);
            setGain({ id: Date.now(), points: c.points });
            surTigreRef.current?.(c);
          },
        }, { cachettes: scene.cachettes, modeInitial: modeInitialRef.current });
        handleRef.current = handle;
        setReady(true);
      })
      .catch((e: Error) => setError(`Le rendu 3D n'a pas pu démarrer (${e.message}). WebGL est-il activé ?`));
    return () => { cancelled = true; handle?.dispose(); handleRef.current = null; };
  }, [scene, enArene, enRocket, cleCanvas]);

  // Partie FPS sur le canvas neuf ; three et le jeu ne sont chargés qu'à la première entrée.
  useEffect(() => {
    if (!enArene || !scene || !canvasRef.current) return;
    const canvas = canvasRef.current;
    let jeu: JeuHandle | null = null;
    let annule = false;
    import("@/lib/fps/jeu")
      .then(({ lancerJeu }) => {
        const client = arene.clientRef.current;
        if (annule) return;
        if (!client) { quitterRef.current(); abandonnerZombiesRef.current(); return; }
        jeu = lancerJeu(canvas, scene.data, client, equipementRef.current, {
          hud: setHud,
          evenement: arene.pousserEvenement,
          sortir: () => quitterRef.current(),
          erreur: (texte) => setMessage({ id: Date.now(), texte }),
        }, { mode: modeJeuRef.current, ...(modeJeuRef.current === "br" && spectateurJeuRef.current ? { spectateur: true } : {}) });
        jeuRef.current = jeu;
        jeu.sensibilite(sensibiliteRef.current);
        jeu.accroupiBascule(accroupiBasculeRef.current);
        jeu.voix.mode(reglagesVoixRef.current.mode);
        // Battle Royale : le jeu choisit les connexions (voisins en vie, ou spectateurs entre eux), jamais 50 connexions WebRTC par client
        if (reglagesVoixRef.current.actif) activerVoix(jeu, reglagesVoixRef.current);
        // le jeu n'a pas vu le « bienvenue » : pseudos, couleurs et phase du match
        jeu.recevoir({ t: "presence", joueurs: arene.joueursRef.current });
        if (arene.matchRef.current) jeu.recevoir({ t: "match", match: arene.matchRef.current, classement: [] });
        // Battle Royale : le dernier état de la partie (avion, zone), émis avant que le jeu existe ; le butin et l'inventaire suivent `rejoindre`
        const brEtat = areneRef.current.br;
        if (modeJeuRef.current === "br" && brEtat) jeu.recevoir({ t: "br", etat: brEtat });
      })
      .catch((e: Error) => {
        setMessage({ id: Date.now(), texte: `L'arène n'a pas pu démarrer (${e.message}). WebGL est-il activé ?` });
        quitterRef.current();
        abandonnerZombiesRef.current();
      });
    return () => {
      annule = true;
      jeu?.dispose();
      if (jeuRef.current === jeu) jeuRef.current = null;
      setHud(null);
      setHudForce(null);
    };
    // `arene` change à chaque rendu : seules ses refs et son callback stable servent ici
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enArene, scene, cleCanvas]);

  // Partie de La Baston du Midi sur le canvas neuf : three et le jeu ne sont chargés qu'au lancement.
  useEffect(() => {
    const debut = debutBastonRef.current;
    if (!enBaston || !canvasRef.current || (!debut && !lancementBastonRef.current)) return;
    const canvas = canvasRef.current;
    const lancement = lancementBastonRef.current;
    let jeu: JeuBastonHandle | null = null;
    let annule = false, raf = 0;
    let stats: (() => StatsReseauBaston) | null = null;
    let nettoyerReseau = () => {};
    Promise.all([import("@/lib/baston/jeu"), debut ? import("@/lib/baston/reseau/jeu-en-ligne") : Promise.resolve(null)])
      .then(([{ creerJeuBaston }, ligne]) => {
        if (annule) return;
        if (debut && ligne) {
          // en ligne : le monde vient de la prédiction, les entrées partent par la socket du salon
          const salon = salonBastonRef.current;
          const moi = salon.etat.moi ?? -1;
          const source = ligne.creerSourceEnLigne({ debut, moi, delai: RESEAU_BASTON.delaiDefaut, lien: { envoyerTrame: (t) => salonBastonRef.current.envoyerTrame(t) } });
          salon.brancher(source);
          const noms: Record<number, string> = {};
          for (const j of salon.etat.salon?.joueurs ?? []) { const p = debut.ports[j.id]; if (p !== undefined) noms[p] = j.nom; }
          jeu = creerJeuBaston(canvas, { config: debut.config, graine: debut.graine, portLocal: source.port, reglages: reglagesBastonRef.current, noms, enLigne: { source } });
          stats = () => { const s = source.stats(); return { etat: salonBastonRef.current.etat.connexion, ping: s.ping, rollbacks: s.rollbacks }; };
          if (process.env.NODE_ENV !== "production") {
            window.__bastonReseau = {
              stats: () => ({ ...source.stats(), connexion: salonBastonRef.current.etat.connexion }),
              latence: (ms) => salonBastonRef.current.latence(ms),
              couper: () => salonBastonRef.current.couper(),
            };
          }
          nettoyerReseau = () => { salonBastonRef.current.brancher(null); if (process.env.NODE_ENV !== "production") delete window.__bastonReseau; };
        } else if (lancement) {
          jeu = creerJeuBaston(canvas, {
            config: lancement.config, graine: lancement.graine, reglages: reglagesBastonRef.current, hitboxes: false,
            noms: { 0: configBaston.pseudo || "Toi" },
          });
        } else return;
        jeuBastonRef.current = jeu;
        let k = 0;
        const boucle = () => {
          if (annule || !jeu) return;
          setHudBaston(jeu.hud());
          if (stats && k++ % 15 === 0) setReseauBaston(stats());
          raf = requestAnimationFrame(boucle);
        };
        raf = requestAnimationFrame(boucle);
        const taille = () => jeu?.redimensionner(canvas.clientWidth, canvas.clientHeight);
        taille();
        window.addEventListener("resize", taille);
        const ancien = jeu.detruire;
        jeu.detruire = () => { window.removeEventListener("resize", taille); ancien(); };
      })
      .catch((e: Error) => {
        if (annule) return;
        setErreurBaston(`La Baston du Midi n'a pas pu démarrer (${e.message}). WebGL est-il activé ?`);
        setEnBaston(false);
        setBastonOuvert(true);
      });
    return () => {
      annule = true;
      cancelAnimationFrame(raf);
      jeu?.detruire();
      nettoyerReseau();
      if (jeuBastonRef.current === jeu) jeuBastonRef.current = null;
      setHudBaston(null);
      setReseauBaston(null);
    };
    // la config et les noms sont lus au lancement (refs) : seuls le lancement et le canvas comptent
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enBaston, cleCanvas]);

  // Baston EN LIGNE : chaque `debut` (premier match, revanche, reprise) relance le jeu sur un canvas neuf ; plus de match (salon quitté,
  // fermé, connexion perdue) : retour au panneau.
  const debutBaston = salonBaston.etat.debut;
  useEffect(() => {
    if (!ligneBastonActif) return;
    if (debutBaston && monPortBaston(salonBaston.etat) !== null && debutBaston.numero !== debutBastonRef.current?.numero) {
      debutBastonRef.current = debutBaston;
      lancementBastonRef.current = null;
      setErreurBaston(null);
      setBastonOuvert(false);
      setCleCanvas((k) => k + 1);
      setEnBaston(true);
    } else if (!debutBaston && debutBastonRef.current) {
      debutBastonRef.current = null;
      if (enBastonRef.current) { setCleCanvas((k) => k + 1); setEnBaston(false); setBastonOuvert(true); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debutBaston, ligneBastonActif]);

  // Partie de Rocket Muche sur le canvas neuf : three et le jeu ne sont chargés qu'au lancement (jamais dans le premier chargement du menu).
  useEffect(() => {
    if (!enRocket || !scene || !canvasRef.current) return;
    const canvas = canvasRef.current;
    let jeu: JeuRocketHandle | null = null;
    let annule = false;
    import("@/lib/rocket/jeu")
      .then(({ creerJeuRocket }) => {
        if (annule) return;
        const salon = salonRocketRef.current;
        const debut = enRocketLigneRef.current ? debutRocketRef.current : null;
        const client = salon.clientRef.current;
        jeu = creerJeuRocket(canvas, scene.data, {
          config: configLanceeRef.current,
          reglages: reglagesRocketRef.current,
          hud: (h) => { if (!annule) setHudRocket(h); },
          sortir: () => { if (!annule) quitterRocketRef.current(); },
          erreur: (texte) => { if (!annule) { setErreurRocket(texte); quitterRocketRef.current(); } },
          // partie EN LIGNE : le jeu écoute lui-même le client (instantanés, événements, secondes `debut`), le HUD réseau remonte par `hudReseau`
          ...(debut && client ? {
            enLigne: {
              client,
              debut,
              snapEnAttente: salon.prendreSnap(),
              sansRendu: sansRenduActif(stockageNavigateur(), process.env.NODE_ENV === "production"),
              hudReseau: (h: HudReseau) => { if (!annule) setHudReseauRocket(h); },
            },
          } : {}),
        });
        jeuRocketRef.current = jeu;
      })
      .catch((e: Error) => {
        if (annule) return;
        setErreurRocket(`Rocket Muche n'a pas pu démarrer (${e.message}). WebGL est-il activé ?`);
        quitterRocketRef.current();
      });
    return () => {
      annule = true;
      jeu?.dispose();
      if (jeuRocketRef.current === jeu) jeuRocketRef.current = null;
      setHudRocket(null);
      setHudReseauRocket(null);
    };
  }, [enRocket, scene, cleCanvas]);

  // Rocket Muche EN LIGNE : le match démarre à la réception de `debut` (il ne se relance pas à une seconde `debut`, revanche ou reprise : le jeu
  // la traite lui-même) ; il s'arrête quand le serveur renvoie le salon à l'état « salon » ou le ferme (retour au salon de l'hôte, salon expiré).
  const debutEnLigne = salonRocket.etat.debut;
  useEffect(() => {
    if (!ligneActif || !scene) return;
    if (debutEnLigne && !enRocketRef.current) lancerRocketEnLigne(debutEnLigne);
    else if (!debutEnLigne && enRocketRef.current && enRocketLigneRef.current) {
      // pas de message `quitter` : on reste dans le salon (retour au salon) ou il n'existe plus
      enRocketLigneRef.current = false;
      debutRocketRef.current = null;
      setCleCanvas((k) => k + 1);
      setEnRocket(false);
      setRocketOuvert(true);
    }
    // `lancerRocketEnLigne` se recrée à chaque rendu : seuls le `debut` reçu et l'état de la vue comptent ici
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debutEnLigne, ligneActif, scene]);

  // Aperçu par mode : le panneau « Arène » ouvert, la vue montre la carte du mode coché (transition de caméra) avec les joueurs EN DIRECT
  // s'il y a une partie, sinon une simulation (faux joueurs). Panneau fermé : le chemin historique (joueurs de l'arène seulement).
  useEffect(() => {
    if (enArene || enRocket || enBaston || !ready) return;
    const h = handleRef.current;
    if (!h) return;
    h.apercu.actif(apercuActif);
    h.apercu.mode(modeAffiche);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enArene, enRocket, enBaston, ready, cleCanvas, apercuActif, modeAffiche]);

  useEffect(() => {
    if (enArene || enRocket || enBaston || !ready) return;
    if (!apercuActif) {
      // chemin historique : joueurs en jeu de l'arène (marqueur à leur couleur + pseudo)
      const maj = () => {
        const h = handleRef.current;
        if (!h) return;
        const liste: JoueurAerien[] = [];
        // le serveur n'envoie plus d'instantané quand personne ne joue : au-delà de 2 s, plus personne
        if (Date.now() - arene.snapTRef.current < 2000) {
          for (const e of arene.snapRef.current) {
            const j = arene.joueursRef.current.find((x) => x.id === e.id);
            if (e.vivant && j?.enJeu) liste.push({ id: j.id, pseudo: j.pseudo, couleur: j.couleur, p: e.p });
          }
        }
        h.joueurs(liste);
      };
      maj();
      const i = setInterval(maj, 250);
      return () => { clearInterval(i); handleRef.current?.joueurs([]); };
    }
    // aperçu : le direct est envoyé à la scène seulement quand un nouveau paquet est arrivé
    let dernier = -1, vide = false;
    const maj = () => {
      const h = handleRef.current;
      if (!h) return;
      const a = areneRef.current;
      const connecte = a.etat === "ouvert";
      let direct: ApercuDirect | null = null;
      if (connecte && modeAffiche === a.mode) {
        if (modeAffiche === "arene") {
          const t = a.snapTRef.current;
          if (t === dernier && !vide) return;
          dernier = t; vide = false;
          const joueurs: JoueurAerien[] = [];
          if (Date.now() - t < 2000) {
            for (const e of a.snapRef.current) {
              const j = a.joueursRef.current.find((x) => x.id === e.id);
              if (e.vivant && j?.enJeu) joueurs.push({ id: j.id, pseudo: j.pseudo, couleur: j.couleur, p: e.p });
            }
          }
          direct = { mode: "arene", joueurs, tigres: [], recuT: t, decalageServeurMs: 0 };
        } else {
          const d = a.apercuRef.current;
          if (d && d.mode === modeAffiche) {
            if (a.apercuTRef.current === dernier && !vide) {
              // les fenêtres suivent `zombies{etat}`, plus rarement que l'aperçu
              if (modeAffiche === "zombies") d.fenetres = a.zombies?.fenetres;
              return;
            }
            dernier = a.apercuTRef.current; vide = false;
            if (modeAffiche === "zombies") d.fenetres = a.zombies?.fenetres;
            direct = d;
          }
        }
      }
      if (!direct) { if (vide) return; vide = true; dernier = -1; }
      h.apercu.direct(direct);
      // une partie est en cours (d'après `salons`) mais aucun aperçu n'arrive : serveur d'avant
      const s = a.salons;
      const enCours = modeAffiche === "zombies" ? s?.zombies.phase === "manche" || s?.zombies.phase === "pause"
        : modeAffiche === "br" ? (s?.parties ?? []).some((p) => p.phase === "vol" || p.phase === "jeu") || s?.br?.phase === "vol" || s?.br?.phase === "jeu"
        : false;
      h.apercu.partieEnCours(!!enCours);
    };
    maj();
    const i = setInterval(maj, 100);
    return () => { clearInterval(i); handleRef.current?.apercu.direct(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enArene, enRocket, enBaston, ready, cleCanvas, apercuActif, modeAffiche]);

  // Le message du classement s'efface après 6 s.
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(t);
  }, [message]);

  // Le gain affiché à côté du score s'efface après 2,5 s.
  useEffect(() => {
    if (!gain) return;
    const t = setTimeout(() => setGain(null), 2500);
    return () => clearTimeout(t);
  }, [gain]);

  // Crochet de développement : cachette courante, débusquer, placer, viser (captures et vérifications).
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !ready || !scene) return;
    window.__palantir = {
      cachette: () => handleRef.current?.chasse?.cachette() ?? null,
      debusquer: () => handleRef.current?.chasse?.debusquer() ?? null,
      cachettes: () => scene.cachettes.length,
      placer: (i) => {
        const c = scene.cachettes[Math.max(0, Math.min(scene.cachettes.length - 1, Math.round(i)))];
        if (c) handleRef.current?.chasse?.placer(c);
        return c ?? null;
      },
      viser: (distance) => handleRef.current?.chasse?.viser(distance),
      cadrer: (x, z, distance) => handleRef.current?.cadrer(x, z, distance),
      couches: (etat) => handleRef.current?.couches(etat),
      ecran: () => handleRef.current?.chasse?.ecran() ?? null,
      apercu: () => handleRef.current?.apercu.etat() ?? null,
      apercuGraine: (n) => handleRef.current?.apercu.graine(n),
      apercuAvancer: (s) => handleRef.current?.apercu.avancer(s),
    };
    return () => { delete window.__palantir; };
  }, [ready, scene]);

  // Crochet de développement de l'arène : état, entrer, téléporter, forcer un tir (joueur ou tigre), changer de slot, monter en voiture,
  // killcam, monde, tigres et avion, lancer le sort (tests bout à bout et captures).
  const dev = useRef({ arene, hud, enArene, equipement });
  dev.current = { arene, hud, enArene, equipement };
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    window.__arene = {
      etat: () => ({
        connexion: dev.current.arene.etat, monId: dev.current.arene.monId, joueurs: dev.current.arene.joueurs,
        match: dev.current.arene.match, enArene: dev.current.enArene, hud: dev.current.hud, equipement: dev.current.equipement,
        jeu: jeuRef.current?.debug.etat() ?? null,
        mode: dev.current.arene.mode, modeVoulu: dev.current.arene.modeVoulu, salons: dev.current.arene.salons, zombies: dev.current.arene.zombies,
        // (v11) partie où je suis (`ar1`, `z2`, `br1`…) et, en arène pleine, l'arène proposée à la place
        partie: dev.current.arene.partie, alternativeArene: dev.current.arene.alternativeArene,
        argent: dev.current.arene.argent,
        // Battle Royale : phase, effectif, zone et avion du dernier `br{etat}`, statistiques, et l'état du jeu local (phase du vol, hauteur, butin proche)
        br: {
          phase: dev.current.arene.br?.phase ?? null, vivants: dev.current.arene.br?.vivants ?? 0, total: dev.current.arene.br?.total ?? 0,
          zone: dev.current.arene.br?.zone ?? null, avion: dev.current.arene.br?.avion ?? null, etat: dev.current.arene.br ?? null,
          statsBr: dev.current.arene.statsBr ?? null, partie: dev.current.arene.partie,
          jeuBr: jeuRef.current?.br?.() ?? null,
          vol: (jeuRef.current?.debug.etat().vol as Record<string, unknown> | null | undefined) ?? null,
          butin: (jeuRef.current?.debug.etat().butin as Record<string, unknown> | null | undefined) ?? null,
        },
      }),
      // une arme seule (v1) la range dans son slot par catégorie ; un équipement règle les deux ; sans argument, l'équipement mémorisé.
      // `{ mode: "zombies" }` : ouvre le lobby des zombies (le jeu se monte seul à l'admission, `lancerZombies` lance la partie) ; sans mode : l'arène.
      entrer: (a) => {
        const eq = dev.current.equipement;
        const mode = typeof a === "object" && a?.mode ? a.mode : "arene";
        if (mode === "zombies") { ouvrirZombiesRef.current(); return; }
        if (mode === "br") { ouvrirBrRef.current(); return; }
        if (typeof a === "string") {
          if (estPrincipale(a)) choisirEquipementRef.current(a, eq.secondaire);
          else if (estSecondaire(a)) choisirEquipementRef.current(eq.principale, a);
        } else if (a) {
          choisirEquipementRef.current(a.principale ?? eq.principale, a.secondaire ?? eq.secondaire, a.melee ?? eq.melee ?? "couteau");
        }
        // venant du lobby des zombies ou du Battle Royale : on redemande d'abord l'arène (la salle change, puis l'entrée part)
        if (dev.current.arene.mode !== "arene") {
          choisirModeRef.current("arene");
          let essais = 0;
          const attente = setInterval(() => {
            if (dev.current.arene.mode === "arene" && dev.current.arene.monId) { clearInterval(attente); entrerRef.current(); }
            else if (++essais > 60) clearInterval(attente);
          }, 100);
          return;
        }
        entrerRef.current();
      },
      lancerZombies: () => lancerZombiesRef.current(),
      lancerBr: (difficulte, bots) => lancerBrRef.current(difficulte, bots),
      regarderBr: (id) => regarderBrRef.current(id ?? null),
      creerPartieBr: () => creerPartieBrRef.current(),
      creerPartie: (m, reglages) => creerPartieRef.current(m, reglages),
      rejoindrePartie: (m, id) => rejoindrePartieRef.current(m, id),
      // un appui bref sur saut (sans pointer lock) : quitte l'avion, puis ouvre le parachute s'il est répété une seconde plus tard
      sauter: () => {
        const j = jeuRef.current;
        if (!j) return;
        j.debug.touche("Space", true);
        setTimeout(() => j.debug.touche("Space", false), 120);
      },
      quitter: () => quitterRef.current(),
      teleporter: (p) => jeuRef.current?.debug.teleporter(p),
      regarder: (lacet, tangage) => jeuRef.current?.debug.regarder(lacet, tangage),
      tirerVers: (id) => jeuRef.current?.debug.tirerVers(id) ?? false,
      touche: (code, appuyee) => jeuRef.current?.debug.touche(code, appuyee),
      slot: (s) => jeuRef.current?.debug.slot(s),
      monter: (id) => jeuRef.current?.debug.monter(id),
      killcam: () => jeuRef.current?.debug.killcam() ?? null,
      monde: () => jeuRef.current?.debug.monde() ?? null,
      tigres: (mesures) => jeuRef.current?.debug.tigres(mesures) ?? null,
      invoquer: () => jeuRef.current?.debug.invoquer() ?? false,
      tuerZombie: (id, o) => jeuRef.current?.debug.tuerZombie(id, o) ?? false,
      simuler: (m) => jeuRef.current?.debug.simuler(m),
      essayerArme: (arme, ameliore) => jeuRef.current?.debug.essayerArme?.(arme, ameliore) ?? false,
      effetArme: (genre, points) => jeuRef.current?.debug.effetArme?.(genre, points),
      secret: () => jeuRef.current?.debug.secret?.() ?? null,
      eclair: (p, dansS) => jeuRef.current?.debug.eclair(p, dansS) ?? false,
      ambianceTruck: (on) => jeuRef.current?.debug.ambianceTruck(on) ?? false,
      // (v11) suspension de la partie de zombies, comme le bouton du menu pause ; l'état gelé se lit dans `etat().jeu.gele`
      pauseZ: (actif) => jeuRef.current?.pauseZ?.(actif),
      // menu de développement : même message que le panneau (sans argument : redemande l'état) ; les règles se lisent dans `etat().jeu`
      reglesDev: (msg) => jeuRef.current?.reglesDev?.(msg),
      forcerHud: (partiel) => setHudForce(partiel ? { ...partiel } : null),
      voix: (mode) => {
        const j = jeuRef.current;
        if (!j) return Promise.resolve("indisponible");
        if (mode === null) { j.voix.desactiver(); return Promise.resolve("ok"); }
        j.voix.mode(mode);
        return j.voix.activer();
      },
      etatVoix: () => jeuRef.current?.debug.voix() ?? null,
    };
    return () => { delete window.__arene; };
  }, []);
  const entrerRef = useRef(entrerArene);
  entrerRef.current = entrerArene;
  const choisirModeRef = useRef(choisirMode);
  choisirModeRef.current = choisirMode;
  const lancerZombiesRef = useRef(lancerZombies);
  lancerZombiesRef.current = lancerZombies;
  const lancerBrRef = useRef(lancerBr);
  lancerBrRef.current = lancerBr;
  const regarderBrRef = useRef(regarderBr);
  regarderBrRef.current = regarderBr;
  const creerPartieBrRef = useRef(creerPartieBr);
  creerPartieBrRef.current = creerPartieBr;
  const creerPartieRef = useRef(creerPartie);
  creerPartieRef.current = creerPartie;
  const rejoindrePartieRef = useRef(rejoindrePartie);
  rejoindrePartieRef.current = rejoindrePartie;
  /** dev : ouvre le lobby des zombies et y demande la salle (le panneau reste ouvert : le jeu se monte à l'admission) */
  const ouvrirZombiesRef = useRef(() => {});
  ouvrirZombiesRef.current = () => { setSelected(null); setAreneOuverte(true); choisirMode("zombies"); };
  /** dev : ouvre le lobby du Battle Royale et y demande la salle (le jeu se monte à l'admission, `lancerBr` lance la partie) */
  const ouvrirBrRef = useRef(() => {});
  ouvrirBrRef.current = () => { setSelected(null); setAreneOuverte(true); choisirMode("br"); };
  const choisirEquipementRef = useRef(choisirEquipement);
  choisirEquipementRef.current = choisirEquipement;

  // Scène de la mini-map et de la grande carte : en zombies, la copie aux pièces synthétiques (même fonction que le jeu), restreinte à ses bornes ;
  // en Battle Royale, celle de la carte BR (`modeCarte: "br"` : la carte garde la zone de l'arène, ses 20 bâtiments creux y sont dessinés).
  const sceneHud = useMemo(() => {
    if (!scene) return null;
    if (!enArene) return scene.data;
    if (modeJeuRef.current === "zombies") return donneesZombies(scene.data).data;
    if (modeJeuRef.current === "br") return donneesBr(scene.data).data;
    return scene.data;
  }, [scene, enArene]);

  // Plat du jour du POI cliqué (+ carte permanente en dépliant), ou statut + carte quand il n'en a pas.
  const chargement = !ready || !!error;
  const etat = selected ? etatRestaurant(selected, pdj, new Date().toLocaleDateString("en-CA")) : null;

  return (
    <div ref={rootRef} tabIndex={-1} className={`${styles.root} ${display.variable} ${mono.variable}`} role="dialog" aria-modal="true" aria-label="Agroparc en 3D" data-arene={enArene || enRocket || enBaston ? "actif" : undefined}>
      <canvas key={cleCanvas} ref={canvasRef} className={styles.canvas} />
      <div ref={labelsRef} className={styles.labels} />
      {!enArene && !enRocket && !enBaston && <div className={styles.vignette} />}

      {/* Tant que l'écran de chargement / d'erreur recouvre le HUD, ses boutons ne sont pas atteignables au clavier. */}
      {!enArene && !enRocket && !enBaston && (<>
      <header className={`${styles.hud} ${styles.hudTl}`} inert={chargement}>
        <h1 className={styles.title}>Agroporc x Palantir</h1>
        <p className={styles.score} aria-live="polite">
          <span><b>{partie.score}</b> pts</span>
          <span>{partie.tigres} {partie.tigres > 1 ? "tigres trouvés" : "tigre trouvé"}</span>
          {gain && <span key={gain.id} className={styles.gain}>+{gain.points}</span>}
        </p>
        <div className={styles.actions}>
          {partie.score > 0 && (
            <EnregistrerScore
              score={partie.score}
              tigres={partie.tigres}
              surEnregistre={(rang) => {
                setMessage({ id: Date.now(), texte: messageEnregistre(rang) });
                remettreAZero?.();
                setVersionClassement((v) => v + 1);
                ouvrirClassement(true);
              }}
              surEchec={() => setMessage({ id: Date.now(), texte: CLASSEMENT_INDISPONIBLE })}
            />
          )}
          <button type="button" className={styles.action} aria-expanded={classementOuvert && !selected && !areneOuverte && !rocketOuvert} onClick={() => { setAreneOuverte(false); setRocketOuvert(false); ouvrirClassement(!(classementOuvert && !selected && !areneOuverte && !rocketOuvert)); }}>
            Classement
          </button>
          <button type="button" className={styles.action} aria-expanded={areneOuverte} onClick={() => { setRocketOuvert(false); basculerPanneauArene(); }}>
            Arène{arene.etat === "ouvert" && arene.joueurs.length > 0 && ` · ${arene.joueurs.length} en ligne`}
          </button>
          <button
            type="button"
            className={styles.action}
            aria-expanded={rocketOuvert}
            disabled={tactile && !manette}
            title={tactile && !manette ? "Rocket Muche se joue au clavier ou à la manette" : "Football en voitures-fusées sur le Parking Sud, contre des bots ou en ligne"}
            onClick={basculerPanneauRocket}
          >
            Rocket Muche
          </button>
          <button
            type="button"
            className={styles.action}
            aria-expanded={bastonOuvert}
            disabled={tactile && !manette}
            title={tactile && !manette ? "La Baston du Midi se joue au clavier ou à la manette" : "Combat de plateforme façon Melee, persos au thème du site"}
            onClick={basculerPanneauBaston}
          >
            La Baston du Midi
          </button>
        </div>
        {message && <p key={message.id} className={styles.message} role="status">{message.texte}</p>}
      </header>

      {/* Sortie toujours atteignable : hors des blocs inertes, au-dessus de l'écran de chargement ou d'erreur. */}
      {onClose && (
        <button type="button" className={styles.sortie} onClick={onClose}>
          <span aria-hidden="true">←</span> Retour au site
        </button>
      )}
      </>)}

      {!enArene && !enRocket && !enBaston && (<>
      <div className={`${styles.hud} ${styles.hudBl}`} inert={chargement}>
        {bandeau && <BadgeApercu bandeau={bandeau} />}
        {!(bandeau && bandeau.mode !== "arene") && (
          <div className={styles.legend}>
            <span className={styles.kHome}>CBA</span>
            <span className={styles.kResto}>Restaurants PDJ</span>
            <span className={styles.kBat}>Bâtiments IGN</span>
          </div>
        )}
        <div className={styles.hint}>
          Glisser : pivoter · Clic droit ou deux doigts : déplacer · Molette : zoom · Flèches : déplacer · {(bandeau?.mode ?? "arene") === "arene" && "Clic sur un restaurant : plat du jour et carte · "}<b>Échap</b> ou <b>Retour au site</b> pour revenir
        </div>
        <div className={styles.ctl}>
          <button type="button" onClick={() => handleRef.current?.spin(1)} aria-label="Pivoter vers la gauche">↺ Pivoter</button>
          <button type="button" onClick={() => handleRef.current?.spin(-1)} aria-label="Pivoter vers la droite">Pivoter ↻</button>
          <button type="button" onClick={() => { setSelected(null); handleRef.current?.recenter(); }}>Recentrer</button>
        </div>
      </div>

      <div className={`${styles.hud} ${styles.hudBr}`}>
        <div className={styles.date}>{pdj?.date ? `Menus du ${fmtDate(pdj.date)}` : "Menus indisponibles"}</div>
        <div className={styles.log}>
          {events.map((e) => (
            <div key={e.id}>{e.time} {e.text}<b>{e.tag}</b></div>
          ))}
        </div>
      </div>
      </>)}

      {/* Un seul panneau à droite : le restaurant choisi passe devant le classement, qui reste ouvert derrière. Le choix du mode est posé en tête du
          lobby du mode CONFIRMÉ par le serveur (la carte cochée est celle qui est demandée). */}
      {!enArene && !enRocket && !enBaston && areneOuverte && !selected && (() => {
        const choixMode = <ChoixMode mode={arene.modeVoulu} salons={arene.salons} surChoisir={choisirMode} desactive={arene.etat !== "ouvert"} indisponibles={tactile ? ["zombies", "br"] : []} />;
        const pseudoParDefaut = !pseudoSaisi.trim() || pseudoSaisi.trim() === "Agent";
        const { listes, parallele } = listesDepuisSalons(arene.salons);
        return arene.mode === "br" ? (
          <LobbyBR
            etat={arene.etat}
            monId={arene.monId}
            partie={arene.br ?? null}
            salonBr={arene.salons?.parties?.find((p) => p.id === arene.partie) ?? arene.salons?.br ?? null}
            parties={arene.salons?.parties || parallele ? listes.br : null}
            partieActuelle={arene.partie}
            surRejoindrePartie={(id) => rejoindrePartie("br", id)}
            surRegarder={regarderBr}
            surCreerPartie={creerPartieBr}
            statsBr={arene.statsBr ?? null}
            surDemanderStats={arene.demanderStatsBr}
            pseudo={pseudoSaisi}
            surPseudo={saisirPseudo}
            touches={touches}
            reglagesHud={reglagesHud}
            surReglagesHud={setReglagesHud}
            surLancer={lancerBr}
            surFermer={() => setAreneOuverte(false)}
            erreur={arene.erreur}
            tactile={tactile}
            pseudoParDefaut={pseudoParDefaut}
            choixMode={choixMode}
          />
        ) : arene.mode === "zombies" ? (
          <LobbyZombies
            etat={arene.etat}
            monId={arene.monId}
            partie={arene.zombies}
            pseudo={pseudoSaisi}
            surPseudo={saisirPseudo}
            touches={touches}
            reglagesHud={reglagesHud}
            surReglagesHud={setReglagesHud}
            surLancer={lancerZombies}
            surFermer={() => setAreneOuverte(false)}
            erreur={arene.erreur}
            tactile={tactile}
            pseudoParDefaut={pseudoParDefaut}
            choixMode={choixMode}
            parties={parallele ? listes.zombies : null}
            partieActuelle={arene.partie}
            surRejoindrePartie={(id) => rejoindrePartie("zombies", id)}
            surCreerPartie={() => creerPartie("zombies")}
            enPause={arene.enPauseZ}
          />
        ) : (
          <Arene
            etat={arene.etat}
            monId={arene.monId}
            joueurs={arene.joueurs}
            match={arene.match}
            pseudo={pseudoSaisi}
            surPseudo={saisirPseudo}
            equipement={equipement}
            surEquipement={choisirEquipement}
            touches={touches}
            reglagesHud={reglagesHud}
            surReglagesHud={setReglagesHud}
            surEntrer={entrerArene}
            surFermer={() => setAreneOuverte(false)}
            erreur={arene.erreur}
            tactile={tactile}
            pseudoParDefaut={pseudoParDefaut}
            choixMode={choixMode}
            parties={parallele ? listes.arene : null}
            partieActuelle={arene.partie ?? (parallele ? PARTIE_HALL : null)}
            surRejoindrePartie={(id) => rejoindrePartie("arene", id)}
            surCreerPartie={(reglages) => creerPartie("arene", reglages)}
            alternative={arene.alternativeArene}
            reglagesPartie={reglagesDeMaPartie(parallele ? listes.arene : null, arene.partie ?? (parallele ? PARTIE_HALL : null), arene.reglagesArene)}
            reglagesIgnores={arene.reglagesIgnores}
          />
        );
      })()}

      {!enArene && !enRocket && !enBaston && bastonOuvert && !selected && !areneOuverte && (
        <PanneauBaston
          mode={modeBaston}
          surMode={setModeBaston}
          verrouille={auSalonBaston}
          enLigne={(
            <LobbyBastonEnLigne
              etat={salonBaston.etat}
              actions={{
                ...salonBaston.actions,
                creer: (r) => { ecrireConfigLobby(configBaston, stockageNavigateur()); salonBaston.actions.creer(r); },
                rejoindre: (c) => { ecrireConfigLobby(configBaston, stockageNavigateur()); salonBaston.actions.rejoindre(c); },
              }}
              pseudo={configBaston.pseudo}
              surPseudo={(p) => setConfigBaston({ ...configBaston, pseudo: p })}
              perso={configBaston.perso}
              surPerso={(p) => setConfigBaston({ ...configBaston, perso: p })}
              surFermer={() => setBastonOuvert(false)}
              surPrechargement={prechargerBaston}
            />
          )}
        >
          <LobbyBaston
            config={configBaston}
            surConfig={setConfigBaston}
            surLancer={lancerBaston}
            surFermer={() => setBastonOuvert(false)}
            reglages={reglagesBaston}
            surReglages={reglerBaston}
            erreur={erreurBaston}
            surPrechargement={prechargerBaston}
          />
        </PanneauBaston>
      )}

      {enBaston && (<>
        <HudBastonUi hud={hudBaston} />
        {debutBastonRef.current && <HudReseauBaston stats={reseauBaston} />}
        {hudBaston?.pause && hudBaston.phase !== "fin" && (
          <MenuPauseBaston
            enLigne={!!debutBastonRef.current}
            surReprendre={() => jeuBastonRef.current?.pause(false)}
            surQuitter={quitterBaston}
            hitboxes={hitboxesBaston}
            surHitboxes={(on) => { setHitboxesBaston(on); jeuBastonRef.current?.hitboxes(on); }}
            reglages={reglagesBaston}
            surReglages={reglerBaston}
          />
        )}
        {hudBaston?.phase === "fin" && (
          debutBastonRef.current
            ? (
              <FinBaston
                hud={hudBaston}
                surRejouer={salonBaston.actions.revanche}
                surQuitter={quitterBaston}
                enLigne={{
                  votes: salonBaston.etat.salon?.votesRevanche.length ?? 0,
                  joueurs: salonBaston.etat.salon?.joueurs.filter((j) => j.connecte).length ?? 0,
                  aVote: salonBaston.etat.moi !== null && !!salonBaston.etat.salon?.votesRevanche.includes(salonBaston.etat.moi),
                }}
              />
            )
            : <FinBaston hud={hudBaston} surRejouer={() => { lancementBastonRef.current = configBastonPourLancer(configBaston, Math.random()); setCleCanvas((k) => k + 1); }} surQuitter={quitterBaston} />
        )}
      </>)}

      {!enArene && !enRocket && !enBaston && rocketOuvert && !selected && !areneOuverte && (
        <PanneauRocket
          mode={modeRocket}
          surMode={(m) => { setModeRocket(m); ecrireModeRocket(m, stockageNavigateur()); }}
          enLigne={{
            etat: salonRocket.etat,
            // le nom saisi est retenu dès qu'on crée ou rejoint une partie (comme au lancement d'une partie hors ligne)
            actions: {
              ...salonRocket.actions,
              creer: (r) => { ecrireConfig(configRocket, stockageNavigateur()); salonRocket.actions.creer(r); },
              rejoindre: (code, equipe) => { ecrireConfig(configRocket, stockageNavigateur()); salonRocket.actions.rejoindre(code, equipe); },
            },
            nom: configRocket.nomJoueur,
            surNom: (nom) => setConfigRocket((c) => ({ ...c, nomJoueur: nom })),
            reglages: reglagesSalonRocket,
            surReglages: (r) => { setReglagesSalonRocket(r); ecrireReglagesSalon(r, stockageNavigateur()); },
            surFermer: () => setRocketOuvert(false),
            tactile,
            manette,
            erreur: erreurRocket,
            pseudoParDefaut: !configRocket.nomJoueur.trim() || configRocket.nomJoueur.trim() === "Agent",
            surPrechargement: precharger,
            skin: reglagesRocket.skin,
            surSkin: (skin) => reglerRocket({ ...reglagesRocket, skin }),
          }}
        >
          <LobbyRocket
            config={configRocket}
            surConfig={setConfigRocket}
            reglages={reglagesRocket}
            surReglages={reglerRocket}
            surLancer={lancerRocket}
            surFermer={() => setRocketOuvert(false)}
            tactile={tactile}
            manette={manette}
            erreur={erreurRocket}
            pseudoParDefaut={!configRocket.nomJoueur.trim() || configRocket.nomJoueur.trim() === "Agent"}
            surPrechargement={precharger}
          />
        </PanneauRocket>
      )}

      {enRocket && (
        <HudRocketUi
          hud={hudRocket}
          reglages={reglagesRocket}
          surReglages={reglerRocket}
          surReprendre={() => jeuRocketRef.current?.pause(false)}
          surRecommencer={() => jeuRocketRef.current?.recommencer()}
          surQuitter={() => sortirRocket()}
          surQuitterVue={() => sortirRocket(true)}
          surPause={() => jeuRocketRef.current?.pause(true)}
          {...(enRocketLigneRef.current && debutRocketRef.current ? {
            moi: debutRocketRef.current.moi,
            enLigne: {
              reseau: hudReseauRocket,
              // humains encore dans le salon (un joueur parti n'est plus attendu au vote) ; repli sur le `debut` initial avant le premier `salon`
              humains: salonRocket.etat.salon?.joueurs.length ?? debutRocketRef.current.voitures.filter((v) => v.humain).length,
              hote: !!salonRocket.etat.salon?.joueurs.find((j) => j.id === salonRocket.etat.joueur)?.hote,
              surRetourSalon: () => salonRocket.actions.retourSalon(),
            },
          } : {})}
        />
      )}

      {enArene && (
        <HudArene
          hud={hud}
          monId={arene.monId}
          joueurs={arene.joueurs}
          match={arene.match}
          classement={arene.classement}
          fil={arene.fil}
          evenements={arene.evenements}
          derniereMort={arene.derniereMort}
          maintenantServeur={() => arene.clientRef.current?.maintenantServeur() ?? Date.now()}
          sensibilite={sensibilite}
          surSensibilite={regler}
          touches={touches}
          surTouches={reglerTouches}
          pseudo={pseudoSaisi}
          surPseudo={saisirPseudo}
          surReprendre={() => jeuRef.current?.verrouiller()}
          surMenuDev={(ouvert) => jeuRef.current?.menuDev?.(ouvert)}
          surQuitter={quitterArene}
          actionsSansTouche={actionsSansTouche(touches)}
          equipement={equipement}
          surEquipement={choisirEquipement}
          elsa={arene.elsa}
          annonces={arene.annonces}
          sieges={arene.sieges}
          bonus={arene.bonus}
          accroupiBascule={accroupiBascule}
          surAccroupiBascule={reglerAccroupiBascule}
          voix={reglagesVoix}
          surVoix={reglerVoix}
          voixErreur={voixErreur}
          killcamInfo={arene.killcamInfo}
          surPasserKillcam={() => jeuRef.current?.passerKillcam()}
          stats={arene.stats}
          surVueScores={arene.demanderScores}
          live={jeuRef.current?.live ?? LIVE_VIDE}
          radar={radar}
          monstres={monstres}
          zombies={etatZombies}
          br={arene.br ?? null}
          statsBr={arene.statsBr ?? null}
          etatBr={etatBr}
          surRejouer={quitterArene}
          surQuitterVue={quitterEtFermer}
          reglagesHud={reglagesHud}
          surReglagesHud={setReglagesHud}
          degatsAuTueur={arene.degatsAuTueur}
          scene={sceneHud}
          surLancerFrappe={(cible) => jeuRef.current?.lancerFrappe?.(cible)}
          surLancerFumigene={() => jeuRef.current?.lancerFumigene?.()}
          ciblageFrappe={() => jeuRef.current?.ciblageFrappe?.() ?? null}
          surPauseZ={(actif) => jeuRef.current?.pauseZ?.(actif)}
          surReglesDev={(msg) => jeuRef.current?.reglesDev?.(msg)}
        />
      )}

      {!enArene && !enRocket && !enBaston && classementOuvert && !selected && !areneOuverte && !rocketOuvert && (
        <PanneauClassement version={versionClassement} surFermer={() => ouvrirClassement(false)} />
      )}

      {!enArene && !enRocket && !enBaston && selected && etat && (
        <aside className={styles.panel} aria-live="polite">
          <p className={`${styles.eyebrow} ${styles.panelHead}`}>
            <span>{[etat.kind === "plat" ? "Plat du jour" : "Restaurant", pdj?.date && fmtDate(pdj.date, false)].filter(Boolean).join(" · ")}</span>
            <button type="button" className={styles.close} onClick={() => setSelected(null)}>Fermer</button>
          </p>
          <h2>
            {restoParNom(selected.name) && <RestoBadge nom={selected.name} variante="picto" className={styles.panelPicto} />}
            {selected.name}
          </h2>
          <p className={styles.addr}>{selected.addr}</p>
          {etat.kind === "plat" ? (
            <>
              <PlatDuJour plat={etat.plat} mode={mode} />
              {etat.carteSlug && <CarteDepliante key={etat.carteSlug} slug={etat.carteSlug} mode={mode} />}
            </>
          ) : (
            <>
              <p className={styles.empty}>{etat.statut}</p>
              {etat.carteSlug && <CarteMini key={etat.carteSlug} slug={etat.carteSlug} mode={mode} />}
            </>
          )}
        </aside>
      )}

      {chargement && (
        <div className={styles.loading}>
          {error ? (
            <div className={styles.errSortie}>
              <span className={styles.err}>{error}</span>
              <p><b>Échap</b> ou <b>Retour au site</b> pour revenir.</p>
            </div>
          ) : <span>Radiographie en cours</span>}
        </div>
      )}
    </div>
  );
}

/** Plat du jour du panneau ; un plat multi-options (Basilic n'Go, Dubble) montre une jauge par option. */
function PlatDuJour({ plat, mode }: { plat: Plat; mode: Mode }) {
  const variantes = variantesPlat(plat);
  if (variantes.length === 1) return <Variante v={variantes[0]} mode={mode} prix={plat.prix} />;
  return (
    <>
      <p className={styles.eyebrow}>{variantes.length} plats au choix{plat.prix && ` · ${plat.prix}`}</p>
      {variantes.map((v) => (
        <div key={v.plat} className={styles.option}>
          <Variante v={v} mode={mode} />
        </div>
      ))}
    </>
  );
}

function Variante({ v, mode, prix }: { v: VariantePlat; mode: Mode; prix?: string }) {
  const note = noteMode(v, mode);
  const justification = mode === "goulaf" ? v.justification_goulaf ?? v.justification : v.justification;
  return (
    <>
      <p className={styles.plat}>{v.plat}</p>
      <div className={styles.platMeta}>
        {prix && <p className={styles.prix}>{prix}</p>}
        <Jauge note={note} label={MODE_LABEL[mode]} />
      </div>
      {v.nutrition_estimee && (
        <div className={styles.nutri}>
          <span><b>{Math.round(v.nutrition_estimee.calories)}</b> kcal</span>
          <span>P <b>{Math.round(v.nutrition_estimee.proteines_g)}</b> g</span>
          <span>G <b>{Math.round(v.nutrition_estimee.glucides_g)}</b> g</span>
          <span>L <b>{Math.round(v.nutrition_estimee.lipides_g)}</b> g</span>
        </div>
      )}
      {justification && <p className={styles.just}>{justification}</p>}
    </>
  );
}

/** Demi-cercle de rayon 44 centré en (56, 56) dans une boîte 112 × 62. */
const ARC = "M 12 56 A 44 44 0 0 1 100 56";
const ARC_LEN = Math.PI * 44;

/** Jauge en arc : remplie à note/10, colorée du rouge au vert (cf. lib/agroparc3d/jauge.ts). */
function Jauge({ note, label }: { note?: number; label: string }) {
  const style = { "--jauge": couleurNote(note) } as CSSProperties;
  return (
    <div className={styles.jauge} style={style} role="img" aria-label={`Note ${label} : ${fmtNote(note)}`}>
      <svg viewBox="0 0 112 62" aria-hidden="true">
        <path className={styles.jaugeFond} d={ARC} />
        <path className={styles.jaugeArc} d={ARC} style={{ strokeDasharray: `${remplissage(note) * ARC_LEN} ${ARC_LEN}` }} />
      </svg>
      <div className={styles.jaugeVal}><b>{note == null ? "—" : note}</b><span>/10</span></div>
      <div className={styles.jaugeK}>{label}</div>
    </div>
  );
}

/** Version compacte pour les lignes de carte : barre remplie + note, même échelle de couleur. */
function MiniJauge({ note }: { note?: number }) {
  const style = { "--jauge": couleurNote(note) } as CSSProperties;
  return (
    <span className={styles.mini} style={style} role="img" aria-label={`Note ${fmtNote(note)}`}>
      <i><i style={{ width: `${remplissage(note) * 100}%` }} /></i>
      <b>{fmtNote(note)}</b>
    </span>
  );
}

/** Sous le plat du jour : la carte permanente du resto, chargée au premier dépliage. */
function CarteDepliante({ slug, mode }: { slug: string; mode: Mode }) {
  const [ouverte, setOuverte] = useState(false);
  return (
    <div className={styles.depliant}>
      <button type="button" className={styles.depliantBtn} aria-expanded={ouverte} onClick={() => setOuverte((o) => !o)}>
        {ouverte ? "Masquer la carte" : "Voir aussi la carte"}
        <span aria-hidden="true">{ouverte ? "▴" : "▾"}</span>
      </button>
      {ouverte && <CarteMini slug={slug} mode={mode} />}
    </div>
  );
}

/** Cartes déjà demandées pendant la session 3D : un seul fetch par resto, retentable en cas d'échec. */
const cartesCache = new Map<string, Promise<Carte | null>>();

function chargerCarte(slug: string): Promise<Carte | null> {
  let p = cartesCache.get(slug);
  if (!p) {
    p = fetch(`/api/carte?slug=${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Carte | null>) : null))
      .catch(() => null);
    cartesCache.set(slug, p);
    void p.then((c) => { if (c === null) cartesCache.delete(slug); });
  }
  return p;
}

/** Carte permanente en liste compacte : sections puis plats triés par la note du mode courant. */
function CarteMini({ slug, mode }: { slug: string; mode: Mode }) {
  // undefined = chargement en cours, null = indisponible
  const [carte, setCarte] = useState<Carte | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    chargerCarte(slug).then((c) => { if (!cancelled) setCarte(c); });
    return () => { cancelled = true; };
  }, [slug]);

  if (carte === undefined) return <p className={`${styles.empty} ${styles.carteEtat}`}>Chargement de la carte…</p>;
  if (carte === null) return <p className={`${styles.empty} ${styles.carteEtat}`}>Carte indisponible pour le moment.</p>;

  const noteeLe = carte.evaluated_at
    ? new Date(carte.evaluated_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })
    : null;

  return (
    <div className={styles.carte}>
      <p className={styles.eyebrow}>Carte permanente · notes {MODE_LABEL[mode]}{noteeLe && ` · notée le ${noteeLe}`}</p>
      {trierCarte(carte, mode).map((sec) => (
        <section key={sec.nom} className={styles.carteSection}>
          <h3>{sec.nom} <span>{sec.plats.length}</span></h3>
          <ul>
            {sec.plats.map((p, i) => (
              <li key={`${sec.nom}::${p.plat ?? i}`}>
                <span className={styles.carteNom}>{p.plat}</span>
                <span className={styles.carteMeta}>
                  {p.prix && <span>{p.prix}</span>}
                  <MiniJauge note={noteMode(p, mode)} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

declare global {
  interface Window {
    /** Crochet de test de l'arène FPS, présent en développement seulement. */
    __arene?: {
      etat(): Record<string, unknown>;
      /** Entre dans l'arène. Une arme seule la range dans son slot par catégorie ; un équipement règle les deux slots. */
      entrer(equipement?: ArmeFeuId | (Partial<EquipementChoisi> & { mode?: ModeSalle })): void;
      /** Zombies : l'hôte du lobby lance la partie (sans effet pour un autre joueur). */
      lancerZombies(): void;
      /** Battle Royale : l'hôte du lobby renomme le joueur puis lance la partie (sans effet pour un autre joueur). */
      lancerBr(difficulte?: Difficulte, bots?: number): void;
      /** Battle Royale : regarde la partie en cours de ma salle (sans id), ou va dans la partie `id` puis la regarde. */
      regarderBr(id?: string): void;
      /** Battle Royale : crée ma partie (bouton « Créer ma partie »). */
      creerPartieBr(): void;
      /** (v11) Crée ma partie dans le mode `mode` (« Créer ma partie », « Créer une arène »). */
      creerPartie(mode: ModeSalle, reglages?: ReglagesArene): void;
      /** (v11) Va dans la partie `id` du mode `mode` (« Rejoindre » de la liste des parties, « Changer d'arène »). */
      rejoindrePartie(mode: ModeSalle, id: string): void;
      /** Battle Royale : un appui bref sur la touche de saut (quitte l'avion, puis ouvre le parachute au second appui), sans pointer lock. */
      sauter(): void;
      quitter(): void;
      teleporter(p: Vec3): void;
      regarder(lacet: number, tangage: number): void;
      /** Vise le centre du joueur ou du tigre `id` et tire sans dispersion. */
      tirerVers(id: string): boolean;
      /** Appuie (true) ou relâche (false) une touche par son `KeyboardEvent.code`, sans pointer lock. */
      touche(code: string, appuyee: boolean): void;
      /** Change de slot sans clavier. */
      slot(s: Slot): void;
      /** Entre dans le véhicule `id` (téléporte à côté puis envoie `monter`). */
      monter(id: number): void;
      /** État de la killcam (null hors killcam). */
      killcam(): Record<string, unknown> | null;
      /** État du monde dynamique : voitures PNJ, voitures conduisibles, Elsa. */
      monde(): Record<string, unknown> | null;
      /** Tigres interpolés (silhouette de touche comprise), avion en cours, charge du sort, GLB chargé. `mesures` : tigre dessiné mesuré. */
      tigres(mesures?: boolean): Record<string, unknown> | null;
      /** Lance le sort d'invocation comme la touche « invoquer » (false sans charge). */
      invoquer(): boolean;
      /** Zombies : joue côté client la mort désarticulée du tigre `id` (numéro de `z<n>`) avec cette arme, zone, cause, origine (captures). */
      tuerZombie(id: number, o?: Parameters<JeuHandle["debug"]["tuerZombie"]>[1]): boolean;
      /** (v8) Traite un message comme s'il venait du serveur, côté client seulement (captures : Happy hour, Micro-ondes, portes). */
      simuler(m: Parameters<JeuHandle["debug"]["simuler"]>[0]): void;
      /** Zombies (v8) : met cette arme en main côté client seulement, améliorée ou non (captures du modèle, du camouflage, du HUD). */
      essayerArme(arme: Parameters<NonNullable<JeuHandle["debug"]["essayerArme"]>>[0], ameliore?: boolean): boolean;
      /** Zombies (v8) : dessine un arc électrique par ces points, ou une bourrasque de Soufflerie depuis l'œil (captures). */
      effetArme(genre: "arc" | "souffle", points?: [number, number, number][]): void;
      /** (zombies, v8) grand secret : état public, heure des pendules, midi, positions des objets du décor (null hors partie) */
      secret(): Record<string, unknown> | null;
      /** (zombies, v8) la foudre d'une manche du Truck frappera `p` dans `dansS` s, côté client seulement (captures) */
      eclair(p: [number, number, number], dansS?: number): boolean;
      /** (zombies, v8) brouillard et ciel d'une manche du Truck allumés ou levés, côté client seulement (captures) */
      ambianceTruck(on: boolean): boolean;
      pauseZ(actif: boolean): void;
      reglesDev(msg?: Parameters<NonNullable<JeuHandle["reglesDev"]>>[0]): void;
      /** Superpose un état partiel au HUD (base : repos si le jeu n'émet rien) ; `null` rend la main au jeu. */
      forcerHud(partiel: Partial<HudEtat> | null): void;
      /** Active le chat vocal dans ce mode (null : le coupe), comme la case du menu pause. */
      voix(mode: "appuyer" | "ouvert" | null): Promise<string>;
      /** Diagnostic du chat vocal (connexions WebRTC, audibilité, joueurs entendus). */
      etatVoix(): Record<string, unknown> | null;
    };
    /** Crochet de test de la chasse au tigre, présent en développement seulement. */
    __palantir?: {
      cachette(): Cachette | null;
      debusquer(): Cachette | null;
      cachettes(): number;
      /** Pose le tigre dans la cachette de rang i (0 = la plus facile). */
      placer(i: number): Cachette | null;
      viser(distance?: number): void;
      /** Captures : caméra au repos (sans argument) ou sur le point (x, z) à `distance` m, vue figée. */
      cadrer(x?: number, z?: number, distance?: number): void;
      /** Mesures : montre ou cache des couches du décor (chaussee, marquages, places, pelouses, haies, arbres, mobilier, taches, reseau). */
      couches(etat: Record<string, boolean>): void;
      /** Position du tigre à l'écran (px), null s'il est caché ou hors champ. */
      ecran(): { x: number; y: number } | null;
      /** Aperçu par mode : état (mode, décor, transition, caméra, repères, source, modèle), null avant le chargement de la scène. */
      apercu(): import("@/lib/agroparc3d/scene").EtatApercu | null;
      /** Aperçu : recrée la simulation du mode affiché avec la graine `n`. */
      apercuGraine(n: number): void;
      /** Aperçu : avance la simulation du mode affiché de `s` secondes (pas de 1/30 s). */
      apercuAvancer(s: number): void;
    };
  }
}
