/**
 * Validation des messages texte du client (PUR) : forme, types et bornes ; tout ce qui ne passe pas rend `null` (message ignoré).
 */
import { ID_STAGES } from "../stages";
import { ID_PERSOS, type IdPerso } from "../persos/types";
import { RESEAU_BASTON, type MessageClient, type ReglagesSalle } from "./protocole";

const entier = (v: unknown, a: number, b: number): v is number => typeof v === "number" && Number.isInteger(v) && v >= a && v <= b;
const chaine = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;

function reglages(v: unknown): Partial<ReglagesSalle> | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Record<string, unknown>, out: Partial<ReglagesSalle> = {};
  if (r.stage !== undefined) { if (r.stage !== "hasard" && !(ID_STAGES as readonly unknown[]).includes(r.stage)) return null; out.stage = r.stage as ReglagesSalle["stage"]; }
  if (r.stocks !== undefined) { if (!entier(r.stocks, 1, 99)) return null; out.stocks = r.stocks; }
  if (r.dureeMin !== undefined) { if (r.dureeMin !== null && !entier(r.dureeMin, 2, 99)) return null; out.dureeMin = r.dureeMin as number | null; }
  for (const k of ["equipes", "tirAllie", "visible"] as const) if (r[k] !== undefined) { if (typeof r[k] !== "boolean") return null; out[k] = r[k] as boolean; }
  return out;
}

export function lireMessageClient(brut: string): MessageClient | null {
  if (brut.length > RESEAU_BASTON.tailleMaxTexte) return null;
  let m: Record<string, unknown>;
  try { m = JSON.parse(brut); } catch { return null; }
  if (!m || typeof m !== "object" || typeof m.t !== "string") return null;
  switch (m.t) {
    case "bonjour": {
      if (!entier(m.v, 0, 1000) || !chaine(m.nom, 64)) return null;
      const r = m.reprise as Record<string, unknown> | undefined;
      if (r !== undefined && (!r || !chaine(r.code, 8) || !entier(r.joueur, 0, 2 ** 31) || !chaine(r.jeton, 128))) return null;
      return { t: "bonjour", v: m.v, nom: m.nom, ...(r ? { reprise: { code: r.code as string, joueur: r.joueur as number, jeton: r.jeton as string } } : {}) };
    }
    case "liste": case "quitter": case "lancer": case "revanche": case "emprunt": return { t: m.t };
    case "creer": {
      const r = m.reglages === undefined ? {} : reglages(m.reglages);
      if (!r || (m.nom !== undefined && !chaine(m.nom, 64))) return null;
      return { t: "creer", reglages: r, ...(m.nom !== undefined ? { nom: m.nom as string } : {}) };
    }
    case "rejoindre":
      if (!chaine(m.code, 8) || (m.nom !== undefined && !chaine(m.nom, 64))) return null;
      return { t: "rejoindre", code: m.code, ...(m.nom !== undefined ? { nom: m.nom as string } : {}) };
    case "equipe": return entier(m.equipe, 0, 5) ? { t: "equipe", equipe: m.equipe } : null;
    case "couleur": return entier(m.couleur, 0, 5) ? { t: "couleur", couleur: m.couleur } : null;
    case "perso": return (ID_PERSOS as readonly unknown[]).includes(m.perso) ? { t: "perso", perso: m.perso as IdPerso } : null;
    case "reglages": { const r = reglages(m.reglages); return r ? { t: "reglages", reglages: r } : null; }
    case "ping": return typeof m.c === "number" && Number.isFinite(m.c) ? { t: "ping", c: m.c } : null;
    default: return null;
  }
}
