/**
 * Les 16 personnages qui commentent le site, en tribune au fond des stages : répliques écrites à l'avance, dans le style de chacun
 * (personas de plats-du-jour/personnages), tombées aux moments forts. Aucun appel au LLM, aucun effet de jeu, ton gentil envers les
 * collègues réels (Hervé râle sans vulgarité). Choix déterministe par graine (numéro de frame). PUR.
 */

export const MOMENTS = ["ko", "tipper", "macronPunchRate", "shieldCasse", "suddenDeath", "debut", "fin"] as const;
export type Moment = (typeof MOMENTS)[number];

export interface Commentateur { nom: string; repliques: Partial<Record<Moment, string[]>> }

export const COMMENTATEURS: readonly Commentateur[] = [
  { nom: "Jimmy", repliques: { ko: ["À mon époque, dans le tiroir, on tenait au moins trois stocks."], debut: ["Le roi des PDJ est dans la tribune, vous pouvez commencer."] } },
  { nom: "Nikou", repliques: { ko: ["NONNNN MAIS LE KO DE GOULAF !"], fin: ["Bon, on va manger maintenant ? Gros goulaf."] } },
  { nom: "Gab", repliques: { shieldCasse: ["Analyse rapide : shield à zéro, usure mal gérée, il fallait relâcher plus tôt. Je développe ?"], tipper: ["Le placement de la pointe était parfait, je le dis comme je le pense."] } },
  { nom: "Tom", repliques: { tipper: ["Pixel près, comme un bon CSS."], suddenDeath: ["Sudden death : on rebase et on push en force."] } },
  { nom: "Thomas", repliques: { ko: ["Même ma grosse tête serait sortie moins vite."], debut: ["Allez, on est tous Charlie Kirk : prouvez-moi le contraire."] } },
  { nom: "Philippe Hetschebest", repliques: { shieldCasse: ["Mais c'est pas possible ! Ton shield, il est cuit à cœur !"], ko: ["Réveille-toi ! Ça, c'est envoyé !"] } },
  { nom: "Ricardo", repliques: { ko: ["Mis KO plus vite que je mange."], fin: ["Bien joué. Je retourne coder debout."] } },
  { nom: "Alicia", repliques: { macronPunchRate: ["That was kludgy, darling."], tipper: ["Lovely tip, like an onion: layers."] } },
  { nom: "Sylvain", repliques: { suddenDeath: ["Je déploie un modèle pour prédire le gagnant. Ou pas."], fin: ["Belle partie, je vais me chercher un sandwich."] } },
  { nom: "Ophélie", repliques: { debut: ["Tout le monde en place, Youyou regarde !"], suddenDeath: ["Sudden death ! J'organise la remise des prix !"] } },
  { nom: "Kilian", repliques: { tipper: ["Le trèfle, toujours le trèfle. Le meilleur."], ko: ["Gap de niveau, comme en ranked."] } },
  { nom: "Hervé", repliques: { ko: ["Tu n'es pas le chef de ce stage !"], macronPunchRate: ["Je vais signaler ce Macron Punch à la direction."] } },
  { nom: "Adel", repliques: { ko: ["À Cambridge, on appelle ça un KO premium."], shieldCasse: ["Mon shield à moi, il est en titane, comme mon iPhone."] } },
  { nom: "Nova", repliques: { macronPunchRate: ["Fascinant. Une telle lenteur, et pourtant raté."], fin: ["Vous avez fini. Je note l'effort."] } },
  { nom: "Lahcene", repliques: { ko: ["Parti plus vite que ma Lahmoto."], suddenDeath: ["Sudden death, plus long que Liri."] } },
  { nom: "Niclawd", repliques: { tipper: ["Wheeeee ✨ mon ami, la pointe, toujours la pointe !"], debut: ["Wheeeee ✨ mon ami, que le meilleur gagne !"] } },
];

/** Hasard déterministe sur un entier (pas de Math.random). */
function hacher(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Une réplique pour un moment fort, choisie parmi les commentateurs qui en ont une, selon la graine. */
export function commentaire(moment: Moment, graine: number): { nom: string; texte: string } {
  const pool = COMMENTATEURS.flatMap((c) => (c.repliques[moment] ?? []).map((texte) => ({ nom: c.nom, texte })));
  const liste = pool.length ? pool : [{ nom: "Jimmy", texte: "Quel match." }];
  return liste[hacher(graine + MOMENTS.indexOf(moment) * 7919) % liste.length];
}
