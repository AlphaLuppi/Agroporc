/**
 * Liaisons de La Baston du Midi : clavier (deux touches par action, `KeyboardEvent.code`, donc ZQSD sur AZERTY) et manette (deux entrées
 * par action, `B<n>` = bouton du mapping standard, `A<n>+` / `A<n>-` = demi-axe, même format que Rocket Muche). Échap et Start restent
 * toujours en tête de la pause et ne servent à rien d'autre. Pur.
 */

export const ACTIONS_BASTON = [
  "stickHaut", "stickBas", "stickGauche", "stickDroite",
  "cHaut", "cBas", "cGauche", "cDroite",
  "tilt", "angleWavedash",
  "a", "b", "x", "y", "z", "l", "r",
  "provocation", "pause",
] as const;
export type ActionBaston = (typeof ACTIONS_BASTON)[number];
export type Emplacement = 0 | 1;
export const EMPLACEMENTS = 2;

export type ListeLiaisons = Record<ActionBaston, string[]>;
export interface LiaisonsBaston { touches: ListeLiaisons; manette: ListeLiaisons }

export const TOUCHE_PAUSE = "Escape";
export const BOUTON_PAUSE = "B9";
/** Touches jamais assignables (navigation du navigateur). */
export const TOUCHES_RESERVEES: readonly string[] = [TOUCHE_PAUSE, "Tab"];

export const LIBELLES_ACTIONS: Readonly<Record<ActionBaston, string>> = {
  stickHaut: "Stick : haut", stickBas: "Stick : bas", stickGauche: "Stick : gauche", stickDroite: "Stick : droite",
  cHaut: "C-stick : haut", cBas: "C-stick : bas", cGauche: "C-stick : gauche", cDroite: "C-stick : droite",
  tilt: "Demi-stick (tilt)", angleWavedash: "Angle de wavedash",
  a: "Attaque (A)", b: "Spécial (B)", x: "Saut (X)", y: "Saut (Y)", z: "Prise (Z)", l: "Bouclier (L)", r: "Bouclier (R)",
  provocation: "Provocation", pause: "Pause",
};

const TOUCHES_DEFAUT: ListeLiaisons = {
  stickHaut: ["KeyW", "ArrowUp"], stickBas: ["KeyS", "ArrowDown"], stickGauche: ["KeyA", "ArrowLeft"], stickDroite: ["KeyD", "ArrowRight"],
  cHaut: ["Numpad8"], cBas: ["Numpad2"], cGauche: ["Numpad4"], cDroite: ["Numpad6"],
  tilt: ["ShiftLeft"], angleWavedash: ["AltLeft"],
  a: ["KeyJ"], b: ["KeyK"], x: ["Space"], y: ["KeyI"], z: ["KeyL"], l: ["KeyU"], r: ["KeyO"],
  provocation: ["KeyT"], pause: [TOUCHE_PAUSE],
};
/** Manette Xbox (mapping standard) : A attaque, B spécial, X / Y saut, RB prise, LT / RT bouclier analogique, croix provocation. */
const MANETTE_DEFAUT: ListeLiaisons = {
  stickHaut: ["A1-"], stickBas: ["A1+"], stickGauche: ["A0-"], stickDroite: ["A0+"],
  cHaut: ["A3-"], cBas: ["A3+"], cGauche: ["A2-"], cDroite: ["A2+"],
  tilt: [], angleWavedash: [],
  a: ["B0"], b: ["B1"], x: ["B2"], y: ["B3"], z: ["B5"], l: ["B6"], r: ["B7"],
  provocation: ["B12", "B13"], pause: [BOUTON_PAUSE],
};

const copie = (l: ListeLiaisons): ListeLiaisons =>
  Object.fromEntries(ACTIONS_BASTON.map((a) => [a, [...l[a]]])) as ListeLiaisons;
export const liaisonsParDefaut = (): LiaisonsBaston => ({ touches: copie(TOUCHES_DEFAUT), manette: copie(MANETTE_DEFAUT) });

/** Entrée de manette lue : bouton ou demi-axe. */
export type EntreeManetteLue = { type: "bouton"; index: number } | { type: "axe"; index: number; signe: 1 | -1 };
export function lireEntreeManette(code: unknown): EntreeManetteLue | null {
  if (typeof code !== "string") return null;
  let m = /^B(\d{1,2})$/.exec(code);
  if (m) return { type: "bouton", index: Number(m[1]) };
  m = /^A(\d{1,2})([+-])$/.exec(code);
  if (m) return { type: "axe", index: Number(m[1]), signe: m[2] === "+" ? 1 : -1 };
  return null;
}
const toucheValide = (c: unknown): c is string => typeof c === "string" && /^[A-Za-z0-9]{1,24}$/.test(c);

