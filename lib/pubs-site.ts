/**
 * Pubs latérales du site (PUR, testé) : deux catalogues de variantes « putaclic » façon miniature YouTube, et leur tirage au hasard.
 * - `PUBS_PARTENAIRES` : les pubs de trois sites amis (`PARTENAIRES`). Leur bouton est un vrai lien.
 * - `PUBS_SITE` : les fausses pubs des restaurants d’Agroparc.
 * Toutes les pubs latérales sont cachées par défaut : le code secret « pub » les affiche (partenaires et restaurants), le retaper les enlève.
 * Aucun `Math.random` ici : le générateur est un paramètre. Le rendu est dans `app/components/PubsLaterales.tsx`. Les panneaux 3D du
 * Palantir ont leur propre catalogue (`lib/agroparc3d/pubs.ts`).
 */

/** Code secret à taper au clavier pour afficher les pubs latérales, ou les enlever (`lib/code-secret.ts`). */
export const CODE_PUBS = "pub";
/** Clé `localStorage` : « 1 » quand les pubs latérales sont affichées dans ce navigateur. */
export const CLE_PUBS = "pdj-pubs";

/** Mise en page de la pub. */
export type GabaritPub = "miniature" | "choc" | "promo" | "temoin";

export interface PubSite {
  /** identifiant stable, unique */
  id: string;
  /** slug du restaurant (`lib/restaurants.ts`) ou clé du site partenaire (`PARTENAIRES`) */
  annonceur: string;
  gabarit: GabaritPub;
  /** étiquette criarde en haut (« CHOC », « EXCLU ») */
  badge: string;
  /** le gros titre, en capitales */
  accroche: string;
  /** la petite phrase sous le titre */
  sous: string;
  /** texte du bouton : décor pour un restaurant, lien vers le site pour un partenaire */
  cta: string;
}

/** Site ami. Le bouton de sa pub ouvre le vrai site dans un nouvel onglet. */
export interface Partenaire {
  /** clé stable, distincte des slugs de restaurants */
  cle: string;
  /** nom du site, repris dans le libellé accessible du lien */
  nom: string;
  /** domaine affiché sur la pub */
  domaine: string;
  url: string;
  /** couleur d'accent, lisible sur le fond quasi noir des pubs */
  couleur: string;
  /** contenu SVG au gabarit lucide : viewBox 0 0 24 24, trait 2 px, currentColor */
  picto: string;
  /** visage de l'auteur du site, montré sur la miniature. Les témoignages gardent un visage tiré au hasard. */
  visage: string;
}

/** Micro (lucide `mic`). */
const PICTO_MICRO = '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>';
/** Journal (lucide `newspaper`). */
const PICTO_JOURNAL =
  '<path d="M15 18h-5"/><path d="M18 14h-8"/><path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2"/><rect width="8" height="4" x="10" y="6" rx="1"/>';
/** Toque de diplômé (lucide `graduation-cap`). */
const PICTO_DIPLOME =
  '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>';

export const PARTENAIRES: readonly Partenaire[] = [
  { cle: "papiers_ia", nom: "Papiers IA du jour", domaine: "podcast.toam.tech", url: "https://podcast.toam.tech", couleur: "#e0482b", picto: PICTO_MICRO, visage: "/avatars/toam.webp" },
  { cle: "fellow_news", nom: "Fellow News", domaine: "fellow.news", url: "https://www.fellow.news", couleur: "#8da8ff", picto: PICTO_JOURNAL, visage: "/avatars/gab.webp" },
  { cle: "alcoria", nom: "Alcoria", domaine: "alcoria.fr", url: "https://alcoria.fr", couleur: "#fabb3c", picto: PICTO_DIPLOME, visage: "/avatars/gab.webp" },
];

type Ligne = [GabaritPub, string, string, string, string];

/**
 * Pubs des sites partenaires, sur le ton de celles des restaurants. Les faits viennent des sites eux-mêmes (décembre 2026) : aucun
 * chiffre inventé sur une vraie activité.
 */
