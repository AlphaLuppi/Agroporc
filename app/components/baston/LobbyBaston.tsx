"use client";

import { useId } from "react";
import { ID_STAGES, STAGES } from "@/lib/baston/stages";
import { FICHES_ORDONNEES } from "@/lib/baston/persos/fiches";
import type { ConfigLobby } from "@/lib/baston/lobby";
import type { ReglagesBaston } from "@/lib/baston/reglages";
import type { IdPerso } from "@/lib/baston/persos/types";
import LiaisonsBaston from "./LiaisonsBaston";
import styles from "./Baston.module.css";

export interface PropsLobbyBaston {
  config: ConfigLobby;
  surConfig(c: ConfigLobby): void;
  surLancer(): void;
  surFermer(): void;
  reglages: ReglagesBaston;
  surReglages(r: ReglagesBaston): void;
  erreur?: string | null;
  surPrechargement?(): void;
}

const DUREES = [2, 3, 4, 5, 6, 7, 8, 10, 15, 20, 30, 60, 99];

/** Lobby d'entraînement : perso, stage (ou hasard), règles, adversaires immobiles, touches. */
export default function LobbyBaston({ config, surConfig, surLancer, surFermer, reglages, surReglages, erreur, surPrechargement }: PropsLobbyBaston) {
  const id = useId();
  const maj = (p: Partial<ConfigLobby>) => surConfig({ ...config, ...p });
  const adv = config.adversaires;
  return (
    <aside className={styles.lobby} aria-label="La Baston du Midi">
      <p className={styles.entete}>
        <span className={styles.sur}>Combat de plateforme</span>
        <button type="button" className={styles.fermer} onClick={surFermer}>Fermer</button>
      </p>
      <h2 className={styles.titre}>La Baston du Midi</h2>
      {erreur && <p className={styles.erreur} role="alert">{erreur}</p>}

      <fieldset className={styles.groupe}>
        <legend>Ton perso</legend>
        <div className={styles.persos}>
          {FICHES_ORDONNEES.map((f) => (
            <label key={f.id} className={styles.perso}>
              <input type="radio" name={`${id}-perso`} value={f.id} checked={config.perso === f.id} onChange={() => maj({ perso: f.id })} />
              <span>{f.nom}<small>{f.sousTitre}</small></span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.segments}>
        <legend>Stage</legend>
        {(["hasard", ...ID_STAGES] as const).map((s) => (
          <label key={s} className={styles.segment}>
            <input type="radio" name={`${id}-stage`} value={s} checked={config.stage === s} onChange={() => maj({ stage: s })} />
            <span>{s === "hasard" ? "Au hasard" : STAGES[s].nom}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className={styles.groupe}>
        <legend>Règles</legend>
        <div className={styles.ligneChamp}>
          <label htmlFor={`${id}-stocks`}>Stocks</label>
          <input id={`${id}-stocks`} type="number" min={1} max={99} value={config.stocks} onChange={(e) => maj({ stocks: Math.max(1, Math.min(99, Number(e.target.value) || 1)) })} />
        </div>
        <div className={styles.ligneChamp}>
          <label htmlFor={`${id}-duree`}>Durée</label>
          <select id={`${id}-duree`} value={config.dureeMin === null ? "aucune" : String(config.dureeMin)} onChange={(e) => maj({ dureeMin: e.target.value === "aucune" ? null : Number(e.target.value) })}>
            {DUREES.map((d) => <option key={d} value={d}>{d} min</option>)}
            <option value="aucune">Sans limite</option>
          </select>
        </div>
        <label className={styles.caseAcocher}>
          <input type="checkbox" checked={config.equipes} onChange={(e) => maj({ equipes: e.target.checked })} />
          Équipes (toi contre tous)
        </label>
        <label className={styles.caseAcocher}>
          <input type="checkbox" checked={config.tirAllie} onChange={(e) => maj({ tirAllie: e.target.checked })} />
          Tir allié
        </label>
        <label className={styles.caseAcocher}>
          <input type="checkbox" checked={config.tapJump} onChange={(e) => maj({ tapJump: e.target.checked })} />
          Tap jump (stick vers le haut pour sauter)
        </label>
      </fieldset>

      <fieldset className={styles.groupe}>
        <legend>Adversaires d&apos;entraînement</legend>
        <div className={styles.ligneChamp}>
          <label htmlFor={`${id}-nbAdversaires`}>Nombre</label>
          <select id={`${id}-nbAdversaires`} value={adv.length} onChange={(e) => {
            const n = Number(e.target.value);
            maj({ adversaires: Array.from({ length: n }, (_, i) => adv[i] ?? FICHES_ORDONNEES[(i + 5) % 6].id) });
          }}>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        {adv.map((p, i) => (
          <div key={i} className={styles.ligneChamp}>
            <label htmlFor={`${id}-adv${i}`}>Adversaire {i + 1}</label>
            <select id={`${id}-adv${i}`} value={p} onChange={(e) => maj({ adversaires: adv.map((x, k) => (k === i ? (e.target.value as IdPerso) : x)) })}>
              {FICHES_ORDONNEES.map((f) => <option key={f.id} value={f.id}>{f.nom}</option>)}
            </select>
          </div>
        ))}
      </fieldset>

      <details className={styles.groupe}>
        <summary>Touches et manette</summary>
        <LiaisonsBaston reglages={reglages} surReglages={surReglages} />
      </details>

      <div className={styles.pied}>
        <button type="button" className={styles.boutonPrincipal} onClick={surLancer} onPointerEnter={surPrechargement} onFocus={surPrechargement}>Lancer l&apos;entraînement</button>
      </div>
    </aside>
  );
}