export type RefusLiaison = "reservee" | "fixe" | "invalide";
export interface ResultatAssignation { liaisons: LiaisonsBaston; refus?: RefusLiaison; depossedees: ActionBaston[] }

function assigner(l: LiaisonsBaston, mode: "touches" | "manette", action: ActionBaston, emp: Emplacement, code: string): ResultatAssignation {
  const reservee = mode === "touches" ? TOUCHES_RESERVEES.includes(code) : code === BOUTON_PAUSE;
  if (action === "pause") return { liaisons: l, refus: "fixe", depossedees: [] };
  if (reservee) return { liaisons: l, refus: "reservee", depossedees: [] };
  if (mode === "touches" ? !toucheValide(code) : !lireEntreeManette(code)) return { liaisons: l, refus: "invalide", depossedees: [] };
  const liste = copie(l[mode]);
  const depossedees: ActionBaston[] = [];
  for (const a of ACTIONS_BASTON) {
    if (a === action || !liste[a].includes(code)) continue;
    liste[a] = liste[a].filter((c) => c !== code);
    depossedees.push(a);
  }
  const cur = liste[action].filter((c) => c !== code);
  if (emp < cur.length) cur[emp] = code; else cur.push(code);
  liste[action] = cur.slice(0, EMPLACEMENTS);
  return { liaisons: { ...l, [mode]: liste }, depossedees };
}

/** Assigne une touche à un emplacement ; la touche est retirée de l'action qui l'avait. Échap et la pause sont refusées. */
export const assignerTouche = (l: LiaisonsBaston, action: ActionBaston, emp: Emplacement, code: string): ResultatAssignation =>
  assigner(l, "touches", action, emp, code);
export const assignerManette = (l: LiaisonsBaston, action: ActionBaston, emp: Emplacement, code: string): ResultatAssignation =>
  assigner(l, "manette", action, emp, code);

/** Vide un emplacement (sauf la pause fixe). */
export function viderEmplacement(l: LiaisonsBaston, mode: "touches" | "manette", action: ActionBaston, emp: Emplacement): LiaisonsBaston {
  if (action === "pause") return l;
  const liste = copie(l[mode]);
  liste[action] = liste[action].filter((_, i) => i !== emp);
  return { ...l, [mode]: liste };
}

/**
 * Normalise des liaisons venues du stockage : chaque action garde au plus deux codes valides, une entrée n'appartient qu'à une action,
 * Échap / Start en tête de la pause et nulle part ailleurs. Une action absente reçoit son défaut, s'il n'est pas déjà pris. Ne jette jamais.
 */
export function normaliserLiaisons(brut: unknown): LiaisonsBaston {
  const src = (brut && typeof brut === "object" ? brut : {}) as Record<string, unknown>;
  const un = (mode: "touches" | "manette"): ListeLiaisons => {
    const defaut = mode === "touches" ? TOUCHES_DEFAUT : MANETTE_DEFAUT;
    const fixe = mode === "touches" ? TOUCHE_PAUSE : BOUTON_PAUSE;
    const valide = mode === "touches" ? toucheValide : (c: unknown): c is string => !!lireEntreeManette(c);
    const interdit = (c: string) => (mode === "touches" ? TOUCHES_RESERVEES.includes(c) : c === BOUTON_PAUSE);
    const m = (src[mode] && typeof src[mode] === "object" ? src[mode] : {}) as Record<string, unknown>;
    const out = {} as ListeLiaisons;
    const pris = new Set<string>();
    const presents = ACTIONS_BASTON.filter((a) => Array.isArray(m[a]));
    for (const a of presents) {
      const codes = (m[a] as unknown[]).filter(valide).filter((c) => !interdit(c) && !pris.has(c));
      out[a] = [...new Set(codes)].slice(0, EMPLACEMENTS);
      out[a].forEach((c) => pris.add(c));
    }
    for (const a of ACTIONS_BASTON) if (!out[a]) out[a] = defaut[a].filter((c) => !pris.has(c) || c === fixe);
    for (const a of ACTIONS_BASTON) if (!presents.includes(a)) out[a].forEach((c) => pris.add(c));
    out.pause = [fixe, ...out.pause.filter((c) => c !== fixe)].slice(0, EMPLACEMENTS);
    return out;
  };
  return { touches: un("touches"), manette: un("manette") };
}
