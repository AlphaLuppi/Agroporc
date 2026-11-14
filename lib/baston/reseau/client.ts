/**
 * Client WebSocket de La Baston du Midi en ligne (navigateur ; la socket est injectable pour les tests) : connexion, `bonjour` (avec la
 * reprise si on en a une), messages texte et trames binaires, ping pour l'horloge, reconnexion avec reprise pendant 20 s.
 */
import { CHEMIN_BASTON, RESEAU_BASTON, TRAME, VERSION_BASTON, type MessageClient, type MessageServeur } from "./protocole";
import type { Connexion } from "./lobby-en-ligne";

/** URL du serveur : variable dédiée, sinon celle de l'arène + `/baston`, sinon local en dev, sinon la prod. */
export function urlBaston(): string {
  const avecChemin = (b: string) => { const p = b.replace(/\/+$/, ""); return p.endsWith(CHEMIN_BASTON) ? p : `${p}${CHEMIN_BASTON}`; };
  const dediee = process.env.NEXT_PUBLIC_BASTON_WS_URL;
  if (dediee) return avecChemin(dediee);
  const arene = process.env.NEXT_PUBLIC_FPS_WS_URL;
  if (arene) return avecChemin(arene);
  if (typeof location !== "undefined" && (location.hostname === "localhost" || location.hostname === "127.0.0.1")) return avecChemin("ws://localhost:8787");
  return avecChemin("wss://pdj-fps.toam.tech");
}

export interface SocketMinimale {
  readyState: number;
  binaryType: string;
  send(d: string | Uint8Array): void;
  close(code?: number): void;
  onopen: (() => void) | null;
  onclose: ((e: { code: number }) => void) | null;
  onmessage: ((e: { data: unknown }) => void) | null;
}

export interface EcouteursClient {
  message(m: MessageServeur): void;
  trame(t: Uint8Array): void;
  connexion(c: Connexion): void;
  pong?(envoyeMs: number, frame: number): void;
}

export interface ClientBaston {
  envoyer(m: MessageClient): void;
  envoyerTrame(t: Uint8Array): void;
  definirReprise(r: { code: string; joueur: number; jeton: string } | null): void;
  /** essais : la socket meurt comme sur une coupure réseau */
  couper(): void;
  fermer(): void;
}

export function creerClientBaston(o: {
  nom: string; url?: string; ecouteurs: EcouteursClient; reprise?: { code: string; joueur: number; jeton: string } | null;
  socket?: (url: string) => SocketMinimale; maintenant?: () => number;
}): ClientBaston {
  const url = o.url ?? urlBaston();
  const maintenant = o.maintenant ?? (() => performance.now());
  const ouvrir = o.socket ?? ((u: string) => new WebSocket(u) as unknown as SocketMinimale);
  let reprise = o.reprise ?? null;
  let ws: SocketMinimale | null = null;
  let ferme = false, essais = 0, coupeA = 0;
  let ping: ReturnType<typeof setInterval> | null = null;
  const file: (string | Uint8Array)[] = [];

  const connecter = () => {
    o.ecouteurs.connexion("connexion");
    const s = ouvrir(url);
    ws = s;
    s.binaryType = "arraybuffer";
    s.onopen = () => {
      essais = 0; coupeA = 0;
      s.send(JSON.stringify({ t: "bonjour", v: VERSION_BASTON, nom: o.nom, ...(reprise ? { reprise } : {}) } satisfies MessageClient));
      for (const m of file.splice(0)) s.send(m);
      o.ecouteurs.connexion("ouverte");
      ping = setInterval(() => s.readyState === 1 && s.send(JSON.stringify({ t: "ping", c: maintenant() })), 1000);
    };
    s.onmessage = (e) => {
      if (typeof e.data === "string") {
        let m: MessageServeur;
        try { m = JSON.parse(e.data); } catch { return; }
        if (m.t === "pong") o.ecouteurs.pong?.(m.c, m.frame);
        o.ecouteurs.message(m);
      } else {
        const t = e.data instanceof ArrayBuffer ? new Uint8Array(e.data) : ArrayBuffer.isView(e.data) ? new Uint8Array((e.data as ArrayBufferView).buffer) : null;
        if (t && t[0] === TRAME.snap) o.ecouteurs.trame(t);
      }
    };
    s.onclose = (e) => {
      if (ping) { clearInterval(ping); ping = null; }
      if (ws !== s) return;
      ws = null;
      if (ferme || e.code === 1000) { o.ecouteurs.connexion("fermee"); return; }
      if (!coupeA) coupeA = maintenant();
      if (reprise && maintenant() - coupeA < RESEAU_BASTON.repriseMs) {
        o.ecouteurs.connexion("connexion");
        setTimeout(connecter, [500, 1000, 2000][Math.min(2, essais++)]);
      } else o.ecouteurs.connexion("fermee");
    };
  };
  connecter();
  const envoyerBrut = (d: string | Uint8Array) => {
    if (ws && ws.readyState === 1) ws.send(d);
    else if (typeof d === "string") { file.push(d); if (file.length > 16) file.shift(); }
  };
  return {
    envoyer: (m) => envoyerBrut(JSON.stringify(m)),
    envoyerTrame: (t) => { if (ws && ws.readyState === 1) ws.send(t); },
    definirReprise: (r) => { reprise = r; },
    couper: () => { const s = ws; if (s) { s.onclose?.({ code: 4000 }); try { s.close(4000); } catch { /* déjà fermée */ } } },
    fermer: () => { ferme = true; if (ping) clearInterval(ping); ws?.close(1000); ws = null; },
  };
}