const CATALOGUE_PARTENAIRES: Record<string, Ligne[]> = {
  papiers_ia: [
    ["miniature", "10 ÉPISODES", "J'AI ÉCOUTÉ LES 10 ÉPISODES DES BASES. DANS L'ORDRE.", "(je comprends enfin l'IA)", "ÉCOUTER LA SUITE"],
    ["choc", "INCROYABLE", "TROIS VOIX T'EXPLIQUENT LES PAPIERS DE RECHERCHE", "Pendant ce temps, tu manges ton plat du jour.", "TENDRE L'OREILLE"],
    ["promo", "LUN-VEN", "DE LA RECHERCHE EN IA DU LUNDI AU VENDREDI", "Le week-end, même les papiers se reposent.", "JE M'ABONNE"],
    ["temoin", "TÉMOIGNAGE", "« ON M'A LU À VOIX HAUTE. ENFIN QUELQU'UN M'A COMPRIS. »", "Un papier de recherche, ému.", "ÉCOUTER L'ÉPISODE"],
    ["miniature", "ENQUÊTE", "CE PODCAST REFUSE DE PUBLIER (ET C'EST VOULU)", "Pas de papier assez solide, pas d'épisode.", "SAVOIR POURQUOI"],
    ["choc", "ALERTE", "TON COLLÈGUE COMPREND L'IA. IL NE DIT PAS COMMENT.", "Indice : il met ses écouteurs à midi.", "DÉCOUVRIR LE SECRET"],
  ],
  fellow_news: [
    ["miniature", "9 H 45", "CHAQUE MATIN À 9 H 45, IL SAIT TOUT SUR L'IA", "(il a lu le briefing)", "LIRE LE BRIEFING"],
    ["choc", "VERDICT", "MAJEUR, NOTABLE OU BRUIT : CHAQUE ANNONCE IA EST JUGÉE", "Même celles qui se croyaient majeures.", "VOIR LES VERDICTS"],
    ["promo", "-100 %", "DE VEILLE IA À FAIRE SOI-MÊME", "Une trentaine de sources lues chaque jour pour toi.", "JE M'INSCRIS"],
    ["temoin", "TÉMOIGNAGE", "« JE SUIS SORTI CE MATIN. FELLOW M'A DÉJÀ JUGÉ NOTABLE. »", "Un modèle de langage, vexé.", "LIRE SON VERDICT"],
    ["miniature", "EN FRANÇAIS", "TOUTE L'ACTU DE L'IA… EN FRANÇAIS ?!", "Traduite, triée et jugée.", "VOIR L'ÉDITION"],
    ["choc", "LENTEUR", "GAB MANGE TRÈS LENTEMENT. SA VEILLE IA, TRÈS VITE.", "Édition du matin, puis une à 13 h.", "VOIR LA VEILLE"],
  ],
  alcoria: [
    ["miniature", "AVIGNON", "IL DEMANDE « COPILOT OU MISTRAL ? ». LA RÉPONSE VA TE SURPRENDRE.", "Spoiler : ça commence par un audit.", "VOIR LA RÉPONSE"],
    ["promo", "4,8 / 5", "DE NOTE MOYENNE EN FIN DE FORMATION", "Plus de 150 personnes formées, par groupes de 8.", "JE ME FORME"],
    ["choc", "EN DIRECT", "PENDANT TON PLAT DU JOUR, UN AGENT IA RÉPOND À TES CLIENTS", "Sur mesure. Lui ne prend pas de pause de midi.", "VOIR LES AGENTS"],
    ["temoin", "TÉMOIGNAGE", "« J'ÉTAIS UN TABLEUR EXCEL. AUJOURD'HUI, JE SUIS UN AGENT IA. »", "Un fichier .xlsx, reconverti.", "LIRE SON HISTOIRE"],
    ["miniature", "AUDIT", "ILS ONT AUDITÉ SON ENTREPRISE. IL N'EN REVIENT PAS.", "L'état des lieux, puis le plan.", "VOIR L'AUDIT"],
    ["choc", "EXCLU", "CHAQUE MOIS, L'IA CHANGE. TON ENTREPRISE AUSSI ?", "Le rapport mensuel trie les nouveautés pour toi.", "LIRE LE RAPPORT"],
  ],
};

