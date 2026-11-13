"use client";

import type { CSSProperties } from "react";
import type { HudBaston } from "@/lib/baston/jeu";
import styles from "./Baston.module.css";

const chrono = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** HUD : pourcentages et stocks (2 à 6), chrono, décompte, bulles rigolotes, commentaire de la tribune ; les KO sont annoncés (aria-live). */
export default function HudBastonUi({ hud }: { hud: HudBaston | null }) {
  if (!hud) return null;
  const annonce = hud.joueurs.map((j) => `${j.nom} ${j.nomPerso} : ${j.stocks} stock${j.stocks > 1 ? "s" : ""}`).join(", ");
  return (
    <div className={styles.hud}>
      {hud.chrono !== null && hud.phase !== "fin" && <p className={styles.chronoBaston} aria-label="Temps restant">{hud.suddenDeath ? "Sudden death" : chrono(hud.chrono)}</p>}
      {hud.phase === "decompte" && <p className={styles.decompteBaston} aria-live="assertive">{hud.decompte}</p>}
      {hud.commentaire && <p className={styles.commentaireBaston}><b>{hud.commentaire.nom}</b> : {hud.commentaire.texte}</p>}
      {hud.bulles.map((b) => (
        <p key={b.id} className={styles.bulleBaston} style={{ left: b.x, top: b.y, "--couleur": b.couleur } as CSSProperties}>{b.texte}</p>
      ))}
      <ul className={styles.joueursHud} aria-label="Joueurs">
        {hud.joueurs.map((j) => (
          <li key={j.port} className={styles.joueurHud} data-elimine={j.elimine} style={{ "--couleur": j.couleur } as CSSProperties}>
            <span>{j.nom}</span>
            <b>{j.pourcent}<small>%</small></b>
            <span>{j.nomPerso}</span>
            <span className={styles.stocks} aria-label={`${j.stocks} stocks`}>{Array.from({ length: Math.min(j.stocks, 8) }, (_, i) => <i key={i} />)}{j.stocks > 8 && <small>×{j.stocks}</small>}</span>
          </li>
        ))}
      </ul>
      <p className={styles.liaisonsStatut} aria-live="polite">{annonce}</p>
    </div>
  );
}
