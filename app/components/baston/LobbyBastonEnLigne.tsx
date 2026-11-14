"use client";

import { useId, useState } from "react";
import { ID_STAGES, STAGES } from "@/lib/baston/stages";
import { FICHES, FICHES_ORDONNEES } from "@/lib/baston/persos/fiches";
import { suisHote, type EtatLobbyEnLigne } from "@/lib/baston/reseau/lobby-en-ligne";
import { normaliserCode, RESEAU_BASTON, type ReglagesSalle } from "@/lib/baston/reseau/protocole";
import type { IdPerso } from "@/lib/baston/persos/types";
import type { ActionsSalonBaston } from "./useSalonBaston";
import styles from "./Baston.module.css";

export interface PropsLobbyBastonEnLigne {
  etat: EtatLobbyEnLigne;
  actions: ActionsSalonBaston;
  pseudo: string;
  surPseudo(p: string): void;
  perso: IdPerso;
  surPerso(p: IdPerso): void;
  surFermer(): void;
  surPrechargement?(): void;
}

const DUREES = [2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 30, 60, 99];
const EQUIPES = ["Rouge", "Bleue", "Verte", "Jaune"];

const libelleConnexion = (c: EtatLobbyEnLigne["connexion"]) =>
  c === "ouverte" ? "Connecté au serveur." : c === "connexion" ? "Connexion au serveur…" : c === "fermee" ? "Serveur injoignable." : "Hors ligne.";