const CATALOGUE: Record<string, Ligne[]> = {
  bistrot_trefle: [
    ["miniature", "30 JOURS", "J'AI MANGÉ AU TRÈFLE PENDANT 30 JOURS", "(ça tourne BIEN)", "VOIR LA SUITE"],
    ["choc", "CHOC", "LES NUTRITIONNISTES LE DÉTESTENT", "Son secret : un trèfle à quatre feuilles.", "DÉCOUVRIR LE SECRET"],
    ["promo", "-100 %", "DE MALCHANCE SUR TOUTE LA CARTE", "Offre valable jusqu'à ce midi. Comme tous les midis.", "J'EN PROFITE"],
    ["temoin", "TÉMOIGNAGE", "« J'AI TROUVÉ UN TRÈFLE DANS MON ASSIETTE. J'AI GAGNÉ AU LOTO. »", "Un client, probablement.", "LIRE SON HISTOIRE"],
    ["miniature", "ENQUÊTE", "CE BISTROT CACHE UNE 5ᵉ FEUILLE ?!", "Les experts sont formels : non.", "LA VÉRITÉ ICI"],
    ["choc", "URGENT", "QUATRE FEUILLES. ZÉRO REGRET.", "Un homme finit son assiette. Il recommande la même.", "LIRE L'ARTICLE"],
  ],
  pause_gourmande: [
    ["miniature", "DISPARUE", "ELLE PREND UNE PAUSE. ELLE NE REVIENT JAMAIS.", "(retrouvée au dessert)", "VOIR LA SUITE"],
    ["promo", "-200 %", "SUR LA MODÉRATION", "Cumulable avec un deuxième dessert.", "JE CRAQUE"],
    ["choc", "INTERDIT", "TON CHEF NE VEUT PAS QUE TU VOIES ÇA", "Une pause de deux heures. Gourmande.", "REGARDER QUAND MÊME"],
    ["temoin", "TÉMOIGNAGE", "« J'Y SUIS ALLÉ POUR UN CAFÉ. J'AI REPRIS DEUX FOIS DU GRATIN. »", "Un collègue, toujours en pause.", "LIRE SON HISTOIRE"],
    ["miniature", "SCIENCE", "1 PAUSE = 3 SIESTES", "La science confirme (pas vraiment).", "L'ÉTUDE COMPLÈTE"],
    ["choc", "ALERTE", "TA PAUSE DURE UNE HEURE. LE SOUVENIR, TOUTE LA VIE.", "Les RH ne sont pas au courant.", "NE PAS PRÉVENIR LES RH"],
  ],
  truck_muche: [
    ["miniature", "200 KM/H", "IL DOUBLE UNE AMBULANCE EN FOOD TRUCK", "(les frites sont arrivées chaudes)", "VOIR LA VIDÉO"],
    ["promo", "FLASHÉ", "FRITES À 200 KM/H", "Flashé trois fois. Toujours à l'heure.", "JE MONTE"],
    ["choc", "ALERTE", "LE TRUCK EST GARÉ. JE RÉPÈTE : LE TRUCK EST GARÉ.", "Ceci n'est pas un exercice.", "COURIR"],
    ["temoin", "TÉMOIGNAGE", "« JE L'AI SUIVI SUR TROIS RONDS-POINTS. AUCUN REGRET. »", "Un piéton essoufflé.", "LIRE SON HISTOIRE"],
    ["miniature", "INCROYABLE", "ELSA FAIT ÇA AVEC UNE SEULE SPATULE", "Tu ne devineras jamais la suite.", "DEVINER QUAND MÊME"],
    ["choc", "EXCLU", "CE CAMION N'A PAS DE MARCHE ARRIÈRE", "Il ne recule devant rien. Surtout pas la sauce.", "LIRE L'ARTICLE"],
  ],
  basilic_ngo: [
    ["miniature", "7 JOURS", "J'AI MANGÉ QUE DU VERT PENDANT 7 JOURS", "(je photosynthétise)", "VOIR LA SUITE"],
    ["promo", "100 %", "FEUILLES. 0 % EXCUSES.", "Garanti sans regret, sauf pour la salade.", "JE BROUTE"],
    ["choc", "SCANDALE", "LES VACHES SONT FURIEUSES", "Il mange leur salade avant elles.", "LEUR RÉACTION"],
    ["temoin", "TÉMOIGNAGE", "« DEPUIS BASILIC N'GO, MES COLLÈGUES M'ARROSENT LE MATIN. »", "Un client en pleine croissance.", "LIRE SON HISTOIRE"],
    ["miniature", "VIRAL", "CE BOWL A CHANGÉ MA VIE", "Bon, surtout mon midi.", "MA NOUVELLE VIE"],
    ["choc", "RÉVÉLATION", "SI C'EST PAS VERT, C'EST PAS NOUS", "Un daltonien témoigne.", "LIRE L'ARTICLE"],
  ],
  dubble: [
    ["miniature", "GÊNANT", "IL COMMANDE UN SIMPLE. LE SERVEUR RIT.", "(il repart avec deux)", "VOIR LA SCÈNE"],
    ["promo", "x2", "2 BURGERS POUR LE PRIX DE 2", "L'offre que personne n'attendait.", "JE DOUBLE"],
    ["choc", "CHOC", "DOUBLE STEAK. DOUBLE FROMAGE. DOUBLE SIESTE.", "Son après-midi ne s'en est jamais remis.", "LIRE L'ARTICLE"],
    ["temoin", "TÉMOIGNAGE", "« J'AI DEMANDÉ LA MOITIÉ. ON M'EN A MIS DEUX. »", "Un client. Enfin, deux.", "LIRE SON HISTOIRE"],
    ["miniature", "ILLUSION", "J'AI VU DOUBLE (C'ÉTAIT NORMAL)", "Les opticiens détestent cette adresse.", "REVOIR DEUX FOIS"],
    ["choc", "MATHS", "TOUT EN DOUBLE, MÊME TOI", "Les chercheurs ne l'expliquent pas.", "COMPTER SOI-MÊME"],
  ],
  la_mijote: [
    ["miniature", "DEPUIS 1987", "CETTE COCOTTE MIJOTE DEPUIS 1987", "Personne n'ose l'éteindre.", "SOULEVER LE COUVERCLE"],
    ["promo", "24 H / 24", "LA COCOTTE NE DORT JAMAIS", "Toi, après, si.", "JE MIJOTE"],
    ["choc", "JALOUSIE", "LES GRANDS-MÈRES SONT JALOUSES", "Elle refuse de donner sa recette.", "LA RECETTE (NON)"],
    ["temoin", "TÉMOIGNAGE", "« J'AI SOULEVÉ LE COUVERCLE. J'AI PLEURÉ. »", "Un client ému, encore à table.", "LIRE SON HISTOIRE"],
    ["miniature", "3 HEURES", "3 HEURES DE CUISSON. 4 MINUTES DANS TON ASSIETTE.", "(record battu ce midi)", "VOIR LE RECORD"],
    ["choc", "MYSTÈRE", "MÊME COCOTTE. MÊME FEU. DEPUIS 1987.", "Les pompiers ont arrêté de venir.", "LIRE L'ARTICLE"],
  ],
  vival: [
    ["miniature", "47 TOPPINGS", "IL COMPOSE SA SALADE. ÇA DÉGÉNÈRE.", "47 toppings. Un seul bol.", "VOIR LE BOL"],
    ["promo", "OUVERT", "MÊME QUAND TOI TU NE L'ES PAS", "Horaires plus solides que ta motivation.", "J'Y VAIS"],
    ["choc", "TERREUR", "LE BAR À SALADES QUE LES LÉGUMES REDOUTENT", "Une tomate cerise brise le silence.", "SON TÉMOIGNAGE"],
    ["temoin", "TÉMOIGNAGE", "« JE VENAIS POUR DES PILES. JE SUIS REPARTI AVEC DU TABOULÉ. »", "Un client, sans piles.", "LIRE SON HISTOIRE"],
    ["miniature", "ERREUR", "J'AI PESÉ MA SALADE", "Le ticket m'a regardé dans les yeux.", "VOIR LE TICKET"],
    ["choc", "SANS PITIÉ", "LE PANIER QUI NE PARDONNE PAS", "Il voulait juste un sandwich.", "LIRE L'ARTICLE"],
  ],
};

