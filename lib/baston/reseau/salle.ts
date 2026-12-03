/**
 * Salle de La Baston du Midi en ligne (PUR : l'horloge est passée à chaque appel, aucune socket). Machine d'états salon → match → fin,
 * 2 à 6 joueurs, hôte qui règle, choix du perso, de la couleur et de l'équipe, match joué à 60 frames/s par le moteur pur, instantanés à
 * 20 Hz, entrées numérotées par frame : une entrée tardive est rembobinée sur 8 frames au plus (jamais au travers d'une perte de stock),
 * au-delà elle sert à la frame courante ; reprise par jeton (20 s), déconnexion non reprise = joueur retiré (`retirerJoueur`), revanche.
 * Copie adaptée de `lib/rocket/reseau/salle.ts` (aucun fichier de Rocket modifié).
 */
import { entreeNulle, type EntreeFrame } from "../contrat";
import { configParDefaut, normaliserConfig, type ConfigMatch } from "../config";
import { creerMonde, emprunterStock, pasMonde, retirerJoueur, resultat, type MondeBaston } from "../match";
import { ID_STAGES } from "../stages";
import { ID_PERSOS, type IdPerso } from "../persos/types";
import { ecrireMonde, ecrireSnap, lireMonde, lireTrameEntrees } from "./serialisation";
import {
  REGLAGES_SALLE_DEFAUT, RESEAU_BASTON, VERSION_BASTON, type EtatSalon, type MessageClient, type MessageServeur, type PhaseSalle,
  type ReglagesSalle, type ResumeSalle,
} from "./protocole";

export interface Sortie { a: number | "tous"; texte?: MessageServeur; binaire?: Uint8Array }

interface Joueur {
  id: number; nom: string; perso: IdPerso; couleur: number; equipe: number; connecte: boolean; jeton: string; coupeMs: number | null; port: number;
}

const MS_FRAME = 1000 / RESEAU_BASTON.fps;
const egales = (a: EntreeFrame, b: EntreeFrame) => a.sx === b.sx && a.sy === b.sy && a.cx === b.cx && a.cy === b.cy && a.l === b.l && a.r === b.r && a.b === b.b;

export class SalleBaston {
  phase: PhaseSalle = "salon";
  reglages: ReglagesSalle = REGLAGES_SALLE_DEFAUT();
  monde: MondeBaston | null = null;
  numero = 0;
  activiteMs: number;
  private joueurs: Joueur[] = [];
  private hote = -1;
  private votes = new Set<number>();
  private alea: number;
  private debutMs = 0;
  /** entrées reçues par port et par frame ; dernière entrée connue par port */
  private recues = new Map<number, Map<number, EntreeFrame>>();
  /** entrées utilisées à chaque frame (pour le rembobinage) et état après chaque frame */
  private utilisees = new Map<number, EntreeFrame[]>();
  private etats = new Map<number, Uint8Array>();
  /** frames où un stock a été perdu : pas de rembobinage au travers */
  private ko = new Set<number>();
  /** rembobinages faits (diagnostic, tests) */
  rembobinages = 0;

  constructor(readonly code: string, graine: number, maintenantMs: number) {
    this.alea = graine >>> 0 || 1;
    this.activiteMs = maintenantMs;
  }

  private hasard(): number {
    this.alea ^= this.alea << 13; this.alea ^= this.alea >>> 17; this.alea ^= this.alea << 5; this.alea >>>= 0;
    return this.alea / 4294967296;
  }

  etat(): EtatSalon {
    return {
      code: this.code, phase: this.phase, reglages: { ...this.reglages }, votesRevanche: [...this.votes].sort((a, b) => a - b),
      joueurs: this.joueurs.map((j) => ({ id: j.id, nom: j.nom, perso: j.perso, couleur: j.couleur, equipe: j.equipe, connecte: j.connecte, hote: j.id === this.hote })),
    };
  }
  resume(): ResumeSalle {
    return { code: this.code, hote: this.joueurs.find((j) => j.id === this.hote)?.nom ?? "", joueurs: this.joueurs.length, places: RESEAU_BASTON.joueursMax };
  }
  vide(): boolean { return this.joueurs.every((j) => !j.connecte && j.coupeMs === null) || this.joueurs.length === 0; }
  membre(id: number): boolean { return this.joueurs.some((j) => j.id === id); }

