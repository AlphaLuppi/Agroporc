"use client";

import { useRef } from "react";
import type { ReglagesBaston } from "@/lib/baston/reglages";
import { usePiegeFocus } from "../rocket/usePiegeFocus";
import LiaisonsBaston from "./LiaisonsBaston";
import styles from "./Baston.module.css";

export interface PropsMenuPauseBaston {
  surReprendre(): void;
  surQuitter(): void;
  hitboxes: boolean;
  surHitboxes(on: boolean): void;
  reglages: ReglagesBaston;
  surReglages(r: ReglagesBaston): void;
  /** en ligne : la partie continue derrière le menu */
  enLigne?: boolean;
}

/** Menu pause (dialogue modal, focus piégé) : reprendre, hitboxes visibles (entraînement), touches, quitter. */
export default function MenuPauseBaston({ surReprendre, surQuitter, hitboxes, surHitboxes, reglages, surReglages, enLigne }: PropsMenuPauseBaston) {
  const ref = useRef<HTMLDivElement>(null);
  const reprendre = useRef<HTMLButtonElement>(null);
  usePiegeFocus(ref, reprendre);
  return (
    <div ref={ref} className={styles.lobby} role="dialog" aria-modal="true" aria-label="Pause" style={{ left: "50%", right: "auto", transform: "translateX(-50%)" }}>
      <h2 className={styles.titre}>Pause</h2>
      {enLigne && <p className={styles.statut}>La partie continue pendant que ce menu est ouvert.</p>}
      <div className={styles.menu}>
        <button ref={reprendre} type="button" className={styles.boutonPrincipal} onClick={surReprendre}>Reprendre</button>
        {!enLigne && (
          <label className={styles.caseAcocher}>
            <input type="checkbox" checked={hitboxes} onChange={(e) => surHitboxes(e.target.checked)} />
            Afficher les hitboxes et les hurtboxes
          </label>
        )}
        <details>
          <summary>Touches et manette</summary>
          <LiaisonsBaston reglages={reglages} surReglages={surReglages} />
        </details>
        <button type="button" className={styles.boutonDanger} onClick={surQuitter}>Quitter</button>
      </div>
    </div>
  );
}