/** Lobby en ligne : créer ou rejoindre une partie par son code, puis le salon (persos, équipes, réglages de l'hôte, lancement). */
export default function LobbyBastonEnLigne({ etat, actions, pseudo, surPseudo, perso, surPerso, surFermer, surPrechargement }: PropsLobbyBastonEnLigne) {
  const id = useId();
  const [code, setCode] = useState("");
  const salon = etat.salon;
  const hote = suisHote(etat);
  const moi = salon?.joueurs.find((j) => j.id === etat.moi);
  const ouverte = etat.connexion === "ouverte";
  const codeValide = normaliserCode(code) !== null;
  const regler = (r: Partial<ReglagesSalle>) => actions.regler(r);

  return (
    <aside className={styles.lobby} aria-label="La Baston du Midi en ligne">
      <p className={styles.entete}>
        <span className={styles.sur}>Combat en ligne</span>
        <button type="button" className={styles.fermer} onClick={surFermer}>Fermer</button>
      </p>
      <h2 className={styles.titre}>La Baston du Midi</h2>
      <p className={styles.statut} role="status">{libelleConnexion(etat.connexion)}</p>
      {etat.erreur && <p className={styles.erreur} role="alert">{etat.erreur}</p>}
      {etat.connexion === "fermee" && <button type="button" className={styles.boutonDiscret} onClick={actions.reessayer}>Réessayer</button>}

      {!salon && (<>
        <div className={styles.champ}>
          <label htmlFor={`${id}-pseudo`}>Ton nom</label>
          <input id={`${id}-pseudo`} type="text" maxLength={16} value={pseudo} placeholder="Anonyme" onChange={(e) => surPseudo(e.target.value)} />
        </div>
        <fieldset className={styles.groupe}>
          <legend>Ton perso</legend>
          <div className={styles.persos}>
            {FICHES_ORDONNEES.map((f) => (
              <label key={f.id} className={styles.perso}>
                <input type="radio" name={`${id}-perso`} value={f.id} checked={perso === f.id} onChange={() => surPerso(f.id)} />
                <span>{f.nom}<small>{f.sousTitre}</small></span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className={styles.menu} style={{ marginTop: 14 }}>
          <button type="button" className={styles.boutonPrincipal} disabled={!ouverte} onClick={() => actions.creer()} onPointerEnter={surPrechargement}>Créer une partie</button>
        </div>
        <form className={styles.ligneRejoindre} style={{ marginTop: 14 }} onSubmit={(e) => { e.preventDefault(); if (codeValide) actions.rejoindre(code); }}>
          <div className={styles.champ}>
            <label htmlFor={`${id}-code`}>Code de la partie</label>
            <input id={`${id}-code`} type="text" inputMode="text" autoComplete="off" maxLength={RESEAU_BASTON.longueurCode} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          </div>
          <button type="submit" className={styles.boutonSecondaire} disabled={!ouverte || !codeValide}>Rejoindre</button>
        </form>
        <section className={styles.groupe} aria-label="Parties ouvertes">
          <p className={styles.sur}>Parties ouvertes</p>
          {etat.liste.length === 0
            ? <p className={styles.statut}>Aucune partie ouverte pour l&apos;instant.</p>
            : (
              <ul className={styles.listeSalons}>
                {etat.liste.map((s) => (
                  <li key={s.code}>
                    <button type="button" className={styles.boutonDiscret} aria-label={`Rejoindre la partie ${s.code}`} onClick={() => actions.rejoindre(s.code)}>
                      {s.code} · {s.hote} · {s.joueurs}/{s.places}
                    </button>
                  </li>
                ))}
              </ul>
            )}
        </section>
      </>)}

      {salon && (<>
        <p className={styles.sur} style={{ marginTop: 10 }}>Code à donner aux autres</p>
        <p className={styles.codeSalon} data-baston-code={salon.code}>{salon.code}</p>

        <section aria-label="Joueurs">
          <ul className={styles.joueursSalon}>
            {salon.joueurs.map((j) => (
              <li key={j.id} data-baston-joueur={j.id} data-connecte={j.connecte}>
                <span>{j.nom}{j.hote ? " (hôte)" : ""}{j.id === etat.moi ? " (toi)" : ""}</span>
                <span>{FICHES[j.perso].nom}{salon.reglages.equipes ? ` · ${EQUIPES[j.equipe % EQUIPES.length]}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>

        {salon.phase === "salon" && (<>
          <fieldset className={styles.groupe}>
            <legend>Ton perso</legend>
            <div className={styles.persos}>
              {FICHES_ORDONNEES.map((f) => (
                <label key={f.id} className={styles.perso}>
                  <input type="radio" name={`${id}-perso-salon`} value={f.id} checked={moi?.perso === f.id} onChange={() => { surPerso(f.id); actions.perso(f.id); }} />
                  <span>{f.nom}<small>{f.sousTitre}</small></span>
                </label>
              ))}
            </div>
          </fieldset>

          {salon.reglages.equipes && (
            <fieldset className={styles.segments}>
              <legend>Ton équipe</legend>
              {EQUIPES.map((n, i) => (
                <label key={n} className={styles.segment}>
                  <input type="radio" name={`${id}-equipe`} value={i} checked={moi?.equipe === i} onChange={() => actions.equipe(i)} />
                  <span>{n}</span>
                </label>
              ))}
            </fieldset>
          )}

          <fieldset className={styles.segments} disabled={!hote}>
            <legend>Stage{hote ? "" : " (choisi par l'hôte)"}</legend>
            {(["hasard", ...ID_STAGES] as const).map((s) => (
              <label key={s} className={styles.segment}>
                <input type="radio" name={`${id}-stage`} value={s} checked={salon.reglages.stage === s} onChange={() => regler({ stage: s })} />
                <span>{s === "hasard" ? "Au hasard" : STAGES[s].nom}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className={styles.groupe} disabled={!hote}>
            <legend>Règles{hote ? "" : " (choisies par l'hôte)"}</legend>
            <div className={styles.ligneChamp}>
              <label htmlFor={`${id}-stocks`}>Stocks</label>
              <input id={`${id}-stocks`} type="number" min={1} max={99} value={salon.reglages.stocks} onChange={(e) => regler({ stocks: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })} />
            </div>
            <div className={styles.ligneChamp}>
              <label htmlFor={`${id}-duree`}>Durée</label>
              <select id={`${id}-duree`} value={salon.reglages.dureeMin === null ? "aucune" : String(salon.reglages.dureeMin)} onChange={(e) => regler({ dureeMin: e.target.value === "aucune" ? null : Number(e.target.value) })}>
                {DUREES.map((d) => <option key={d} value={d}>{d} min</option>)}
                <option value="aucune">Sans limite</option>
              </select>
            </div>
            <label className={styles.caseAcocher}>
              <input type="checkbox" checked={salon.reglages.equipes} onChange={(e) => regler({ equipes: e.target.checked })} />
              Équipes
            </label>
            <label className={styles.caseAcocher}>
              <input type="checkbox" checked={salon.reglages.tirAllie} onChange={(e) => regler({ tirAllie: e.target.checked })} />
              Tir allié
            </label>
            <label className={styles.caseAcocher}>
              <input type="checkbox" checked={salon.reglages.visible} onChange={(e) => regler({ visible: e.target.checked })} />
              Visible dans la liste des parties
            </label>
          </fieldset>
        </>)}

        {salon.phase !== "salon" && <p className={styles.statut}>Match en cours.</p>}

        <div className={styles.pied}>
          <div className={styles.menu}>
            {hote && salon.phase === "salon" && (
              <button type="button" className={styles.boutonPrincipal} onClick={actions.lancer} onPointerEnter={surPrechargement} onFocus={surPrechargement}>Lancer la partie</button>
            )}
            {!hote && salon.phase === "salon" && <p className={styles.statut}>L&apos;hôte lancera la partie.</p>}
            <button type="button" className={styles.boutonDanger} onClick={actions.quitter}>Quitter la partie</button>
          </div>
        </div>
      </>)}
    </aside>
  );
}
