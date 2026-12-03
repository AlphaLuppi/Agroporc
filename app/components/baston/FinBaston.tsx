"use client";

import type { HudBaston } from "@/lib/baston/jeu";
import { FICHES } from "@/lib/baston/persos/fiches";
import styles from "./Baston.module.css";

/** Écran de fin : vainqueur(s), réplique de victoire, rejouer ou quitter. */
export default function FinBaston({ hud, surRejouer, surQuitter, enLigne }: {
  hud: HudBaston; surRejouer(): void; surQuitter(): void;
  /** en ligne : « Revanche » (votes des joueurs connectés) au lieu de « Rejouer » */
  enLigne?: { votes: number; joueurs: number; aVote: boolean };
}) {
  const gagnants = hud.joueurs.filter((j) => hud.fin?.gagnants.includes(j.port));
  const premier = gagnants[0];
  return (
    <div className={styles.lobby} role="dialog" aria-modal="true" aria-label="Fin du match" style={{ left: "50%", right: "auto", transform: "translateX(-50%)" }}>
      <h2 className={styles.titre}>{gagnants.length > 1 ? "Victoire de l'équipe" : "Victoire"}</h2>
      <p className={styles.statut} role="status">{gagnants.map((g) => `${g.nom} (${g.nomPerso})`).join(", ") || "Personne"}</p>
      {premier && <p className={styles.titre} style={{ fontSize: 18 }}>« {FICHES[premier.perso].victoire} »</p>}
      <div className={styles.menu}>
        {enLigne
          ? <button type="button" className={styles.boutonPrincipal} onClick={surRejouer} disabled={enLigne.aVote}>Revanche</button>
          : <button type="button" className={styles.boutonPrincipal} onClick={surRejouer}>Rejouer</button>}
        {enLigne && <p className={styles.statut} role="status">Revanche : {enLigne.votes} / {enLigne.joueurs}</p>}
        <button type="button" className={styles.boutonSecondaire} onClick={surQuitter}>Quitter</button>
      </div>
    </div>
  );
}
