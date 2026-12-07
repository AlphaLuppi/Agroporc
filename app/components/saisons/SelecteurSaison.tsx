"use client";

import { useEffect, useState } from "react";
import { IDS_SAISONS, SAISONS, type IdSaison } from "@/lib/saisons/config";
import { PARAM_SAISON, saisonDuJour, SAISON_AUCUNE } from "@/lib/saisons/calendrier";
import { changerSaison, ecouterSaison, lireSaison } from "@/lib/saisons/dom";

/** Valeurs du sélecteur : le calendrier, une saison, ou aucune. */
const AUTO = "auto";

/**
 * Sélecteur de saison, en DÉVELOPPEMENT seulement (monté par app/layout.tsx hors production) :
 * essayer chaque saison sur chaque thème sans attendre la bonne date. Le choix est noté dans l'URL
 * (`?saison=`), comme le forçage à la main ; « Calendrier » revient à la date du jour.
 */
export function SelecteurSaison() {
  const [valeur, setValeur] = useState<string>(AUTO);
  const [ouvert, setOuvert] = useState(false);

  useEffect(() => {
    const maj = () => {
      const forcee = new URLSearchParams(window.location.search).get(PARAM_SAISON);
      setValeur(forcee ? (forcee === SAISON_AUCUNE ? SAISON_AUCUNE : lireSaison() ?? SAISON_AUCUNE) : AUTO);
    };
    maj();
    return ecouterSaison(maj);
  }, []);

  const choisir = (v: string) => {
    if (v === AUTO) {
      const url = new URL(window.location.href);
      url.searchParams.delete(PARAM_SAISON);
      window.history.replaceState(window.history.state, "", url);
      const s = saisonDuJour(new Date());
      if (s) document.documentElement.setAttribute("data-saison", s);
      else document.documentElement.removeAttribute("data-saison");
      setValeur(AUTO);
      return;
    }
    changerSaison(v === SAISON_AUCUNE ? null : (v as IdSaison));
  };

  return (
    <div className="pdj-dev-saison" data-ouvert={ouvert ? "" : undefined}>
      <button type="button" onClick={() => setOuvert((o) => !o)} aria-expanded={ouvert} title="Saison (développement)">
        Saison
      </button>
      {ouvert && (
        <select aria-label="Saison (développement)" value={valeur} onChange={(e) => choisir(e.target.value)}>
          <option value={AUTO}>Calendrier ({saisonDuJour(new Date()) ? SAISONS[saisonDuJour(new Date())!].nom : "aucune"})</option>
          {IDS_SAISONS.map((id) => <option key={id} value={id}>{SAISONS[id].nom}</option>)}
          <option value={SAISON_AUCUNE}>Aucune</option>
        </select>
      )}
    </div>
  );
}
