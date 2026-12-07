/**
 * La saison vue du navigateur : elle vit dans l'attribut `data-saison` de <html>, posé avant le
 * premier rendu par le script du <head> (`scriptSaison`, app/layout.tsx). Les accessoires en CSS,
 * le canvas des particules et les scènes 3D (tigre, Macron) la lisent toutes au même endroit.
 */
import { ATTRIBUT_SAISON, estIdSaison, PARAM_SAISON, SAISON_AUCUNE } from "./calendrier";
import type { IdSaison } from "./config";

/** Saison affichée (null : aucune, ou côté serveur). */
export function lireSaison(): IdSaison | null {
  if (typeof document === "undefined") return null;
  const v = document.documentElement.getAttribute(ATTRIBUT_SAISON);
  return estIdSaison(v) ? v : null;
}

/** Appelle `rappel` à chaque changement de saison ou de thème ; retourne de quoi se désabonner. */
export function ecouterSaison(rappel: () => void): () => void {
  const obs = new MutationObserver(rappel);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: [ATTRIBUT_SAISON, "data-theme"] });
  return () => obs.disconnect();
}

/**
 * Change la saison affichée (sélecteur de développement) et la note dans l'URL (`?saison=`), pour
 * qu'un rechargement la garde. null coupe la saison (`?saison=aucune`).
 */
export function changerSaison(id: IdSaison | null): void {
  const html = document.documentElement;
  if (id) html.setAttribute(ATTRIBUT_SAISON, id);
  else html.removeAttribute(ATTRIBUT_SAISON);
  const url = new URL(window.location.href);
  url.searchParams.set(PARAM_SAISON, id ?? SAISON_AUCUNE);
  window.history.replaceState(window.history.state, "", url);
}

/** Le visiteur préfère moins d'animations. */
export function mouvementReduit(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