  private salon(): Sortie { return { a: "tous", texte: { t: "salon", salon: this.etat() } }; }

  /** Un joueur entre dans le salon. */
  ajouter(id: number, nom: string, jeton: string, ms: number): Sortie[] {
    if (this.phase !== "salon") return [{ a: id, texte: { t: "refus", quoi: "rejoindre", raison: "phase" } }];
    if (this.joueurs.length >= RESEAU_BASTON.joueursMax) return [{ a: id, texte: { t: "refus", quoi: "rejoindre", raison: "plein" } }];
    const prises = new Set(this.joueurs.map((j) => j.couleur));
    const couleur = [0, 1, 2, 3, 4, 5].find((c) => !prises.has(c)) ?? 0;
    this.joueurs.push({ id, nom, perso: ID_PERSOS[this.joueurs.length % ID_PERSOS.length], couleur, equipe: couleur % 2, connecte: true, jeton, coupeMs: null, port: -1 });
    if (this.hote < 0) this.hote = id;
    this.activiteMs = ms;
    return [{ a: id, texte: { t: "session", code: this.code, joueur: id, jeton } }, this.salon()];
  }

  /** Départ volontaire (`quitter`) : retiré tout de suite (en match : stocks à 0). */
  quitter(id: number, ms: number): Sortie[] {
    const j = this.joueurs.find((x) => x.id === id);
    if (!j) return [];
    const out: Sortie[] = [];
    if (this.phase === "match" && this.monde && j.port >= 0) out.push(...this.retirerDuMatch(j));
    this.joueurs = this.joueurs.filter((x) => x !== j);
    this.votes.delete(id);
    if (this.hote === id) this.hote = this.joueurs.find((x) => x.connecte)?.id ?? this.joueurs[0]?.id ?? -1;
    this.activiteMs = ms;
    out.push(this.salon());
    return out;
  }

  /** Coupure réseau : place gardée `repriseMs`. */
  deconnecter(id: number, ms: number): Sortie[] {
    const j = this.joueurs.find((x) => x.id === id);
    if (!j) return [];
    j.connecte = false; j.coupeMs = ms;
    return [this.salon()];
  }

  /** Reprise par jeton : le joueur retrouve sa place (et le match en cours). */
  reprendre(jeton: string, nouvelId: number, ms: number): Sortie[] | null {
    const j = this.joueurs.find((x) => x.jeton === jeton && x.coupeMs !== null);
    if (!j) return null;
    const ancien = j.id;
    j.id = nouvelId; j.connecte = true; j.coupeMs = null;
    if (this.hote === ancien) this.hote = nouvelId;
    if (this.votes.delete(ancien)) this.votes.add(nouvelId);
    this.activiteMs = ms;
    const out: Sortie[] = [{ a: nouvelId, texte: { t: "session", code: this.code, joueur: nouvelId, jeton } }, this.salon()];
    if (this.phase !== "salon" && this.monde) {
      out.push({ a: nouvelId, texte: this.messageDebut() }, { a: nouvelId, binaire: ecrireSnap(this.numero, this.monde) });
      if (this.phase === "fin") out.push({ a: nouvelId, texte: { t: "fin", numero: this.numero, resultat: resultat(this.monde) } });
    }
    return out;
  }

  private messageDebut(): MessageServeur {
    const m = this.monde!;
    return { t: "debut", numero: this.numero, config: m.config, graine: this.graineMatch, ports: Object.fromEntries(this.joueurs.filter((j) => j.port >= 0).map((j) => [j.id, j.port])), frame: m.frame };
  }
  private graineMatch = 1;

