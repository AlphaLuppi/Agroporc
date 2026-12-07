/**
 * Accessoires et symboles de saison en SVG (sans état, rendus côté serveur) : posés sur les
 * mascottes en 2D (le smiley du logo, le sprite du tigre sans WebGL) et à la place du soleil du
 * bouton de thème.
 *
 * Toutes les saisons sont rendues d'avance et cachées ; une règle CSS (`cssSaisons`) montre celle
 * de `html[data-saison]`, posé avant le premier rendu par le script du <head> : rien ne clignote,
 * et rien ne dépend de JavaScript après le chargement.
 *
 * Accessoire : viewBox 100 × 80, point d'appui sur le crâne en (50, 72). Il se place sur son
 * hôte par des variables CSS (cf. `.pdj-accessoire` dans app/globals.css) : --acc-x, --acc-y
 * (point d'appui, en % de l'hôte), --acc-l (largeur), --acc-r (rotation).
 */
import type { CSSProperties, ReactElement } from "react";
import { IDS_SAISONS, SAISONS, type GenreAccessoire, type GenreSymbole, type IdSaison } from "./config";

type Couleurs = readonly [string, string, string];

/** Bonnet du Père Noël : la pointe retombe sur le côté, pompon et bordure duveteuse. */
function Bonnet({ c: [rouge, blanc, ombre] }: { c: Couleurs }) {
  return (
    <>
      <path d="M17 64 C18 36 40 13 66 13 C80 13 91 22 90 35 C80 28 70 30 66 38 C62 47 74 57 83 64 Z" fill={rouge} />
      <path d="M66 13 C80 13 91 22 90 35 C84 30 78 28 72 29 C76 24 74 17 66 13 Z" fill={ombre} />
      <circle cx="89" cy="37" r="8.5" fill={blanc} />
      <circle cx="86.5" cy="34.5" r="3" fill="#ffffff" opacity="0.9" />
      <rect x="9" y="58" width="82" height="16" rx="8" fill={blanc} />
      <path d="M14 70 Q50 76 86 70" stroke="#d9d6cc" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </>
  );
}

/** Une fleur à cinq pétales. */
function Fleur({ x, y, r, petale, coeur }: { x: number; y: number; r: number; petale: string; coeur: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="0" cy={-r * 0.62} rx={r * 0.42} ry={r * 0.58} fill={petale} transform={`rotate(${a})`} />
      ))}
      <circle r={r * 0.34} fill={coeur} />
    </g>
  );
}

/** Couronne de fleurs : tige tressée en arc, fleurs plus grosses au milieu. */
function Couronne({ c: [vert, rose, jaune] }: { c: Couleurs }) {
  const fleurs: Array<[number, number, number, string]> = [
    [12, 64, 7, rose], [27, 68, 8.5, "#fff3f8"], [43, 70, 10, rose], [59, 70, 10, rose], [74, 68, 8.5, "#fff3f8"], [88, 64, 7, rose],
  ];
  return (
    <>
      <path d="M6 62 Q50 82 94 62" stroke={vert} strokeWidth="5" fill="none" strokeLinecap="round" />
      {[[19, 70, -30], [35, 74, -12], [51, 76, 8], [67, 74, 18], [81, 70, 32]].map(([x, y, a]) => (
        <ellipse key={x} cx={x} cy={y} rx="6" ry="2.6" fill={vert} transform={`rotate(${a} ${x} ${y})`} />
      ))}
      {fleurs.map(([x, y, r, p]) => <Fleur key={x} x={x} y={y - 4} r={r} petale={p} coeur={jaune} />)}
    </>
  );
}

/** Chapeau de paille : large bord tressé, calotte, ruban rouge. */
function Paille({ c: [paille, ruban, tresse] }: { c: Couleurs }) {
  return (
    <>
      <ellipse cx="50" cy="64" rx="48" ry="12" fill={paille} stroke={tresse} strokeWidth="1.5" />
      <ellipse cx="50" cy="64" rx="38" ry="8" fill="none" stroke={tresse} strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
      <path d="M25 63 C25 30 75 30 75 63 Z" fill={paille} stroke={tresse} strokeWidth="1.5" />
      <path d="M25.5 52 C40 56 60 56 74.5 52 L75 61 C60 65 40 65 25 61 Z" fill={ruban} />
      <path d="M33 44 Q50 40 67 44" stroke={tresse} strokeWidth="1" fill="none" opacity="0.6" />
    </>
  );
}

/** Feuille d'érable posée de travers sur la tête, avec sa tige. */
function Feuille({ c: [orange, clair, tige] }: { c: Couleurs }) {
  return (
    <g transform="translate(50 72) scale(0.82) rotate(-22) translate(-50 -76)">
      <path d="M50 68 L50 76" stroke={tige} strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M50 68 L45 60 L34 64 L37 54 L22 48 L29 44 L25 33 L37 37 L39 26 L46 33 L50 18 L54 33 L61 26 L63 37 L75 33 L71 44 L78 48 L63 54 L66 64 L55 60 Z"
        fill={orange} stroke={tige} strokeWidth="1" strokeLinejoin="round"
      />
      <path d="M50 68 L50 24 M50 56 L32 44 M50 56 L68 44 M50 48 L40 32 M50 48 L60 32" stroke={clair} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </g>
  );
}

