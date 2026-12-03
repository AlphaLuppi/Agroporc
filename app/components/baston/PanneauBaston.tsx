"use client";

import { useId, type ReactNode } from "react";
import styles from "./Baston.module.css";

export type ModeBaston = "local" | "ligne";

export interface PropsPanneauBaston {
  mode: ModeBaston;
  surMode(m: ModeBaston): void;
  /** lobby hors ligne (entraînement) */
  children: ReactNode;
  /** lobby en ligne (chargé à la demande par l'appelant) */
  enLigne?: ReactNode;
  /** dans un salon en ligne : on ne repasse pas hors ligne */
  verrouille?: boolean;
}

const MODES: readonly { valeur: ModeBaston; libelle: string; titre: string }[] = [
  { valeur: "local", libelle: "Hors ligne", titre: "Entraînement seul, sans serveur." },
  { valeur: "ligne", libelle: "En ligne", titre: "De 2 à 6 joueurs, chacun sur sa machine." },
];

/** Commutateur Hors ligne / En ligne (radios natives) au-dessus du lobby choisi. */
export default function PanneauBaston({ mode, surMode, children, enLigne, verrouille }: PropsPanneauBaston) {
  const id = useId();
  return (
    <div>
      <fieldset className={`${styles.segments} ${styles.modeBaston}`}>
        <legend>Mode de jeu</legend>
        {MODES.map((m) => (
          <label key={m.valeur} className={styles.segment} title={m.titre}>
            <input type="radio" name={`${id}-mode`} value={m.valeur} checked={mode === m.valeur} disabled={verrouille && m.valeur === "local"} onChange={() => surMode(m.valeur)} />
            <span>{m.libelle}</span>
          </label>
        ))}
      </fieldset>
      {mode === "local" ? children : (enLigne ?? (
        <aside className={styles.lobby} aria-label="La Baston du Midi en ligne">
          <p className={styles.statut} role="status">Le mode en ligne se charge…</p>
        </aside>
      ))}
    </div>
  );
}
