/**
 * Horloge du client en ligne (PUR, l'heure est passée à chaque appel) : estime la frame du serveur à partir des `pong` (aller-retour) et
 * des instantanés reçus, et en déduit la frame à afficher : en avance d'un demi aller-retour plus une frame de marge, pour que l'entrée
 * d'une frame, envoyée maintenant, arrive avant que le serveur ne la joue. Jamais de recul de l'estimation.
 */
import { RESEAU_BASTON } from "./protocole";

const PAR_MS = RESEAU_BASTON.fps / 1000;

export interface Horloge {
  /** réponse à un ping : `envoyeMs` = heure d'envoi du ping, `frame` = frame du serveur à la réponse */
  pong(envoyeMs: number, frame: number, maintenantMs: number): void;
  /** un instantané de la frame `frame` vient d'arriver */
  snap(frame: number, maintenantMs: number): void;
  /** frame estimée du serveur maintenant */
  frameServeur(maintenantMs: number): number;
  /** frame à afficher (prédite) maintenant */
  frameAffichee(maintenantMs: number): number;
  /** aller-retour lissé (ms) */
  rtt(): number;
}

export function creerHorloge(rttInitialMs = 100): Horloge {
  let base: { t: number; frame: number } | null = null;
  let rtt = rttInitialMs;
  let echantillons: number[] = [];
  const estime = (t: number) => (base ? base.frame + (t - base.t) * PAR_MS : 0);
  const recaler = (frame: number, t: number) => {
    if (!base || frame > estime(t)) base = { t, frame };
    else base = { t, frame: estime(t) * 0.9 + frame * 0.1 };
  };
  return {
    pong(envoye, frame, t) {
      const r = Math.max(0, t - envoye);
      echantillons = [...echantillons.slice(-9), r];
      rtt = Math.min(...echantillons) * 0.5 + (echantillons.reduce((s, x) => s + x, 0) / echantillons.length) * 0.5;
      recaler(frame + (r / 2) * PAR_MS, t);
    },
    snap(frame, t) {
      // l'instantané a mis au moins un demi aller-retour à venir
      const f = frame + (rtt / 2) * PAR_MS;
      if (!base || f > estime(t)) base = { t, frame: f };
    },
    frameServeur: (t) => estime(t),
    frameAffichee: (t) => Math.floor(estime(t) + (rtt / 2) * PAR_MS) + 1,
    rtt: () => rtt,
  };
}