/** Chapeau de sorcière : cône dont la pointe plie, ruban et boucle dorée. */
function Sorciere({ c: [violet, ruban, boucle] }: { c: Couleurs }) {
  return (
    <>
      <ellipse cx="50" cy="66" rx="48" ry="9" fill={violet} />
      <path d="M31 65 L44 24 C46 13 55 6 68 3 C61 10 57 18 59 30 L70 65 Z" fill={violet} />
      <path d="M44 24 C46 13 55 6 68 3 C63 8 58 12 54 18 Z" fill="#ffffff" opacity="0.12" />
      <path d="M33.5 57 L67.6 57 L69.6 64 L31.4 64 Z" fill={ruban} />
      <rect x="45" y="56" width="10" height="9" rx="1" fill="none" stroke={boucle} strokeWidth="2.2" />
    </>
  );
}

const ACCESSOIRES: Record<GenreAccessoire, (p: { c: Couleurs }) => ReactElement> = {
  bonnet: Bonnet, couronne: Couronne, paille: Paille, feuille: Feuille, sorciere: Sorciere,
};

/** L'accessoire d'une saison, seul (sans règle d'affichage). */
export function AccessoireSvg({ saison, className }: { saison: IdSaison; className?: string }) {
  const { genre, couleurs } = SAISONS[saison].accessoire;
  const Dessin = ACCESSOIRES[genre];
  return (
    <svg viewBox="0 0 100 80" className={className} aria-hidden="true" focusable="false" data-pour-saison={saison}>
      <Dessin c={couleurs} />
    </svg>
  );
}

/**
 * Les accessoires de toutes les saisons sur une mascotte 2D ; seul celui de la saison affichée se
 * voit. `place` : point d'appui (% de l'hôte), largeur (% de l'hôte), rotation.
 */
export function AccessoiresSaison({ place, className }: {
  place: { x: string; y: string; largeur: string; rotation?: string };
  className?: string;
}) {
  const style = { "--acc-x": place.x, "--acc-y": place.y, "--acc-l": place.largeur, "--acc-r": place.rotation ?? "0deg" } as CSSProperties;
  return (
    <span className={`pdj-accessoires${className ? ` ${className}` : ""}`} style={style} aria-hidden="true">
      {IDS_SAISONS.map((id) => <AccessoireSvg key={id} saison={id} className="pdj-accessoire" />)}
    </span>
  );
}

/** Symboles (24 × 24, trait de 2 comme les icônes de la barre) qui remplacent le soleil. */
const SYMBOLES: Record<GenreSymbole, () => ReactElement> = {
  flocon: () => (
    <>
      <path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7" />
      <path d="m9.5 3.5 2.5 2 2.5-2M9.5 20.5l2.5-2 2.5 2M4.2 10.2l2.9-.8-.6-3M19.8 13.8l-2.9.8.6 3M4.2 13.8l2.9.8-.6 3M19.8 10.2l-2.9-.8.6-3" />
    </>
  ),
  marguerite: () => (
    <>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <ellipse key={a} cx="12" cy="5.6" rx="2" ry="3.4" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
    </>
  ),
  feuille: () => (
    <>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
    </>
  ),
  lune: () => (
    <>
      <path d="M20 14.5A8 8 0 1 1 10.5 4a6.5 6.5 0 0 0 9.5 10.5Z" />
      <path d="M17 3.5v3M15.5 5h3M20.5 8.5v2M19.5 9.5h2" />
    </>
  ),
};

/** Symboles de toutes les saisons qui en ont un, cachés hors de leur saison (même règle que les accessoires). */
export function SymbolesSaison({ className }: { className?: string }) {
  return (
    <>
      {IDS_SAISONS.map((id) => {
        const genre = SAISONS[id].symbole as GenreSymbole | null;
        if (!genre) return null;
        const Dessin = SYMBOLES[genre];
        return (
          <svg
            key={id} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            className={`pdj-symbole-saison${className ? ` ${className}` : ""}`} aria-hidden="true" focusable="false" data-pour-saison={id}
          >
            <Dessin />
          </svg>
        );
      })}
    </>
  );
}

/**
 * Règles CSS d'affichage par saison (rendues une fois dans le <head>) : l'accessoire ou le symbole
 * de la saison de <html> se montre ; dans le thème normal, le soleil du bouton de thème
 * (`.pdj-soleil-theme`) s'efface devant le symbole de la saison.
 */
export function cssSaisons(): string {
  const regles = ["[data-pour-saison]{display:none}"];
  for (const id of IDS_SAISONS) {
    regles.push(`html[data-saison="${id}"] [data-pour-saison="${id}"]{display:block}`);
    if (SAISONS[id].symbole) {
      regles.push(`html[data-saison="${id}"]:not([data-theme="normal"]) .pdj-symbole-saison[data-pour-saison]{display:none}`);
      regles.push(`html[data-saison="${id}"][data-theme="normal"] .pdj-soleil-theme{display:none}`);
    }
  }
  return regles.join("\n");
}
