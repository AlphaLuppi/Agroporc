/**
 * Fausses publicités latérales du site (PUR, testé) : catalogue de variantes « putaclic » des restaurants d'Agroparc, façon miniature
 * YouTube, et tirage au hasard. Aucun `Math.random` ici : le générateur est un paramètre. Le rendu est dans
 * `app/components/PubsLaterales.tsx`. Les panneaux 3D du Palantir ont leur propre catalogue (`lib/agroparc3d/pubs.ts`).
 */

/** Code secret à taper au clavier pour afficher ou enlever les pubs (`lib/code-secret.ts`). */
export const CODE_PUBS = "pub";
/** Clé `localStorage` : « 1 » quand les pubs sont affichées dans ce navigateur. */
export const CLE_PUBS = "pdj-pubs";

/** Mise en page de la pub. */
export type GabaritPub = "miniature" | "choc" | "promo" | "temoin";

export interface PubSite {
  /** identifiant stable, unique */
  id: string;
  /** slug du restaurant (`lib/restaurants.ts`) */
  resto: string;
  gabarit: GabaritPub;
  /** étiquette criarde en haut (« CHOC », « EXCLU ») */
  badge: string;
  /** le gros titre, en capitales */
  accroche: string;
  /** la petite phrase sous le titre */
  sous: string;
  /** texte du faux bouton */
  cta: string;
}

type Ligne = [GabaritPub, string, string, string, string];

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

export const PUBS_SITE: readonly PubSite[] = Object.entries(CATALOGUE).flatMap(([resto, lignes]) =>
  lignes.map(([gabarit, badge, accroche, sous, cta], i) => ({ id: `${resto}-${i + 1}`, resto, gabarit, badge, accroche, sous, cta })),
);

/**
 * Tire une pub au hasard. `eviter.ids` : pubs à ne pas ressortir (celle affichée). `eviter.restos` et `eviter.gabarits` : restaurants et
 * mises en page à éviter (ceux de l'autre côté de l'écran). Si les exclusions vident le catalogue, elles sont relâchées dans cet ordre :
 * gabarits, restaurants, puis ids.
 */
export function tirerPub(
  alea: () => number,
  eviter: { ids?: readonly string[]; restos?: readonly string[]; gabarits?: readonly GabaritPub[] } = {},
  catalogue: readonly PubSite[] = PUBS_SITE,
): PubSite {
  const ids = new Set(eviter.ids ?? []);
  const restos = new Set(eviter.restos ?? []);
  const gabarits = new Set(eviter.gabarits ?? []);
  let choix = catalogue.filter((p) => !ids.has(p.id) && !restos.has(p.resto) && !gabarits.has(p.gabarit));
  if (!choix.length) choix = catalogue.filter((p) => !ids.has(p.id) && !restos.has(p.resto));
  if (!choix.length) choix = catalogue.filter((p) => !ids.has(p.id));
  if (!choix.length) choix = [...catalogue];
  return choix[Math.min(choix.length - 1, Math.floor(alea() * choix.length))];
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
