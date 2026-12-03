/**
 * La Baston du Midi EN LIGNE, côté serveur : l'hébergement des salles (`lib/baston/reseau/salle.ts`, pures) sur une WebSocket `/baston` du
 * même serveur HTTP que l'arène. Ce module est le SEUL à connaître les sockets, les jetons et l'horloge CPU ; le moteur, le salon et le
 * rembobinage des entrées sont dans la salle, la forme des messages dans `validation.ts`, l'anti-flood dans `limiteur.ts`, les codes et
 * plafonds dans `registre.ts`. Copie adaptée de `src/rocket.ts` (Rocket n'est pas touché).
 */
import { randomBytes } from "node:crypto";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";
import { WebSocketServer, type RawData, type WebSocket } from "ws";
import { ipClient } from "../../lib/fps/ip-client";
import { admettre, creerLimiteur, type Limiteur } from "../../lib/baston/reseau/limiteur";
import { RESEAU_BASTON, TRAME, VERSION_BASTON, type MessageClient, type MessageServeur } from "../../lib/baston/reseau/protocole";
import { creerRegistre } from "../../lib/baston/reseau/registre";
import type { SalleBaston, Sortie } from "../../lib/baston/reseau/salle";
import { lireMessageClient } from "../../lib/baston/reseau/validation";

export interface OptionsServeurBaston {
  origineAutorisee: (origine: string | undefined) => boolean;
  env?: Readonly<Record<string, string | undefined>>;
}

export interface SanteBaston { salles: number; matchs: number; joueurs: number; connexions: number; ticMaxMs: number; ticsLents: number; octetsEmis: number; octetsRecus: number }

export interface ServeurBaston {
  upgrade(req: unknown, socket: unknown, head: unknown): void;
  sante(): SanteBaston;
  arreter(): void;
}

function entierEnv(env: Readonly<Record<string, string | undefined>>, nom: string, defaut: number): number {
  const n = Number(env[nom]);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : defaut;
}

/** Codes de fermeture (plage privée 4000-4999 ; 1000 = départ volontaire). */
export const CODES_BASTON = { version: 4001, bonjour: 4002, flood: 4003, remplace: 4004, tropDeConnexions: 1013, arret: 1001 } as const;

const PERIODE_MS = 8;
const TIC_LENT_MS = 4;
const FENETRE_TIC_MS = 60_000;
const BONJOUR_MS = 10_000;
const PING_PROTOCOLE_MS = 5_000;
const SOCKET_MORTE_MS = 15_000;
const BUFFER_SAUTE_SNAP = 64 * 1024;
const BUFFER_COUPURE = 1024 * 1024;

interface Connexion {
  ws: WebSocket;
  ip: string;
  joueur: number;
  nom: string;
  accueilli: boolean;
  salle: SalleBaston | null;
  limiteur: Limiteur;
  dernierPongT: number;
  remplacee: boolean;
  minuteurBonjour: NodeJS.Timeout | null;
}