  recevoir(id: number, msg: MessageClient, ms: number): Sortie[] {
    const j = this.joueurs.find((x) => x.id === id);
    if (!j) return [];
    this.activiteMs = ms;
    const refus = (quoi: string, raison: "hote" | "phase" | "joueurs" | "invalide"): Sortie[] => [{ a: id, texte: { t: "refus", quoi, raison } }];
    switch (msg.t) {
      case "perso": case "couleur": case "equipe":
        if (this.phase !== "salon") return refus(msg.t, "phase");
        if (msg.t === "perso") j.perso = msg.perso;
        else if (msg.t === "couleur") j.couleur = msg.couleur;
        else j.equipe = msg.equipe;
        return [this.salon()];
      case "reglages": {
        if (id !== this.hote) return refus("reglages", "hote");
        if (this.phase !== "salon") return refus("reglages", "phase");
        const r = { ...this.reglages, ...msg.reglages };
        const c = normaliserConfig({ ...configParDefaut(2), stage: r.stage === "hasard" ? "toit" : r.stage, stocks: r.stocks, dureeMin: r.dureeMin, equipes: r.equipes, tirAllie: r.tirAllie });
        this.reglages = { stage: r.stage === "hasard" ? "hasard" : c.stage, stocks: c.stocks, dureeMin: c.dureeMin, equipes: c.equipes, tirAllie: c.tirAllie, visible: r.visible !== false };
        return [this.salon()];
      }
      case "lancer":
        if (id !== this.hote) return refus("lancer", "hote");
        if (this.phase !== "salon") return refus("lancer", "phase");
        if (this.joueurs.filter((x) => x.connecte).length < RESEAU_BASTON.joueursMin) return refus("lancer", "joueurs");
        return this.lancer(ms);
      case "revanche":
        if (this.phase !== "fin") return refus("revanche", "phase");
        this.votes.add(id);
        if (this.joueurs.filter((x) => x.connecte).every((x) => this.votes.has(x.id))) return this.lancer(ms);
        return [this.salon()];
      case "emprunt":
        if (this.phase === "match" && this.monde && j.port >= 0) emprunterStock(this.monde, j.port);
        return [];
      case "ping":
        return [{ a: id, texte: { t: "pong", c: msg.c, frame: this.monde?.frame ?? 0 } }];
      default:
        return [];
    }
  }

  /** Configuration du match depuis les réglages et les joueurs (ports dans l'ordre d'arrivée). */
  private lancer(ms: number): Sortie[] {
    const presents = this.joueurs.filter((x) => x.connecte);
    this.joueurs.forEach((x) => (x.port = -1));
    presents.forEach((x, i) => (x.port = i));
    const stage = this.reglages.stage === "hasard" ? ID_STAGES[Math.floor(this.hasard() * ID_STAGES.length)] : this.reglages.stage;
    const config: ConfigMatch = normaliserConfig({
      stage, stocks: this.reglages.stocks, dureeMin: this.reglages.dureeMin, equipes: this.reglages.equipes, tirAllie: this.reglages.tirAllie,
      joueurs: presents.map((x) => ({ port: x.port, perso: x.perso, couleur: x.couleur, ...(this.reglages.equipes ? { equipe: x.equipe } : {}) })),
    });
    this.graineMatch = Math.floor(this.hasard() * 0x7fffffff) || 1;
    this.monde = creerMonde(config, this.graineMatch);
    this.numero = (this.numero + 1) & 0xff;
    this.phase = "match";
    this.votes.clear();
    this.recues = new Map(presents.map((x) => [x.port, new Map()]));
    this.utilisees.clear(); this.etats.clear(); this.ko.clear();
    this.etats.set(0, ecrireMonde(this.monde));
    this.debutMs = ms;
    return [this.salon(), { a: "tous", texte: this.messageDebut() }, { a: "tous", binaire: ecrireSnap(this.numero, this.monde) }];
  }

  private retirerDuMatch(j: Joueur): Sortie[] {
    const m = this.monde!;
    const ev = retirerJoueur(m, j.port);
    this.ko.add(m.frame);
    this.etats.set(m.frame, ecrireMonde(m));
    const out: Sortie[] = [{ a: "tous", binaire: ecrireSnap(this.numero, m) }];
    if (ev.some((x) => x.t === "fin")) out.push(...this.finir());
    return out;
  }
  private finir(): Sortie[] {
    this.phase = "fin";
    return [{ a: "tous", texte: { t: "fin", numero: this.numero, resultat: resultat(this.monde!) } }, this.salon()];
  }

