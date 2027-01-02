"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import RestoBadge from "@/app/components/RestoBadge";
import { useVotant } from "@/app/components/useVotant";
import Bandeau from "@/app/dilemme/Bandeau";
import CompteARebours, { useFinDesVotes } from "@/app/dilemme/CompteARebours";
import Eclair from "@/app/dilemme/Eclair";
import { Couverts } from "@/app/dilemme/VisuelPlat";
import type { Cote } from "@/lib/dilemme";
import { commentaireScore, lignesBandeau, surnomResto } from "@/lib/dilemme-hype";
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
      {/* Flashs des photographes au bord du ring. */}
      <span className={styles.flash} aria-hidden="true" />
      <span className={styles.flash} aria-hidden="true" />
      <span className={styles.flash} aria-hidden="true" />
      <span className={styles.coinTexte}>
        <RestoBadge nom={plat.restaurant} variante="chip" />
        <span className={styles.nom}>{plat.nom}</span>
        <span className={styles.surnom}>{surnomResto(plat.restaurant)}</span>
      </span>
      {monVote && <span className={styles.tonVote}>Ton vote</span>}
    </div>
  );
}

/**
 * Bannière du duel du jour sur l'accueil, en affiche de combat. Deux versions : pas encore voté
 * (rappel + lien pour voter) et déjà voté (score en direct + lien vers les résultats). Le statut
 * dépend du personnage en localStorage : le rendu serveur et le premier rendu client affichent la
 * version neutre, à la même hauteur. Décomptes relus au montage et au retour sur l'onglet.
 * `basDePage` (accueil) : bande pleine largeur qui ferme la page, posée sur le pied du site. Les
 * animations d'entrée attendent que la bannière soit à l'écran, sinon elles se joueraient sans témoin.
 */
export default function CombatDuJour({ duel, basDePage = false }: { duel: EtatDuel; basDePage?: boolean }) {
  const [etat, setEtat] = useState(duel);
  const votant = useVotant();
  const pret = useSyncExternalStore(() => () => {}, () => true, () => false);
  const jour = useRef(duel.jour);
  // identifiant unique : l'accueil et un lobby du Palantir peuvent afficher la bannière en même temps
  const titreId = useId();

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

  const cadre = useRef<HTMLDivElement>(null);
  const [attend, setAttend] = useState(false);
  useEffect(() => {
    const el = cadre.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(
      ([e]) => {
        setAttend(!e.isIntersecting);
        if (e.isIntersecting) obs.disconnect();
      },
      { threshold: 0.25 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const restant = useFinDesVotes();
  const s0 = statutVote(etat, votant, pret);
  // Minuit passé, accueil resté ouvert : plus de rappel pour un duel clos.
  const s = restant === 0 && s0.statut === "a-voter" ? ({ statut: "clos" } as const) : s0;
  const choix = s.statut === "vote" ? s.choix : null;
  const { a, b } = etat.dilemme;
  const r = etat.resume;
  const lignes = lignesBandeau(a.nom, b.nom);

  return (
    <div ref={cadre} className={styles.cadre} data-bas={basDePage ? "" : undefined} data-attend={attend ? "" : undefined}>
      <section className={styles.banniere} data-statut={s.statut} aria-labelledby={titreId}>
        <p className={styles.bande}>
          <span id={titreId}>Combat du jour</span>
          <span className={styles.date}>{formatDateCourte(etat.jour)}</span>
        </p>

        <div className={styles.ring}>
          <Coin cote="a" plat={a} monVote={choix === "a"} />
          <Coin cote="b" plat={b} monVote={choix === "b"} />
          <span className={styles.etoile} aria-hidden="true" />
          <Eclair cote="a" className={styles.eclair} />
          <Eclair cote="b" className={styles.eclair} />
          <span className={styles.vs} aria-hidden="true">VS</span>
          <span className="sr-only">{a.nom} contre {b.nom}</span>
        </div>

        <div className={styles.pied}>
          {/* Rendu serveur (personnage inconnu) : place réservée à la hauteur du rappel ou du score. */}
          {(s.statut === "inconnu" || s.statut === "clos") && <span className={styles.reserve} aria-hidden="true" />}
          {s.statut === "a-voter" && (
            <p className={styles.rappel}>
              <span className={styles.rappelLigne}>
                <span className={styles.point} aria-hidden="true" />
                Tu n&apos;as pas encore voté
              </span>
              <span className={styles.compte}>
                Fin des votes dans <CompteARebours restant={restant} className={styles.chrono} />
              </span>
            </p>
          )}
          {s.statut === "vote" && (
            <div className={styles.score}>
              <p className={styles.commentaire}>{commentaireScore(r)}</p>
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

        {/* Bande pleine largeur : lignes doublées, sinon la boucle laisse un trou sur un grand écran. */}
        <Bandeau lignes={basDePage ? [...lignes, ...lignes] : lignes} className={styles.bandeau} />
      </section>
    </div>
  );
}
