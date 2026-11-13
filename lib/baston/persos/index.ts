/** Les six persos de La Baston du Midi (tables générées par scripts/baston/generer_persos.py). */
import { ELSA } from "./elsa";
import { DURIF } from "./durif";
import { MACRON } from "./macron";
import { MIJOTE } from "./mijote";
import { TIGRE } from "./tigre";
import { TREFLE } from "./trefle";
import type { IdPerso, Perso } from "./types";

export const PERSOS: Readonly<Record<IdPerso, Perso>> = {
  tigre: TIGRE, elsa: ELSA, mijote: MIJOTE, durif: DURIF, trefle: TREFLE, macron: MACRON,
};
