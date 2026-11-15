"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { nettoyerPseudo } from "@/lib/baston/lobby";
import type { ClientBaston } from "@/lib/baston/reseau/client";
import type { SourceEnLigne } from "@/lib/baston/reseau/jeu-en-ligne";
import {
  appliquerConnexion, appliquerMessage, ecrireReprise, effacerReprise, etatLobbyInitial, lireReprise, quitterLocalement, type EtatLobbyEnLigne,
} from "@/lib/baston/reseau/lobby-en-ligne";
import type { MessageClient, ReglagesSalle } from "@/lib/baston/reseau/protocole";
import type { IdPerso } from "@/lib/baston/persos/types";

/** Rafraîchissement de la liste des parties ouvertes (ms). */
export const PERIODE_LISTE_MS = 3000;
const PERIODE_VIE_MS = 2000;

export interface ActionsSalonBaston {
  creer(reglages?: Partial<ReglagesSalle>): void;
  rejoindre(code: string): void;
  quitter(): void;
  perso(p: IdPerso): void;
  couleur(c: number): void;
  equipe(e: number): void;
  regler(r: Partial<ReglagesSalle>): void;
  lancer(): void;
  revanche(): void;
  emprunt(): void;
  actualiser(): void;
  reessayer(): void;
}

export interface SalonBaston {
  etat: EtatLobbyEnLigne;
  actions: ActionsSalonBaston;
  /** le jeu en ligne se branche ici : il reçoit les instantanés et les pong, et envoie ses trames d'entrées */
  brancher(source: SourceEnLigne | null): void;
  envoyerTrame(t: Uint8Array): void;
  /** essais : latence ajoutée par sens (ms) et coupure de la socket */
  latence(ms: number): void;
  couper(): void;
}

const stockageSession = (): Storage | null => {
  try { return typeof sessionStorage === "undefined" ? null : sessionStorage; } catch { return null; }
};

/**
 * Colle entre le client réseau et l'interface : connexion tant que `actif`, état du lobby reconstruit message après message (`appliquerMessage`,
 * pur et testé), session mémorisée pour la reprise, liste des parties rafraîchie. Le client (`client.ts`) n'est chargé que par `import()` :
 * rien du réseau n'entre dans le premier chargement de la page.
 */