export function creerServeurBaston(options: OptionsServeurBaston): ServeurBaston {
  const env = options.env ?? process.env;
  const actif = env.PDJ_BASTON !== "off";
  const parIpMax = entierEnv(env, "PDJ_BASTON_CONNEXIONS_IP", 12);
  const totalMax = entierEnv(env, "PDJ_BASTON_CONNEXIONS_TOTAL", 60);
  const horloge = (): number => performance.now();
  const registre = creerRegistre({
    graine: randomBytes(4).readUInt32LE(0),
    sallesMax: entierEnv(env, "PDJ_BASTON_SALLES_MAX", RESEAU_BASTON.sallesMax),
    sallesParIp: entierEnv(env, "PDJ_BASTON_SALLES_IP", RESEAU_BASTON.sallesParIp),
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: RESEAU_BASTON.tailleMaxTexte, verifyClient: ({ origin }: { origin: string }) => options.origineAutorisee(origin) });
  const connexions = new Set<Connexion>();
  const parIp = new Map<string, number>();
  const parJoueur = new Map<number, Connexion>();
  let compteur = 0;
  const mesures = { octetsEmis: 0, octetsRecus: 0 };
  const tic = { depuis: horloge(), maxFenetre: 0, maxPrecedente: 0, lents: 0 };

  const ouverte = (c: Connexion) => c.ws.readyState === c.ws.OPEN;
  const saturee = (c: Connexion) => { if (c.ws.bufferedAmount > BUFFER_COUPURE) { c.ws.terminate(); return true; } return false; };
  function envoyerTexte(c: Connexion, texte: string): void {
    if (!ouverte(c) || saturee(c)) return;
    mesures.octetsEmis += Buffer.byteLength(texte);
    c.ws.send(texte);
  }
  const envoyer = (c: Connexion, m: MessageServeur) => envoyerTexte(c, JSON.stringify(m));
  function envoyerBinaire(c: Connexion, o: Uint8Array): void {
    // un instantané est complet : un client en retard n'a besoin que du suivant
    if (!ouverte(c) || saturee(c) || c.ws.bufferedAmount > BUFFER_SAUTE_SNAP) return;
    mesures.octetsEmis += o.byteLength;
    c.ws.send(o);
  }
  function erreurEtFermer(c: Connexion, raison: "version" | "invalide", code: number): void {
    envoyer(c, { t: "erreur", raison });
    c.ws.close(code);
  }

  const membres = (salle: SalleBaston) => [...connexions].filter((c) => c.salle === salle && parJoueur.get(c.joueur) === c);
  function diffuser(salle: SalleBaston, sorties: readonly Sortie[]): void {
    for (const s of sorties) {
      const cibles = s.a === "tous" ? membres(salle) : [parJoueur.get(s.a)].filter((c): c is Connexion => !!c && c.salle === salle);
      if (s.texte) { const t = JSON.stringify(s.texte); for (const c of cibles) envoyerTexte(c, t); }
      if (s.binaire) for (const c of cibles) envoyerBinaire(c, s.binaire);
    }
  }
  const jeton = () => randomBytes(16).toString("hex");

  function traiterBonjour(c: Connexion, m: Extract<MessageClient, { t: "bonjour" }>, ms: number): void {
    c.accueilli = true;
    c.nom = m.nom.trim().slice(0, 16) || "Anonyme";
    if (c.minuteurBonjour) { clearTimeout(c.minuteurBonjour); c.minuteurBonjour = null; }
    parJoueur.set(c.joueur, c);
    envoyer(c, { t: "bienvenue", v: VERSION_BASTON, joueur: c.joueur });
    if (!m.reprise) return;
    const salle = registre.salle(m.reprise.code);
    if (!salle) { envoyer(c, { t: "ferme" }); return; }
    // une socket encore vivante de l'ancienne place (veille, changement de réseau) est remplacée
    const ancienne = parJoueur.get(m.reprise.joueur);
    if (ancienne && ancienne !== c && ancienne.salle === salle) {
      ancienne.remplacee = true;
      diffuser(salle, salle.deconnecter(ancienne.joueur, ms));
      parJoueur.delete(ancienne.joueur);
      ancienne.salle = null;
      ancienne.ws.close(CODES_BASTON.remplace);
    }
    const sorties = salle.reprendre(m.reprise.jeton, c.joueur, ms);
    if (!sorties) { envoyer(c, { t: "refus", quoi: "reprise", raison: "reprise" }); envoyer(c, { t: "ferme" }); return; }
    c.salle = salle;
    diffuser(salle, sorties);
  }

  function quitterSalle(c: Connexion, ms: number, coupure: boolean): void {
    const salle = c.salle;
    if (!salle) return;
    if (coupure) diffuser(salle, salle.deconnecter(c.joueur, ms));
    else { c.salle = null; diffuser(salle, salle.quitter(c.joueur, ms)); }
    if (salle.vide()) registre.nettoyer(ms);
  }

  function traiterMessage(c: Connexion, m: MessageClient, ms: number): void {
    // le nom saisi au lobby après la connexion part avec `creer` / `rejoindre`
    if ((m.t === "creer" || m.t === "rejoindre") && m.nom !== undefined && !c.salle) c.nom = m.nom.trim().slice(0, 16) || c.nom;
    switch (m.t) {
      case "bonjour": return;
      case "liste": envoyer(c, { t: "liste", salles: registre.lister() }); return;
      case "creer": {
        if (c.salle) return envoyer(c, { t: "refus", quoi: "creer", raison: "invalide" });
        const r = registre.creer(c.ip, ms);
        if (!r.ok) return envoyer(c, { t: "refus", quoi: "creer", raison: "limite" });
        c.salle = r.salle;
        diffuser(r.salle, r.salle.ajouter(c.joueur, c.nom, jeton(), ms));
        if (m.reglages && Object.keys(m.reglages).length) diffuser(r.salle, r.salle.recevoir(c.joueur, { t: "reglages", reglages: m.reglages }, ms));
        return;
      }
      case "rejoindre": {
        if (c.salle) return envoyer(c, { t: "refus", quoi: "rejoindre", raison: "invalide" });
        const salle = registre.salle(m.code);
        if (!salle) return envoyer(c, { t: "refus", quoi: "rejoindre", raison: "inconnue" });
        const sorties = salle.ajouter(c.joueur, c.nom, jeton(), ms);
        if (salle.membre(c.joueur)) c.salle = salle;
        diffuser(salle, sorties);
        if (!c.salle) for (const s of sorties) if (s.texte && s.a === c.joueur) envoyer(c, s.texte);
        return;
      }
      case "quitter":
        quitterSalle(c, ms, false);
        envoyer(c, { t: "ferme" });
        return;
      case "ping":
        if (!c.salle) { envoyer(c, { t: "pong", c: m.c, frame: 0 }); return; }
        diffuser(c.salle, c.salle.recevoir(c.joueur, m, ms));
        return;
      default:
        if (!c.salle) return envoyer(c, { t: "refus", quoi: m.t, raison: "inconnue" });
        diffuser(c.salle, c.salle.recevoir(c.joueur, m, ms));
    }
  }

  function traiterTexte(c: Connexion, texte: string, ms: number): void {
    const d = admettre(c.limiteur, "actions", ms);
    if (d === "couper") return void c.ws.close(CODES_BASTON.flood);
    if (d === "jeter") return;
    const m = lireMessageClient(texte);
    if (!c.accueilli) {
      let v: unknown;
      try { v = (JSON.parse(texte) as { v?: unknown }).v; } catch { v = undefined; }
      if (v !== undefined && v !== VERSION_BASTON) return erreurEtFermer(c, "version", CODES_BASTON.version);
      if (!m || m.t !== "bonjour") return erreurEtFermer(c, "invalide", CODES_BASTON.bonjour);
      return traiterBonjour(c, m, ms);
    }
    if (m) traiterMessage(c, m, ms);
  }

  function traiterBinaire(c: Connexion, donnees: Buffer, ms: number): void {
    const d = admettre(c.limiteur, "entrees", ms);
    if (d === "couper") return void c.ws.close(CODES_BASTON.flood);
    if (d === "jeter" || !c.accueilli || !c.salle || donnees.length > RESEAU_BASTON.tailleMaxTrame) return;
    const octets = new Uint8Array(donnees);
    if (octets[0] !== TRAME.entrees) return;
    c.salle.recevoirEntrees(c.joueur, octets);
  }

  wss.on("connection", (ws, req) => {
    ws.on("error", () => ws.terminate());
    const ip = ipClient(req.headers["x-forwarded-for"], req.socket.remoteAddress);
    if (connexions.size >= totalMax || (parIp.get(ip) ?? 0) >= parIpMax) { ws.close(CODES_BASTON.tropDeConnexions); return; }
    parIp.set(ip, (parIp.get(ip) ?? 0) + 1);
    const t = horloge();
    const c: Connexion = { ws, ip, joueur: ++compteur, nom: "Anonyme", accueilli: false, salle: null, limiteur: creerLimiteur(t), dernierPongT: t, remplacee: false, minuteurBonjour: null };
    connexions.add(c);
    c.minuteurBonjour = setTimeout(() => { if (!c.accueilli && ouverte(c)) ws.close(CODES_BASTON.bonjour); }, BONJOUR_MS);
    c.minuteurBonjour.unref();
    ws.on("pong", () => { c.dernierPongT = horloge(); });
    ws.on("message", (donnees: RawData, binaire: boolean) => {
      const tampon = Array.isArray(donnees) ? Buffer.concat(donnees) : Buffer.isBuffer(donnees) ? donnees : Buffer.from(donnees);
      mesures.octetsRecus += tampon.length;
      try {
        if (binaire) traiterBinaire(c, tampon, horloge());
        else traiterTexte(c, tampon.toString("utf8"), horloge());
      } catch (e) { console.error("baston message:", e); }
    });
    ws.on("close", (code: number) => {
      if (c.minuteurBonjour) clearTimeout(c.minuteurBonjour);
      connexions.delete(c);
      const n = (parIp.get(c.ip) ?? 1) - 1;
      if (n <= 0) parIp.delete(c.ip); else parIp.set(c.ip, n);
      if (c.remplacee) return;
      if (parJoueur.get(c.joueur) === c) parJoueur.delete(c.joueur);
      // seule une fermeture normale (1000) est un départ : rechargement, coupure ou socket morte gardent la place 20 s pour la reprise
      try { quitterSalle(c, horloge(), code !== 1000); } catch (e) { console.error("baston close:", e); }
    });
  });

  function noterTic(duree: number, t: number): void {
    if (t - tic.depuis >= FENETRE_TIC_MS) {
      tic.maxPrecedente = t - tic.depuis >= 2 * FENETRE_TIC_MS ? 0 : tic.maxFenetre;
      tic.maxFenetre = 0;
      tic.depuis = t;
    }
    tic.maxFenetre = Math.max(tic.maxFenetre, duree);
    if (duree > TIC_LENT_MS) tic.lents++;
  }

  const minuteurJeu = setInterval(() => {
    const debut = horloge();
    const salles = registre.toutes();
    if (salles.length === 0) return;
    for (const s of salles) {
      try { diffuser(s, s.tic(debut)); } catch (e) { console.error(`baston tic ${s.code}:`, e); }
    }
    noterTic(horloge() - debut, debut);
  }, PERIODE_MS);

  const minuteurMenage = setInterval(() => {
    try {
      for (const s of registre.nettoyer(horloge())) for (const c of connexions) if (c.salle === s) { c.salle = null; envoyer(c, { t: "ferme" }); }
    } catch (e) { console.error("baston ménage:", e); }
  }, 1000);

  const minuteurPing = setInterval(() => {
    const t = horloge();
    for (const c of connexions) {
      if (t - c.dernierPongT > SOCKET_MORTE_MS) { c.ws.terminate(); continue; }
      if (ouverte(c)) c.ws.ping();
    }
  }, PING_PROTOCOLE_MS);

  return {
    upgrade(req, socket, head) {
      const brut = socket as Duplex;
      if (!actif) {
        brut.write("HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
        brut.destroy();
        return;
      }
      wss.handleUpgrade(req as IncomingMessage, brut, head as Buffer, (ws) => wss.emit("connection", ws, req));
    },
    sante() {
      const salles = registre.toutes();
      let joueurs = 0;
      for (const c of connexions) if (c.salle) joueurs++;
      return {
        salles: salles.length,
        matchs: salles.filter((s) => s.phase === "match").length,
        joueurs,
        connexions: connexions.size,
        ticMaxMs: Math.round(Math.max(tic.maxFenetre, tic.maxPrecedente) * 100) / 100,
        ticsLents: tic.lents,
        octetsEmis: mesures.octetsEmis,
        octetsRecus: mesures.octetsRecus,
      };
    },
    arreter() {
      clearInterval(minuteurJeu);
      clearInterval(minuteurMenage);
      clearInterval(minuteurPing);
      for (const c of connexions) {
        if (c.minuteurBonjour) clearTimeout(c.minuteurBonjour);
        c.remplacee = true;
        c.ws.close(CODES_BASTON.arret);
      }
      wss.close();
    },
  };
}