function construire(catalogue: Record<string, Ligne[]>): PubSite[] {
  return Object.entries(catalogue).flatMap(([annonceur, lignes]) =>
    lignes.map(([gabarit, badge, accroche, sous, cta], i) => ({ id: `${annonceur}-${i + 1}`, annonceur, gabarit, badge, accroche, sous, cta })),
  );
}

/** Fausses pubs des restaurants, ajoutées au tirage par le code « pub ». */
export const PUBS_SITE: readonly PubSite[] = construire(CATALOGUE);
/** Pubs des sites partenaires, toujours au tirage. */
export const PUBS_PARTENAIRES: readonly PubSite[] = construire(CATALOGUE_PARTENAIRES);
const PUBS_TOUTES: readonly PubSite[] = [...PUBS_PARTENAIRES, ...PUBS_SITE];
const PARTENAIRE = new Map(PARTENAIRES.map((p) => [p.cle, p]));

/** Pubs au tirage : celles des partenaires, plus celles des restaurants avec `avecRestos` (les pubs affichées par le code « pub » tirent dans toutes). */
export function poolPubs(avecRestos: boolean): readonly PubSite[] {
  return avecRestos ? PUBS_TOUTES : PUBS_PARTENAIRES;
}

/** Site partenaire annonceur d'une pub. `undefined` pour une pub de restaurant. */
export function partenaireDe(pub: PubSite): Partenaire | undefined {
  return PARTENAIRE.get(pub.annonceur);
}