export function useSalonBaston({ actif, nom, perso }: { actif: boolean; nom: string; perso: IdPerso }): SalonBaston {
  const [etat, setEtat] = useState<EtatLobbyEnLigne>(etatLobbyInitial);
  const etatRef = useRef(etat);
  etatRef.current = etat;
  const nomRef = useRef(nom);
  nomRef.current = nom;
  const persoRef = useRef(perso);
  persoRef.current = perso;
  const clientRef = useRef<ClientBaston | null>(null);
  const sourceRef = useRef<SourceEnLigne | null>(null);
  /** instantanés reçus avant que le jeu ne soit branché (le jeu se crée après `debut`) */
  const enAttente = useRef<Uint8Array[]>([]);
  const latenceRef = useRef(0);
  const [tour, setTour] = useState(0);

  const plusTard = (f: () => void) => { if (latenceRef.current > 0) setTimeout(f, latenceRef.current); else f(); };

  useEffect(() => {
    if (!actif) return;
    let annule = false;
    let client: ClientBaston | null = null;
    import("@/lib/baston/reseau/client").then(({ creerClientBaston }) => {
      if (annule) return;
      client = creerClientBaston({
        nom: nettoyerPseudo(nomRef.current) || "Anonyme",
        reprise: lireReprise(stockageSession(), Date.now()),
        ecouteurs: {
          message: (m) => plusTard(() => {
            if (annule) return;
            setEtat((e) => appliquerMessage(e, m));
            if (m.t === "debut" || m.t === "ferme") enAttente.current = [];
            if (m.t === "session") {
              ecrireReprise({ code: m.code, joueur: m.joueur, jeton: m.jeton }, Date.now(), stockageSession());
              if (etatRef.current.salon?.code !== m.code) client?.envoyer({ t: "perso", perso: persoRef.current });
            } else if (m.t === "ferme") effacerReprise(stockageSession());
            else if (m.t === "bienvenue") client?.envoyer({ t: "liste" });
          }),
          trame: (t) => plusTard(() => {
            if (annule) return;
            const s = sourceRef.current;
            if (s) s.recevoirSnap(t, performance.now());
            else { enAttente.current.push(t); if (enAttente.current.length > 8) enAttente.current.shift(); }
          }),
          pong: (envoye, frame) => plusTard(() => sourceRef.current?.horloge.pong(envoye - latenceRef.current, frame, performance.now())),
          connexion: (c) => { if (!annule) setEtat((e) => appliquerConnexion(e, c)); },
        },
      });
      clientRef.current = client;
    }).catch(() => { if (!annule) setEtat((e) => ({ ...appliquerConnexion(e, "fermee"), erreur: "Le mode en ligne n'a pas pu se charger." })); });
    return () => {
      annule = true;
      client?.fermer();
      if (clientRef.current === client) clientRef.current = null;
      sourceRef.current = null;
      enAttente.current = [];
      setEtat(etatLobbyInitial());
    };
  }, [actif, tour]);

  // liste des parties : rafraîchie tant qu'on n'est dans aucun salon
  const auSalon = etat.salon !== null;
  useEffect(() => {
    if (!actif || auSalon || etat.connexion !== "ouverte") return;
    const id = setInterval(() => clientRef.current?.envoyer({ t: "liste" }), PERIODE_LISTE_MS);
    return () => clearInterval(id);
  }, [actif, auSalon, etat.connexion]);

  // session : l'instant de dernière vie est rafraîchi pour qu'un rechargement dans les 20 s retrouve sa place
  const reprise = etat.reprise;
  useEffect(() => {
    if (!reprise) return;
    clientRef.current?.definirReprise(reprise);
    const noter = () => ecrireReprise(reprise, Date.now(), stockageSession());
    noter();
    const id = setInterval(noter, PERIODE_VIE_MS);
    window.addEventListener("pagehide", noter);
    return () => { clearInterval(id); window.removeEventListener("pagehide", noter); };
  }, [reprise]);

  const envoyer = useCallback((m: MessageClient) => { const c = clientRef.current; if (c) plusTard(() => c.envoyer(m)); }, []);

  const actions = useMemo<ActionsSalonBaston>(() => ({
    creer: (reglages) => envoyer({ t: "creer", nom: nettoyerPseudo(nomRef.current) || "Anonyme", ...(reglages ? { reglages } : {}) }),
    rejoindre: (code) => envoyer({ t: "rejoindre", code: code.trim().toUpperCase(), nom: nettoyerPseudo(nomRef.current) || "Anonyme" }),
    quitter() {
      effacerReprise(stockageSession());
      clientRef.current?.definirReprise(null);
      sourceRef.current = null;
      setEtat((e) => quitterLocalement(e));
      envoyer({ t: "quitter" });
      envoyer({ t: "liste" });
    },
    perso: (p) => envoyer({ t: "perso", perso: p }),
    couleur: (c) => envoyer({ t: "couleur", couleur: c }),
    equipe: (e) => envoyer({ t: "equipe", equipe: e }),
    regler: (r) => envoyer({ t: "reglages", reglages: r }),
    lancer: () => envoyer({ t: "lancer" }),
    revanche: () => envoyer({ t: "revanche" }),
    emprunt: () => envoyer({ t: "emprunt" }),
    actualiser: () => envoyer({ t: "liste" }),
    reessayer: () => setTour((k) => k + 1),
  }), [envoyer]);

  const brancher = useCallback((s: SourceEnLigne | null) => {
    sourceRef.current = s;
    if (s) { for (const t of enAttente.current.splice(0)) s.recevoirSnap(t, performance.now()); }
  }, []);
  const envoyerTrame = useCallback((t: Uint8Array) => { const c = clientRef.current; if (c) plusTard(() => c.envoyerTrame(t)); }, []);
  const latence = useCallback((ms: number) => { latenceRef.current = Math.max(0, Math.min(1000, ms)); }, []);
  const couper = useCallback(() => clientRef.current?.couper(), []);

  return { etat, actions, brancher, envoyerTrame, latence, couper };
}