  /** Entrées d'un joueur (trame binaire). Une entrée tardive rembobine le monde si possible. */
  recevoirEntrees(id: number, trame: Uint8Array): void {
    const j = this.joueurs.find((x) => x.id === id);
    const m = this.monde;
    if (!j || !m || this.phase !== "match" || j.port < 0) return;
    const t = lireTrameEntrees(trame);
    if (!t || t.numero !== this.numero) return;
    const r = this.recues.get(j.port)!;
    let premiereTardive = Infinity;
    t.entrees.forEach((e, i) => {
      const f = t.frame - (t.entrees.length - 1 - i);
      if (f > m.frame + RESEAU_BASTON.avanceMax || f < 1 || r.has(f)) return;
      r.set(f, e);
      if (f <= m.frame) {
        const u = this.utilisees.get(f);
        if (u && !egales(u[j.port], e)) premiereTardive = Math.min(premiereTardive, f);
      }
    });
    for (const k of r.keys()) if (k < m.frame - RESEAU_BASTON.tampon) r.delete(k);
    if (premiereTardive === Infinity) return;
    // rembobinage borné, jamais au travers d'une perte de stock ; sinon l'entrée sert à la frame courante (dernière connue)
    const recul = m.frame - premiereTardive;
    let koEntre = false;
    for (let f = premiereTardive; f <= m.frame; f++) if (this.ko.has(f)) koEntre = true;
    const base = this.etats.get(premiereTardive - 1);
    if (recul >= RESEAU_BASTON.rembobinageMax || koEntre || !base) return;
    this.rejouer(premiereTardive, base);
  }

  /** Entrée d'un port pour la frame `f` : reçue, sinon la dernière connue avant elle (répétée), sinon neutre. */
  private entreePour(port: number, f: number): EntreeFrame {
    const r = this.recues.get(port);
    if (!r) return entreeNulle();
    const e = r.get(f);
    if (e) return e;
    for (let k = f - 1; k >= f - RESEAU_BASTON.tampon && k >= 1; k--) { const x = r.get(k); if (x) return x; }
    return entreeNulle();
  }

  private rejouer(depuis: number, base: Uint8Array): void {
    const m = this.monde!;
    const fin = m.frame;
    const restaure = lireMonde(base, m.config);
    Object.assign(m, restaure);
    for (let f = depuis; f <= fin; f++) this.unePas(f);
    this.rembobinages++;
  }

  private unePas(f: number): ReturnType<typeof pasMonde> {
    const m = this.monde!;
    const entrees = m.persos.map((p) => this.entreePour(p.port, f));
    const ev = pasMonde(m, entrees);
    this.utilisees.set(f, entrees);
    this.etats.set(f, ecrireMonde(m));
    this.utilisees.delete(f - RESEAU_BASTON.rembobinageMax - 2);
    this.etats.delete(f - RESEAU_BASTON.rembobinageMax - 2);
    if (ev.some((x) => x.t === "ko" || x.t === "elimine")) this.ko.add(f);
    return ev;
  }

  /** Avance le match jusqu'à l'heure `ms` ; instantanés à 20 Hz ; joueurs non repris retirés ; fin. */
  tic(ms: number): Sortie[] {
    const out: Sortie[] = [];
    for (const j of [...this.joueurs]) {
      if (j.coupeMs !== null && ms - j.coupeMs > RESEAU_BASTON.repriseMs) {
        j.coupeMs = null;
        if (this.phase === "match" && this.monde && j.port >= 0) out.push(...this.retirerDuMatch(j));
        this.joueurs = this.joueurs.filter((x) => x !== j);
        if (this.hote === j.id) this.hote = this.joueurs.find((x) => x.connecte)?.id ?? -1;
        out.push(this.salon());
      }
    }
    const m = this.monde;
    if (!m || this.phase !== "match") return out;
    const cible = Math.floor((ms - this.debutMs) / MS_FRAME);
    let n = 0;
    while (m.frame < cible && n < 20 && this.phase === "match") {
      const ev = this.unePas(m.frame + 1);
      n++;
      if (m.frame % RESEAU_BASTON.cadenceSnapFrames === 0) out.push({ a: "tous", binaire: ecrireSnap(this.numero, m) });
      if (ev.some((x) => x.t === "fin")) { out.push({ a: "tous", binaire: ecrireSnap(this.numero, m) }, ...this.finir()); }
    }
    if (n === 20) this.debutMs = ms - m.frame * MS_FRAME; // retard : on ne rattrape pas plus (temps perdu)
    return out;
  }
}

/** Le `bonjour` d'un client d'une autre version reçoit `erreur{version}`. */
export const versionAcceptee = (v: unknown): boolean => v === VERSION_BASTON;
