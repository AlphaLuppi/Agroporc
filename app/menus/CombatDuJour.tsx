"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import RestoBadge from "@/app/components/RestoBadge";
import { useVotant } from "@/app/components/useVotant";
import { Couverts } from "@/app/dilemme/VisuelPlat";
import type { Cote } from "@/lib/dilemme";
import { libelleVoix } from "@/lib/dilemme-libelles";
import { statutVote } from "@/lib/dilemme-rappel";
import type { EtatDuel, PlatDuel } from "@/lib/dilemme-serveur";
import { formatDateCourte } from "@/lib/format";
import { repereResto } from "@/lib/restaurants";
import styles from "./CombatDuJour.module.css";

function Coin({ cote, plat, monVote }: { cote: Cote; plat: PlatDuel; monVote: boolean }) {
  return (
    <div
      className={styles.coin}
      data-cote={cote}
      style={{ "--c": repereResto(plat.restaurant).couleur } as CSSProperties}
    >
      <span className={styles.photo} aria-hidden="true">
        {plat.image ? <img src={plat.image.src} alt="" loading="lazy" decoding="async" /> : <Couverts className={styles.couverts} />}
      </span>
      <span className={styles.coinTexte}>
        <RestoBadge nom={plat.restaurant} variante="chip" />
        <span className={styles.nom}>{plat.nom}</span>
        {monVote && <span className={styles.tonVote}>Ton vote</span>}
      </span>
    </div>
  );
}

/**
 * Bannière du duel du jour sur l'accueil, en affiche de combat. Deux versions : pas encore voté
 * (rappel + lien pour voter) et déjà voté (score en direct + lien vers les résultats). Le statut
 * dépend du personnage en localStorage : le rendu serveur et le premier rendu client affichent la
 * version neutre, à la même hauteur. Décomptes relus au montage et au retour sur l'onglet.
 */
export default function CombatDuJour({ duel }: { duel: EtatDuel }) {
  const [etat, setEtat] = useState(duel);
  const votant = useVotant();
  const pret = useSyncExternalStore(() => () => {}, () => true, () => false);
  const jour = useRef(duel.jour);

  useEffect(() => {
    if (!duel.ouvert) return;
    let annule = false;
    const relire = async () => {
      try {
        const res = await fetch("/api/dilemme", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as EtatDuel;
        // Minuit passé pendant que l'accueil restait ouvert : on garde l'affiche du jour chargé.
        if (!annule && data?.dilemme && data.jour === jour.current) setEtat(data);
      } catch {
        /* hors ligne : on garde l'état affiché */
      }
    };
    void relire();
    window.addEventListener("focus", relire);
    return () => {
      annule = true;
      window.removeEventListener("focus", relire);
    };
  }, [duel.ouvert]);

  const s = statutVote(etat, votant, pret);
  const choix = s.statut === "vote" ? s.choix : null;
  const { a, b } = etat.dilemme;
  const r = etat.resume;

  return (
    <section className={styles.banniere} data-statut={s.statut} aria-labelledby="combat-du-jour">
      <p className={styles.bande}>
        <span id="combat-du-jour">Combat du jour</span>
        <span className={styles.date}>{formatDateCourte(etat.jour)}</span>
      </p>

      <div className={styles.ring}>
        <Coin cote="a" plat={a} monVote={choix === "a"} />
        <Coin cote="b" plat={b} monVote={choix === "b"} />
        <span className={styles.etoile} aria-hidden="true" />
        <span className={styles.vs} aria-hidden="true">VS</span>
        <span className="sr-only">{a.nom} contre {b.nom}</span>
      </div>

      <div className={styles.pied}>
        {/* Rendu serveur (personnage inconnu) : place réservée à la hauteur du rappel ou du score. */}
        {(s.statut === "inconnu" || s.statut === "clos") && <span className={styles.reserve} aria-hidden="true" />}
        {s.statut === "a-voter" && (
          <p className={styles.rappel}>
            <span className={styles.point} aria-hidden="true" />
            Tu n&apos;as pas encore voté
          </p>
        )}
        {s.statut === "vote" && (
          <div className={styles.score}>
            <div className={styles.jauge} aria-hidden="true">
              <span style={{ scale: `${r.pctA / 100} 1` }} />
            </div>
            <p className={styles.scoreChiffres}>
              <b>{r.pctA} %</b>
              <span>{libelleVoix(r.total)}</span>
              <b>{r.pctB} %</b>
            </p>
          </div>
        )}
        <Link href="/dilemme" className={styles.cta}>
          {s.statut === "a-voter" ? "Choisis ton camp" : s.statut === "inconnu" ? "Voir le combat" : "Voir les résultats"}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="9 6 15 12 9 18" />
          </svg>
        </Link>
      </div>
    </section>
  );
}
