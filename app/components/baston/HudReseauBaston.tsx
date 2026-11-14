"use client";

import styles from "./Baston.module.css";

export interface StatsReseauBaston { etat: string; ping: number; rollbacks: number }

/**
 * Pastille réseau d'une partie en ligne (haut à droite) : ping et état de la connexion. Contrat des essais : `[data-baston-reseau]` avec
 * `data-ping`, `data-rollbacks`, `data-etat`. La pastille n'est pas une région vivante (le ping change sans cesse) ; seule la reconnexion est annoncée.
 */
export default function HudReseauBaston({ stats }: { stats: StatsReseauBaston | null }) {
  const s = stats ?? { etat: "connexion", ping: 0, rollbacks: 0 };
  const ouverte = s.etat === "ouverte";
  return (
    <div className={styles.reseauBaston} data-baston-reseau="" data-ping={s.ping} data-rollbacks={s.rollbacks} data-etat={s.etat}>
      <p>{ouverte ? `${s.ping} ms` : "Hors ligne"}</p>
      <p className={styles.reserveLecteurs} role="status" aria-live="polite">{ouverte ? "" : s.etat === "connexion" ? "Reconnexion…" : "Connexion perdue"}</p>
      {!ouverte && <p aria-hidden="true">{s.etat === "connexion" ? "Reconnexion…" : "Connexion perdue"}</p>}
    </div>
  );
}