/**
 * Tire une pub au hasard dans `catalogue` (`PUBS_SITE` par défaut). `eviter.ids` : pubs à ne pas ressortir (celle affichée).
 * `eviter.annonceurs` et `eviter.gabarits` : annonceurs et mises en page à éviter (ceux de l'autre côté de l'écran). Si les
 * exclusions vident le catalogue, elles sont relâchées dans cet ordre : gabarits, annonceurs, puis ids.
 */
export function tirerPub(
  alea: () => number,
  eviter: { ids?: readonly string[]; annonceurs?: readonly string[]; gabarits?: readonly GabaritPub[] } = {},
  catalogue: readonly PubSite[] = PUBS_SITE,
): PubSite {
  const ids = new Set(eviter.ids ?? []);
  const annonceurs = new Set(eviter.annonceurs ?? []);
  const gabarits = new Set(eviter.gabarits ?? []);
  let choix = catalogue.filter((p) => !ids.has(p.id) && !annonceurs.has(p.annonceur) && !gabarits.has(p.gabarit));
  if (!choix.length) choix = catalogue.filter((p) => !ids.has(p.id) && !annonceurs.has(p.annonceur));
  if (!choix.length) choix = catalogue.filter((p) => !ids.has(p.id));
  if (!choix.length) choix = [...catalogue];
  return choix[Math.min(choix.length - 1, Math.floor(alea() * choix.length))];
}

/**
 * Pub suivante d'un côté de l'écran, tirée dans `catalogue`. Elle diffère de `precedente`. Son annonceur n'est ni celui de
 * `precedente` ni celui d'`autre` (la pub de l'autre côté), et son gabarit n'est pas celui d'`autre`. Les exclusions se relâchent
 * comme dans `tirerPub`.
 */
export function tirerCote(
  alea: () => number,
  precedente: PubSite | null,
  autre: PubSite | null,
  catalogue: readonly PubSite[],
): PubSite {
  const annonceurs = [precedente?.annonceur, autre?.annonceur].filter((x): x is string => !!x);
  return tirerPub(alea, { ids: precedente ? [precedente.id] : [], annonceurs, gabarits: autre ? [autre.gabarit] : [] }, catalogue);
}

/** Faux compteur de vues d'une miniature, stable pour une pub donnée (« 2,3 M de vues »). */
export function vuesPub(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  const dixiemes = 11 + (h % 890);
  return `${Math.floor(dixiemes / 10)},${dixiemes % 10} M de vues`;
}

/** Délai avant la pub suivante d'un côté, en ms : entre 14 et 26 s. */
export function delaiRotationMs(alea: () => number): number {
  return 14000 + Math.floor(alea() * 12000);
}
