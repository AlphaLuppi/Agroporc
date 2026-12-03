"use client";

import { useEffect, useState } from "react";
import {
  ACTIONS_BASTON, LIBELLES_ACTIONS, TOUCHE_PAUSE, assignerManette, assignerTouche, liaisonsParDefaut, viderEmplacement,
  type ActionBaston, type Emplacement,
} from "@/lib/baston/liaisons";
import type { ReglagesBaston } from "@/lib/baston/reglages";
import { useCaptureManette } from "../rocket/useCaptureManette";
import styles from "./Baston.module.css";

export interface PropsLiaisonsBaston {
  reglages: ReglagesBaston;
  surReglages(r: ReglagesBaston): void;
}

type Capture = { mode: "touches" | "manette"; action: ActionBaston; emp: Emplacement } | null;

const NOMS_BOUTONS: Record<string, string> = { B0: "A", B1: "B", B2: "X", B3: "Y", B4: "LB", B5: "RB", B6: "LT", B7: "RT", B8: "Retour", B9: "Start", B10: "L3", B11: "R3", B12: "Croix haut", B13: "Croix bas", B14: "Croix gauche", B15: "Croix droite" };
const NOMS_AXES: Record<string, string> = { "A0-": "Stick G gauche", "A0+": "Stick G droite", "A1-": "Stick G haut", "A1+": "Stick G bas", "A2-": "Stick D gauche", "A2+": "Stick D droite", "A3-": "Stick D haut", "A3+": "Stick D bas" };
const libelleTouche = (c: string) => (c === TOUCHE_PAUSE ? "Échap" : c.replace(/^Key/, "").replace(/^Digit/, "").replace(/^Numpad/, "Pavé ").replace(/^Arrow/, "Flèche ").replace("Space", "Espace").replace("ShiftLeft", "Maj").replace("AltLeft", "Alt"));
const libelleManette = (c: string) => NOMS_BOUTONS[c] ?? NOMS_AXES[c] ?? c;

/** Éditeur des touches et de la manette : on clique un emplacement puis on appuie ; Échap annule, Retour arrière vide. */
export default function LiaisonsBaston({ reglages, surReglages }: PropsLiaisonsBaston) {
  const [capture, setCapture] = useState<Capture>(null);
  const [statut, setStatut] = useState("");
  const l = reglages.liaisons;
  const appliquer = (code: string | null) => {
    if (!capture) return;
    if (code === null) { surReglages({ ...reglages, liaisons: viderEmplacement(l, capture.mode, capture.action, capture.emp) }); setStatut("Emplacement vidé."); setCapture(null); return; }
    const r = capture.mode === "touches" ? assignerTouche(l, capture.action, capture.emp, code) : assignerManette(l, capture.action, capture.emp, code);
    if (r.refus) setStatut(r.refus === "reservee" ? "Cette entrée reste réservée à la pause." : r.refus === "fixe" ? "La pause reste sur Échap et Start." : "Entrée non reconnue.");
    else { surReglages({ ...reglages, liaisons: r.liaisons }); setStatut(r.depossedees.length ? `Retirée de : ${r.depossedees.map((a) => LIBELLES_ACTIONS[a]).join(", ")}.` : "Touche enregistrée."); }
    setCapture(null);
  };
  useEffect(() => {
    if (capture?.mode !== "touches") return;
    const surTouche = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.code === "Escape") { setCapture(null); setStatut("Capture annulée."); return; }
      if (e.code === "Backspace" || e.code === "Delete") { appliquer(null); return; }
      appliquer(e.code);
    };
    window.addEventListener("keydown", surTouche, true);
    return () => window.removeEventListener("keydown", surTouche, true);
  });
  useCaptureManette(capture?.mode === "manette", appliquer, () => { setCapture(null); setStatut("Capture terminée."); });

  const emplacement = (mode: "touches" | "manette", a: ActionBaston, emp: Emplacement) => {
    const codes = l[mode][a];
    const code = codes[emp];
    if (a === "pause" && emp === 0) return <span className={styles.liaisonFixe}>{mode === "touches" ? "Échap" : "Start"}</span>;
    const actif = capture?.mode === mode && capture.action === a && capture.emp === emp;
    return (
      <button type="button" className={styles.liaisonBtn} aria-pressed={actif}
        aria-label={`${LIBELLES_ACTIONS[a]}, ${mode === "touches" ? "clavier" : "manette"}, emplacement ${emp + 1} : ${code ? (mode === "touches" ? libelleTouche(code) : libelleManette(code)) : "vide"}`}
        onClick={() => { setCapture(actif ? null : { mode, action: a, emp }); setStatut(actif ? "" : "Appuie sur la touche, le bouton ou le stick voulu. Échap annule, Retour arrière vide."); }}>
        {actif ? "…" : code ? (mode === "touches" ? libelleTouche(code) : libelleManette(code)) : <span className={styles.liaisonVide}>vide</span>}
      </button>
    );
  };
  return (
    <div>
      <p className={styles.liaisonsStatut} role="status" aria-live="polite">{statut}</p>
      <div className={styles.liaisonsTete}>
        <button type="button" className={styles.boutonDiscret} onClick={() => surReglages({ ...reglages, liaisons: liaisonsParDefaut() })}>Touches par défaut</button>
      </div>
      {(["touches", "manette"] as const).map((mode) => (
        <div key={mode} className={styles.liaisonsGroupe}>
          <h3>{mode === "touches" ? "Clavier" : "Manette"}</h3>
          <dl className={styles.liaisonsListe}>
            {ACTIONS_BASTON.map((a) => (
              <div key={a}>
                <dt>{LIBELLES_ACTIONS[a]}</dt>
                <dd>{emplacement(mode, a, 0)}{emplacement(mode, a, 1)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <p className={styles.liaisonsNote}>Échap et Start restent toujours sur la pause.</p>
    </div>
  );
}
